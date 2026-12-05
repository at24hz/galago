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
    engine.setPointerActive(pointerFireHeld);
  };

  // Probe exact iOS/Android CSS safe-area insets and full 100lvh height in px
  const safeProbe = document.createElement('div');
  safeProbe.style.cssText =
    'position:fixed;top:0;left:0;width:0;height:100lvh;visibility:hidden;pointer-events:none;padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px);';
  document.body.appendChild(safeProbe);

  const readSafeInsetsCss = (): { top: number; bottom: number; lvh: number } => {
    const cs = getComputedStyle(safeProbe);
    return {
      top: Number.parseFloat(cs.paddingTop) || 0,
      bottom: Number.parseFloat(cs.paddingBottom) || 0,
      lvh: safeProbe.getBoundingClientRect().height || 0,
    };
  };

  const arcadeShell = document.getElementById('app') as HTMLElement | null;
  const nav = navigator as Navigator & { standalone?: boolean };
  const isStandalone =
    nav.standalone === true || window.matchMedia('(display-mode: standalone)').matches;

  let cssWidth = GAME_W;
  let cssHeight = GAME_H;
  let dpr = Math.min(window.devicePixelRatio || 1, 3);

  const resizeCanvas = (): void => {
    const safeCss = readSafeInsetsCss();
    const isPortrait = window.innerHeight >= window.innerWidth;
    const isPortraitMobile = window.innerWidth < 720 && isPortrait;

    let maxW: number;
    let maxH: number;

    if (isPortraitMobile) {
      const screenPortraitW = Math.min(window.screen.width, window.screen.height);
      const screenPortraitH = Math.max(window.screen.width, window.screen.height);
      const matchesScreenW = Math.abs(window.innerWidth - screenPortraitW) <= 12;

      maxW = Math.max(200, window.innerWidth);
      if (isStandalone) {
        // Standalone PWA: take the tallest true physical viewport height to eliminate bottom dead gap
        const candidates = [window.innerHeight, safeCss.lvh];
        if (matchesScreenW) candidates.push(screenPortraitH);
        maxH = Math.max(300, ...candidates);
      } else {
        maxH = Math.max(300, window.innerHeight, bezel.getBoundingClientRect().height);
      }

      if (arcadeShell) {
        arcadeShell.style.height = `${maxH}px`;
        document.documentElement.style.height = `${maxH}px`;
        document.body.style.height = `${maxH}px`;
      }
    } else {
      if (arcadeShell) {
        arcadeShell.style.height = '';
        document.documentElement.style.height = '';
        document.body.style.height = '';
      }
      const rect = bezel.getBoundingClientRect();
      maxW = Math.max(200, rect.width);
      maxH = Math.max(300, rect.height);
    }

    let w: number;
    let h: number;
    let targetLogicalH: number;

    if (isPortraitMobile) {
      // Fill 100% edge-to-edge on portrait phones (zero white/black margins)
      w = maxW;
      h = maxH;
      targetLogicalH = Math.round(Math.max(540, Math.min(1020, GAME_W * (maxH / maxW))));
    } else {
      targetLogicalH = Math.round(Math.max(540, Math.min(820, GAME_W * (maxH / maxW))));
      const aspect = GAME_W / targetLogicalH;
      w = maxW;
      h = w / aspect;
      if (h > maxH) {
        h = maxH;
        w = h * aspect;
      }
    }

    cssWidth = Math.ceil(w);
    cssHeight = Math.ceil(h);
    dpr = Math.min(window.devicePixelRatio || 1, 3);

    const scaleToLogical = targetLogicalH / Math.max(1, cssHeight);
    engine.setViewportSize(
      targetLogicalH,
      safeCss.top * scaleToLogical,
      safeCss.bottom * scaleToLogical,
    );

    canvas.style.width = `${cssWidth}px`;
    canvas.style.height = `${cssHeight}px`;
    canvas.width = Math.round(cssWidth * dpr);
    canvas.height = Math.round(cssHeight * dpr);
  };

  resizeCanvas();
  // Re-measure after initial iOS standalone layout & safe-area settle
  requestAnimationFrame(resizeCanvas);
  window.setTimeout(resizeCanvas, 180);
  const resizeObserver = new ResizeObserver(resizeCanvas);
  resizeObserver.observe(bezel);
  window.addEventListener('resize', resizeCanvas);
  window.addEventListener('orientationchange', () => window.setTimeout(resizeCanvas, 120));
  window.visualViewport?.addEventListener('resize', resizeCanvas);

  // Toolbar & Pause Menu Controls
  const btnSound = document.getElementById('btn-sound') as HTMLButtonElement | null;
  const iconSound = document.getElementById('icon-sound');
  const btnPause = document.getElementById('btn-pause') as HTMLButtonElement | null;
  const iconPause = document.getElementById('icon-pause');
  const btnInstall = document.getElementById('btn-install') as HTMLButtonElement | null;

  const pauseMenu = document.getElementById('pause-menu');
  const btnResume = document.getElementById('btn-resume') as HTMLButtonElement | null;
  const btnRestart = document.getElementById('btn-restart') as HTMLButtonElement | null;
  const btnQuit = document.getElementById('btn-quit') as HTMLButtonElement | null;

  const clearInputs = (): void => {
    activePointerId = null;
    mouseDragged = false;
    pointerFireHeld = false;
    keyFireHeld = false;
    input.left = false;
    input.right = false;
    input.firePressed = false;
    input.pointerX = null;
    syncFireHeld();
  };

  const syncSoundUI = (): void => {
    if (iconSound) iconSound.textContent = sound.isMuted() ? '🔇' : '🔊';
  };

  const syncPauseUI = (): void => {
    const paused = engine.isPaused();
    if (iconPause) iconPause.textContent = paused ? '▶' : '⏸';
    pauseMenu?.classList.toggle('hidden', !paused);
    if (paused) {
      clearInputs();
    }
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

  btnResume?.addEventListener('click', () => {
    sound.unlock();
    engine.setPaused(false);
    syncPauseUI();
  });

  btnRestart?.addEventListener('click', () => {
    sound.unlock();
    clearInputs();
    engine.startNewGame();
    syncPauseUI();
  });

  btnQuit?.addEventListener('click', () => {
    sound.unlock();
    clearInputs();
    engine.quitToTitle();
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

    if ((ev.code === 'KeyP' || ev.code === 'Escape') && !ev.repeat) {
      engine.togglePause();
      syncPauseUI();
      return;
    }

    if (ev.code === 'KeyM' && !ev.repeat) {
      sound.toggleMute();
      syncSoundUI();
      return;
    }

    if (engine.isPaused()) return;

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

  // Touch & Mouse hold = Auto Fire + drag steering (lower touch zone & full canvas)
  let activePointerId: number | null = null;
  let pointerStartX = 0;
  let mouseDragged = false;

  const clientToGameX = (clientX: number): number => {
    const rect = canvas.getBoundingClientRect();
    return ((clientX - rect.left) / Math.max(1, rect.width)) * GAME_W;
  };

  canvas.addEventListener('pointerdown', (ev) => {
    if (engine.isPaused()) return;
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
    if (activePointerId !== ev.pointerId || engine.isPaused()) return;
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

  window.addEventListener('blur', clearInputs);

  // Auto-pause when tab/app goes into background
  document.addEventListener('visibilitychange', () => {
    if (
      document.hidden &&
      !engine.isPaused() &&
      engine.getPhase() !== 'title' &&
      engine.getPhase() !== 'game_over'
    ) {
      engine.setPaused(true);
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
