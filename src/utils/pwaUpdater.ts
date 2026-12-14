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

async function performSwUpdateCheck(manual: boolean): Promise<void> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    if (manual) {
      emitState({
        checking: false,
        lastCheckedAt: Date.now(),
        statusMessage: 'Perangkat sedang offline. Pembaruan akan diperiksa saat kembali online.',
      });
    }
    return;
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
    if (manual) {
      emitState({
        checking: false,
        lastCheckedAt: Date.now(),
        statusMessage:
          'Mode sinkronisasi langsung aktif. Pembaruan UI otomatis aktif saat diakses melalui PWA produksi.',
      });
    }
    return;
  }

  if (manual) {
    emitState({checking: true, statusMessage: 'Memeriksa versi terbaru aplikasi...'});
  }

  try {
    await swRegistration.update();

    if (swRegistration.waiting) {
      emitState({
        needRefresh: true,
        checking: false,
        lastCheckedAt: Date.now(),
        statusMessage: 'Pembaruan aplikasi siap diterapkan.',
      });
      if (!isAudioPlaying && updateSWFn) {
        await updateSWFn(true);
      }
      return;
    }

    if (swRegistration.installing) {
      emitState({
        checking: true,
        lastCheckedAt: Date.now(),
        statusMessage: 'Mengunduh pembaruan aplikasi di latar belakang...',
      });
      return;
    }

    if (manual) {
      emitState({
        checking: false,
        lastCheckedAt: Date.now(),
        statusMessage: 'Aplikasi sudah menggunakan versi terbaru.',
      });
    } else {
      emitState({lastCheckedAt: Date.now()});
    }
  } catch {
    if (manual) {
      emitState({
        checking: false,
        lastCheckedAt: Date.now(),
        statusMessage: 'Tidak dapat menghubungi server pembaruan saat ini.',
      });
    }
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

export async function checkForAppUpdate(): Promise<void> {
  await performSwUpdateCheck(true);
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
