import './style.css';
import { GalagaEngine } from './game/engine';
import { VectorRenderer } from './game/renderer';
import { GalagaSound } from './game/sound';
import { GAME_H, GAME_W, InputState } from './game/types';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

function bootstrap(): void {
  const canvas = document.getElementById('game-canvas') as HTMLCanvasElement | null;
  const bezel = document.querySelector('.screen-bezel') as HTMLElement | null;
  if (!canvas || !bezel) return;

  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) return;

  const sound = new GalagaSound();
  const engine = new GalagaEngine(sound);
  const renderer = new VectorRenderer(ctx);

  const input: InputState = {
    left: false,
    right: false,
    fireHeld: false,
    firePressed: false,
    autoFire: false,
    pointerX: null,
  };

  let keyFireHeld = false;
  let pointerFireHeld = false;
  const syncFireHeld = (): void => {
    input.fireHeld = keyFireHeld || pointerFireHeld;
  };

  let cssWidth = GAME_W;
  let cssHeight = GAME_H;
  let dpr = Math.min(window.devicePixelRatio || 1, 3);

  const resizeCanvas = (): void => {
    const rect = bezel.getBoundingClientRect();
    const maxW = Math.max(200, rect.width);
    const maxH = Math.max(280, rect.height);

    // Dynamically expand logical height on tall portrait screens while keeping classic proportions
    const targetLogicalH = Math.round(
      Math.max(480, Math.min(680, GAME_W * (maxH / maxW))),
    );
    engine.setViewportHeight(targetLogicalH);

    const aspect = GAME_W / targetLogicalH;
    let w = maxW;
    let h = w / aspect;
    if (h > maxH) {
      h = maxH;
      w = h * aspect;
    }

    cssWidth = Math.floor(w);
    cssHeight = Math.floor(h);
    dpr = Math.min(window.devicePixelRatio || 1, 3);

    canvas.style.width = `${cssWidth}px`;
    canvas.style.height = `${cssHeight}px`;
    canvas.width = Math.round(cssWidth * dpr);
    canvas.height = Math.round(cssHeight * dpr);
  };

  resizeCanvas();
  const resizeObserver = new ResizeObserver(resizeCanvas);
  resizeObserver.observe(bezel);
  window.addEventListener('resize', resizeCanvas);

  // Toolbar controls
  const btnSound = document.getElementById('btn-sound') as HTMLButtonElement | null;
  const iconSound = document.getElementById('icon-sound');
  const btnPause = document.getElementById('btn-pause') as HTMLButtonElement | null;
  const iconPause = document.getElementById('icon-pause');
  const btnInstall = document.getElementById('btn-install') as HTMLButtonElement | null;

  const syncSoundUI = (): void => {
    if (iconSound) iconSound.textContent = sound.isMuted() ? '🔇' : '🔊';
  };
  const syncPauseUI = (): void => {
    if (iconPause) iconPause.textContent = engine.isPaused() ? '▶' : '⏸';
  };

  btnSound?.addEventListener('click', () => {
    sound.unlock();
    sound.toggleMute();
    syncSoundUI();
  });

  btnPause?.addEventListener('click', () => {
    sound.unlock();
    engine.togglePause();
    syncPauseUI();
  });

  // Keyboard controls
  const handleKeyDown = (ev: KeyboardEvent): void => {
    if (
      ev.code === 'ArrowLeft' ||
      ev.code === 'ArrowRight' ||
      ev.code === 'Space' ||
      ev.code === 'ArrowUp' ||
      ev.code === 'ArrowDown'
    ) {
      ev.preventDefault();
    }

    sound.unlock();

    if (ev.code === 'ArrowLeft' || ev.code === 'KeyA') {
      input.left = true;
      input.pointerX = null;
    } else if (ev.code === 'ArrowRight' || ev.code === 'KeyD') {
      input.right = true;
      input.pointerX = null;
    } else if (ev.code === 'Space' || ev.code === 'KeyZ' || ev.code === 'Enter') {
      if (!ev.repeat) {
        input.firePressed = true;
      }
      keyFireHeld = true;
      syncFireHeld();
    } else if ((ev.code === 'KeyP' || ev.code === 'Escape') && !ev.repeat) {
      engine.togglePause();
      syncPauseUI();
    } else if (ev.code === 'KeyM' && !ev.repeat) {
      sound.toggleMute();
      syncSoundUI();
    }
  };

  const handleKeyUp = (ev: KeyboardEvent): void => {
    if (ev.code === 'ArrowLeft' || ev.code === 'KeyA') {
      input.left = false;
    } else if (ev.code === 'ArrowRight' || ev.code === 'KeyD') {
      input.right = false;
    } else if (ev.code === 'Space' || ev.code === 'KeyZ' || ev.code === 'Enter') {
      keyFireHeld = false;
      syncFireHeld();
    }
  };

  window.addEventListener('keydown', handleKeyDown, { passive: false });
  window.addEventListener('keyup', handleKeyUp);

  // Touch & Mouse hold = Auto Fire + drag steering
  let activePointerId: number | null = null;
  let pointerStartX = 0;
  let mouseDragged = false;

  const clientToGameX = (clientX: number): number => {
    const rect = canvas.getBoundingClientRect();
    return ((clientX - rect.left) / Math.max(1, rect.width)) * GAME_W;
  };

  canvas.addEventListener('pointerdown', (ev) => {
    if (ev.pointerType === 'mouse' && ev.button !== 0) return;
    ev.preventDefault();
    sound.unlock();

    activePointerId = ev.pointerId;
    pointerStartX = ev.clientX;
    mouseDragged = false;
    try {
      canvas.setPointerCapture(ev.pointerId);
    } catch {
      // Ignore synthetic pointer events without active capture
    }

    pointerFireHeld = true;
    input.firePressed = true;
    syncFireHeld();

    const phase = engine.getPhase();
    if (phase === 'title' || phase === 'game_over') {
      return;
    }

    if (ev.pointerType !== 'mouse') {
      input.pointerX = clientToGameX(ev.clientX);
    }
  });

  canvas.addEventListener('pointermove', (ev) => {
    if (activePointerId !== ev.pointerId) return;
    if (ev.pointerType !== 'mouse') {
      input.pointerX = clientToGameX(ev.clientX);
    } else {
      if (!mouseDragged && Math.abs(ev.clientX - pointerStartX) > 3) {
        mouseDragged = true;
      }
      if (mouseDragged) {
        input.pointerX = clientToGameX(ev.clientX);
      }
    }
  });

  const endPointer = (ev: PointerEvent): void => {
    if (activePointerId !== ev.pointerId) return;
    activePointerId = null;
    mouseDragged = false;
    pointerFireHeld = false;
    input.pointerX = null;
    syncFireHeld();
  };
  canvas.addEventListener('pointerup', endPointer);
  canvas.addEventListener('pointercancel', endPointer);
  canvas.addEventListener('lostpointercapture', endPointer);

  // Clear pointer hold if window loses focus
  window.addEventListener('blur', () => {
    activePointerId = null;
    pointerFireHeld = false;
    keyFireHeld = false;
    input.left = false;
    input.right = false;
    input.pointerX = null;
    syncFireHeld();
  });

  // Auto-pause when tab/app goes into background
  document.addEventListener('visibilitychange', () => {
    if (
      document.hidden &&
      !engine.isPaused() &&
      engine.getPhase() !== 'title' &&
      engine.getPhase() !== 'game_over'
    ) {
      engine.togglePause();
      syncPauseUI();
    }
  });

  // PWA Install Prompt Handling
  let deferredInstallPrompt: BeforeInstallPromptEvent | null = null;
  window.addEventListener('beforeinstallprompt', (ev) => {
    ev.preventDefault();
    deferredInstallPrompt = ev as BeforeInstallPromptEvent;
    btnInstall?.classList.remove('hidden');
  });

  btnInstall?.addEventListener('click', async () => {
    if (!deferredInstallPrompt) return;
    await deferredInstallPrompt.prompt();
    await deferredInstallPrompt.userChoice;
    deferredInstallPrompt = null;
    btnInstall.classList.add('hidden');
  });

  window.addEventListener('appinstalled', () => {
    deferredInstallPrompt = null;
    btnInstall?.classList.add('hidden');
  });

  // Register Service Worker for offline PWA capability
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => {
        // Ignore SW errors in restricted environments
      });
    });
  }

  // Main 60fps+ requestAnimationFrame Game Loop
  let lastTime = performance.now();
  const loop = (now: number): void => {
    const dt = (now - lastTime) / 1000;
    lastTime = now;

    engine.update(dt, input);
    renderer.render(engine.getSnapshot(), dpr, cssWidth, cssHeight);

    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}

bootstrap();
