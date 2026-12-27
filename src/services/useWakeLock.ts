import { useEffect } from 'react';

/** Test paytida telefon ekrani o‘zi o‘chib qolmasin. Brauzer rad etsa, sayt odatdagidek ishlayveradi. */
export function useWakeLock(active: boolean) {
  useEffect(() => {
    if (!active || !('wakeLock' in navigator)) return;
    let lock: WakeLockSentinel | undefined;
    let stopped = false;
    async function request() {
      if (document.hidden) return;
      try {
        const next = await navigator.wakeLock.request('screen');
        if (stopped) void next.release(); else lock = next;
      } catch { /* Batareya kam bo‘lsa, brauzer rad etishi mumkin. */ }
    }
    void request();
    document.addEventListener('visibilitychange', request);
    return () => {
      stopped = true;
      document.removeEventListener('visibilitychange', request);
      void lock?.release();
    };
  }, [active]);
}
