/**
 * Pengalaman mobile landscape untuk Lentera (tanpa layar perantara rotasi).
 *
 * - PWA (manifest): orientation "landscape", display "fullscreen".
 * - Android Chrome biasa: sentuhan pertama meminta fullscreen lalu
 *   screen.orientation.lock('landscape') agar orientasi terkunci.
 * - Android/iOS aplikasi native (Capacitor): orientasi dikunci di level
 *   Activity/Info.plist + AppDelegate sehingga aplikasi selalu dibuka
 *   dalam landscape, tanpa tampilan portrait.
 * - Safari iOS tidak mendukung orientation.lock; bila berjalan sebagai web
 *   biasa tanpa wrapper native, landscape tidak bisa dipaksa sistem. Itu
 *   keterbatasan platform dan tidak diganti dengan layar pengunci palsu.
 */

type LockableOrientation = ScreenOrientation & { lock?: (orientation: string) => Promise<void> };

let fullscreenRequested = false;

export function isPortraitViewport(): boolean {
  return window.innerHeight > window.innerWidth;
}

export async function tryLockLandscape(): Promise<boolean> {
  const orientation = screen.orientation as LockableOrientation | undefined;
  if (!orientation || typeof orientation.lock !== 'function') return false;
  try {
    await orientation.lock('landscape');
    return true;
  } catch {
    // Butuh fullscreen / mode aplikasi terinstal, atau tidak didukung.
    return false;
  }
}

function isStandaloneApp(): boolean {
  return (
    window.matchMedia(
      '(display-mode: fullscreen), (display-mode: standalone), (display-mode: minimal-ui)',
    ).matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

export function isNativeApp(): boolean {
  const cap = (window as Window & { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
  return Boolean(cap?.isNativePlatform?.());
}

function isTouchDevice(): boolean {
  return (
    window.matchMedia('(pointer: coarse)').matches ||
    window.matchMedia('(any-pointer: coarse)').matches ||
    navigator.maxTouchPoints > 0
  );
}

async function requestAppFullscreen(): Promise<void> {
  if (fullscreenRequested || isStandaloneApp() || isNativeApp()) return;
  fullscreenRequested = true;

  const root = document.documentElement as HTMLElement & {
    webkitRequestFullscreen?: () => Promise<void> | void;
  };
  try {
    if (!document.fullscreenElement && typeof root.requestFullscreen === 'function') {
      await root.requestFullscreen({ navigationUI: 'hide' });
    } else if (!document.fullscreenElement && typeof root.webkitRequestFullscreen === 'function') {
      await root.webkitRequestFullscreen();
    }
  } catch {
    // Browser menolak fullscreen (mis. Safari iOS).
  }
  await tryLockLandscape();
}

function onGesture(): void {
  if (!isTouchDevice() || isNativeApp()) return;
  void (async () => {
    await requestAppFullscreen();
    if (document.fullscreenElement) await tryLockLandscape();
  })();
}

function syncOrientationAttribute(): void {
  document.documentElement.dataset.orientation = isPortraitViewport() ? 'portrait' : 'landscape';
}

function hideNativeStatusBar(): void {
  if (!isNativeApp()) return;
  void import('@capacitor/status-bar')
    .then(({ StatusBar }) => StatusBar.hide())
    .catch(() => undefined);
}

function relockIfPossible(): void {
  if (isNativeApp() || isStandaloneApp() || document.fullscreenElement) {
    void tryLockLandscape();
  }
}

export function initMobileExperience(): void {
  syncOrientationAttribute();
  hideNativeStatusBar();

  // Aplikasi native dan PWA terinstal: coba kunci segera saat dibuka. Manifest
  // native sudah mengunci landscape; ini memastikan API juga aktif bila ada.
  if (isNativeApp() || isStandaloneApp()) {
    void tryLockLandscape();
  }

  window.addEventListener('resize', syncOrientationAttribute, { passive: true });
  window.addEventListener(
    'orientationchange',
    () => {
      window.requestAnimationFrame(syncOrientationAttribute);
      relockIfPossible();
    },
    { passive: true },
  );
  document.addEventListener('fullscreenchange', () => {
    if (document.fullscreenElement) void tryLockLandscape();
  });
  const orientation = screen.orientation as LockableOrientation | undefined;
  orientation?.addEventListener?.('change', () => {
    syncOrientationAttribute();
    relockIfPossible();
  });

  // Kembali dari aplikasi lain / kunci layar: kunci ulang bila memungkinkan.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      syncOrientationAttribute();
      relockIfPossible();
    }
  });
  window.addEventListener('pageshow', () => {
    syncOrientationAttribute();
    relockIfPossible();
  });

  // Sentuhan/klik pertama di browser mobile: fullscreen + kunci landscape.
  window.addEventListener('pointerup', onGesture, { passive: true, capture: true });
  window.addEventListener('touchend', onGesture, { passive: true, capture: true });
  window.addEventListener('click', onGesture, { passive: true, capture: true });
}
