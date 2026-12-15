import {useEffect, useState} from 'react';
import {registerSW} from 'virtual:pwa-register';

export interface PWAUpdateState {
  needRefresh: boolean;
  pendingReload: boolean;
  checking: boolean;
  offlineReady: boolean;
  lastCheckedAt: number | null;
  statusMessage: string | null;
  swRegistered: boolean;
}

let state: PWAUpdateState = {
  needRefresh: false,
  pendingReload: false,
  checking: false,
  offlineReady: false,
  lastCheckedAt: null,
  statusMessage: null,
  swRegistered: false,
};

const listeners = new Set<(next: PWAUpdateState) => void>();

let initialized = false;
let swRegistration: ServiceWorkerRegistration | null = null;
let updateSWFn: ((reloadPage?: boolean) => Promise<void>) | null = null;
let hadInitialController = false;
let reloadTriggered = false;
let isAudioPlaying = false;
let lastAutoCheckMs = 0;

function emitState(partial: Partial<PWAUpdateState>) {
  state = {...state, ...partial};
  listeners.forEach((listener) => listener(state));
}

function triggerSafeReload() {
  if (reloadTriggered || typeof window === 'undefined') return;
  reloadTriggered = true;
  window.location.reload();
}

export function syncAudioPlaybackState(playing: boolean): void {
  const wasPlaying = isAudioPlaying;
  isAudioPlaying = playing;
  if (wasPlaying && !playing && state.pendingReload) {
    triggerSafeReload();
  }
}

export interface UpdateCheckResult {
  updated: boolean;
  message: string;
}

function waitForInstallingWorker(
  worker: ServiceWorker,
  timeoutMs = 3500,
): Promise<boolean> {
  return new Promise((resolve) => {
    if (worker.state === 'installed') {
      resolve(true);
      return;
    }
    let settled = false;
    const finish = (ready: boolean) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      worker.removeEventListener('statechange', handleStateChange);
      resolve(ready);
    };
    const handleStateChange = () => {
      if (worker.state === 'installed') {
        finish(true);
      } else if (worker.state === 'redundant') {
        finish(false);
      }
    };
    const timer = window.setTimeout(() => finish(false), timeoutMs);
    worker.addEventListener('statechange', handleStateChange);
  });
}

async function performSwUpdateCheck(manual: boolean): Promise<UpdateCheckResult> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    const msg = 'Perangkat sedang offline. Pembaruan akan diperiksa saat kembali online.';
    if (manual) {
      emitState({
        checking: false,
        lastCheckedAt: Date.now(),
        statusMessage: msg,
      });
    }
    return {updated: false, message: msg};
  }

  if (!swRegistration) {
    if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
      try {
        const existingReg = await navigator.serviceWorker.getRegistration();
        if (existingReg) {
          swRegistration = existingReg;
          emitState({swRegistered: true});
        }
      } catch {
        // ignore if unsupported in current preview context
      }
    }
  }

  if (!swRegistration) {
    const msg =
      'Katalog dan tampilan telah disegarkan. Pembaruan otomatis aktif pada aplikasi PWA terpasang.';
    if (manual) {
      emitState({
        checking: false,
        lastCheckedAt: Date.now(),
        statusMessage: msg,
      });
    }
    return {updated: false, message: msg};
  }

  if (manual) {
    emitState({checking: true, statusMessage: 'Memeriksa versi terbaru aplikasi...'});
  }

  try {
    await swRegistration.update();

    if (swRegistration.installing) {
      emitState({
        checking: true,
        lastCheckedAt: Date.now(),
        statusMessage: 'Mengunduh pembaruan aplikasi...',
      });
      if (manual) {
        await waitForInstallingWorker(swRegistration.installing);
      } else {
        return {updated: false, message: 'Mengunduh pembaruan aplikasi di latar belakang...'};
      }
    }

    if (swRegistration.waiting) {
      const msg = 'Pembaruan aplikasi ditemukan dan sedang diterapkan...';
      emitState({
        needRefresh: true,
        checking: false,
        lastCheckedAt: Date.now(),
        statusMessage: msg,
      });
      if (manual || !isAudioPlaying) {
        if (updateSWFn) {
          await updateSWFn(true);
        }
        window.setTimeout(() => triggerSafeReload(), 600);
      }
      return {updated: true, message: msg};
    }

    const msg = 'Aplikasi dan katalog sudah menggunakan versi terbaru.';
    if (manual) {
      emitState({
        checking: false,
        lastCheckedAt: Date.now(),
        statusMessage: msg,
      });
    } else {
      emitState({lastCheckedAt: Date.now()});
    }
    return {updated: false, message: msg};
  } catch {
    const msg = 'Tidak dapat menghubungi server pembaruan saat ini.';
    if (manual) {
      emitState({
        checking: false,
        lastCheckedAt: Date.now(),
        statusMessage: msg,
      });
    }
    return {updated: false, message: msg};
  }
}

