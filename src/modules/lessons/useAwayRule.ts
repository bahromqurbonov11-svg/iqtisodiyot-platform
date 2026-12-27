import { useCallback, useEffect, useState } from 'react';
import { lessonTest } from '@/services/lessonTest.service';

/** Shundan qisqa chiqish (bildirishnoma, tasodifiy bosish, sahifani yangilash) sanalmaydi. */
const GRACE_MS = 3000;
/** Ikkinchi chiqishdan keyin natija rasmiy emas, keyingilari hech narsani o‘zgartirmaydi. */
const LIMIT = 2;

type Away = { count: number; seen: number; leftAt?: number };
const EMPTY: Away = { count: 0, seen: 0 };

function load(key: string): Away {
  try { return { ...EMPTY, ...JSON.parse(localStorage.getItem(key) ?? '{}') }; } catch { return EMPTY; }
}

/**
 * Test paytida saytdan chiqishlarni sanaydi. Holat telefonda saqlanadi: sahifa yopilsa yoki internet uzilsa ham
 * chiqish yo‘qolmaydi. Rasmiy sanoq serverda (`away` amali), u faqat oshadi.
 */
export function useAwayRule(testId: string | undefined, student: string, running: boolean, saved = 0) {
  const key = 'lesson-away:' + testId + ':' + student;
  const [away, setAway] = useState<Away>(EMPTY);
  const update = useCallback((change: (current: Away) => Away) => {
    const next = change(load(key));
    try { localStorage.setItem(key, JSON.stringify(next)); } catch { /* xotira yopiq: faqat shu sahifada ishlaydi */ }
    setAway(next);
  }, [key]);

  useEffect(() => {
    if (!running) return;
    const leave = () => update(current => ({ ...current, leftAt: current.leftAt ?? Date.now() }));
    const back = () => update(({ leftAt, ...current }) =>
      leftAt && Date.now() - leftAt > GRACE_MS ? { ...current, count: Math.min(LIMIT, current.count + 1) } : current);
    const change = () => document.hidden ? leave() : back();
    change();
    document.addEventListener('visibilitychange', change);
    window.addEventListener('pagehide', leave);
    window.addEventListener('pageshow', change);
    return () => {
      document.removeEventListener('visibilitychange', change);
      window.removeEventListener('pagehide', leave);
      window.removeEventListener('pageshow', change);
    };
  }, [running, update]);

  const count = running ? Math.max(saved, away.count) : 0;
  const pending = running && away.count > saved;
  const [sent, setSent] = useState(0);
  useEffect(() => {
    if (!pending) return;
    let active = true;
    const send = async () => {
      const { error } = await lessonTest('away', { id: testId, count: away.count });
      if (active && !error) setSent(away.count);
    };
    void send();
    const timer = window.setInterval(() => void send(), 1500);
    return () => { active = false; window.clearInterval(timer); };
  }, [pending, testId, away.count]);

  return {
    /** 0 bo‘lsa ogohlantirish yo‘q, 1 yoki 2 bo‘lsa shu chiqish haqidagi xabar ko‘rsatiladi. */
    warning: count > away.seen ? count : 0,
    pending: pending && sent < away.count,
    accept: () => update(current => ({ ...current, seen: count })),
  };
}
