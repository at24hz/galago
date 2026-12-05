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

  let cssWidth = GAME_W;
  let cssHeight = GAME_H;
  let dpr = Math.min(window.devicePixelRatio || 1, 3);

  const resizeCanvas = (): void => {
    const rect = bezel.getBoundingClientRect();
    const maxW = Math.max(200, rect.width - 8);
    const maxH = Math.max(260, rect.height - 8);
    const aspect = GAME_W / GAME_H;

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
      input.fireHeld = true;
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
      input.fireHeld = false;
    }
  };

  window.addEventListener('keydown', handleKeyDown, { passive: false });
  window.addEventListener('keyup', handleKeyUp);

  // Direct canvas tap/drag support (mobile & mouse click to start/drag)
  let activeCanvasPointerId: number | null = null;

  const clientToGameX = (clientX: number): number => {
    const rect = canvas.getBoundingClientRect();
    return ((clientX - rect.left) / Math.max(1, rect.width)) * GAME_W;
  };

  canvas.addEventListener('pointerdown', (ev) => {
    ev.preventDefault();
    sound.unlock();
    activeCanvasPointerId = ev.pointerId;
    canvas.setPointerCapture(ev.pointerId);

    const phase = engine.getPhase();
    if (phase === 'title' || phase === 'game_over') {
      input.firePressed = true;
      return;
    }

    if (ev.pointerType === 'touch') {
      input.pointerX = clientToGameX(ev.clientX);
      input.firePressed = true;
    } else {
      input.firePressed = true;
    }
  });

  canvas.addEventListener('pointermove', (ev) => {
    if (activeCanvasPointerId !== ev.pointerId) return;
    if (ev.pointerType === 'touch') {
      input.pointerX = clientToGameX(ev.clientX);
    }
  });

  const endCanvasPointer = (ev: PointerEvent): void => {
    if (activeCanvasPointerId !== ev.pointerId) return;
    activeCanvasPointerId = null;
    input.pointerX = null;
  };
  canvas.addEventListener('pointerup', endCanvasPointer);
  canvas.addEventListener('pointercancel', endCanvasPointer);

  // Mobile Touch Gamepad Controls
  const bindHoldButton = (
    id: string,
    onChange: (active: boolean) => void,
    onPress?: () => void,
  ): void => {
    const el = document.getElementById(id);
    if (!el) return;
    let pointerId: number | null = null;

    el.addEventListener('pointerdown', (ev) => {
      ev.preventDefault();
      sound.unlock();
      pointerId = ev.pointerId;
      el.setPointerCapture(ev.pointerId);
      el.classList.add('active');
      onPress?.();
      onChange(true);
    });

    const release = (ev: PointerEvent): void => {
      if (pointerId !== ev.pointerId) return;
      pointerId = null;
      el.classList.remove('active');
      onChange(false);
    };
    el.addEventListener('pointerup', release);
    el.addEventListener('pointercancel', release);
  };

  bindHoldButton('touch-left', (active) => {
    input.left = active;
    if (active) input.pointerX = null;
  });

  bindHoldButton('touch-right', (active) => {
    input.right = active;
    if (active) input.pointerX = null;
  });

  bindHoldButton(
    'touch-fire',
    (active) => {
      input.fireHeld = active;
    },
    () => {
      input.firePressed = true;
    },
  );

  const btnAuto = document.getElementById('touch-auto') as HTMLButtonElement | null;
  btnAuto?.addEventListener('pointerdown', (ev) => {
    ev.preventDefault();
    sound.unlock();
    input.autoFire = !input.autoFire;
    btnAuto.setAttribute('aria-pressed', String(input.autoFire));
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