function scheduleAutoCheck() {
  const now = Date.now();
  if (now - lastAutoCheckMs < 15_000) return;
  lastAutoCheckMs = now;
  void performSwUpdateCheck(false);
}

export function initPWAUpdater(): void {
  if (initialized || typeof window === 'undefined') return;
  initialized = true;

  if (!('serviceWorker' in navigator)) {
    return;
  }

  hadInitialController = Boolean(navigator.serviceWorker.controller);

  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadInitialController) {
      hadInitialController = true;
      return;
    }
    if (isAudioPlaying) {
      emitState({
        needRefresh: true,
        pendingReload: true,
        checking: false,
        statusMessage:
          'Versi baru aplikasi telah diunduh dan akan otomatis aktif saat musik dijeda.',
      });
      return;
    }
    triggerSafeReload();
  });

  try {
    updateSWFn = registerSW({
      immediate: true,
      onNeedRefresh() {
        emitState({
          needRefresh: true,
          checking: false,
          lastCheckedAt: Date.now(),
          statusMessage: 'Pembaruan aplikasi baru tersedia.',
        });
        if (!isAudioPlaying && updateSWFn) {
          void updateSWFn(true);
        }
      },
      onOfflineReady() {
        emitState({
          offlineReady: true,
          checking: false,
          lastCheckedAt: Date.now(),
        });
      },
      onRegisteredSW(_swUrl, registration) {
        if (!registration) return;
        swRegistration = registration;
        emitState({swRegistered: true, lastCheckedAt: Date.now()});

        registration.addEventListener('updatefound', () => {
          const installing = registration.installing;
          if (!installing) return;
          installing.addEventListener('statechange', () => {
            if (
              installing.state === 'installed' &&
              navigator.serviceWorker.controller
            ) {
              emitState({
                needRefresh: true,
                checking: false,
                lastCheckedAt: Date.now(),
                statusMessage: 'Versi baru aplikasi siap diterapkan.',
              });
              if (!isAudioPlaying && updateSWFn) {
                void updateSWFn(true);
              }
            }
          });
        });

        window.setTimeout(() => scheduleAutoCheck(), 2500);
      },
    });
  } catch {
    // Graceful no-op in environments without SW support
  }

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      scheduleAutoCheck();
    }
  });

  window.addEventListener('focus', scheduleAutoCheck);
  window.addEventListener('online', scheduleAutoCheck);
  window.setInterval(scheduleAutoCheck, 10 * 60 * 1000);
}

export async function checkForAppUpdate(): Promise<UpdateCheckResult> {
  return performSwUpdateCheck(true);
}

export async function applyAppUpdate(): Promise<void> {
  if (updateSWFn && state.needRefresh && !state.pendingReload) {
    try {
      await updateSWFn(true);
      window.setTimeout(() => triggerSafeReload(), 600);
      return;
    } catch {
      // fall through to direct reload
    }
  }
  triggerSafeReload();
}

export function forceReloadApp(): void {
  triggerSafeReload();
}

export function usePWAUpdate(): PWAUpdateState {
  const [snapshot, setSnapshot] = useState<PWAUpdateState>(state);

  useEffect(() => {
    listeners.add(setSnapshot);
    setSnapshot(state);
    return () => {
      listeners.delete(setSnapshot);
    };
  }, []);

  return snapshot;
}
