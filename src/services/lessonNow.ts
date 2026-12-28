import { useSyncExternalStore } from 'react';
import { supabase } from './supabase';

/** O‘qituvchi darsda hammaga ochgan oyna. Har ochishda `id` yangilanadi. Baza qismi: docs/live-lesson.sql */
export type LessonScreen = {
  id: string; kind: 'topic' | 'slides' | 'game' | 'room'; topic: number;
  slug?: string; code?: string; slide?: number; step?: number;
};
export type LessonGame = { kind: 'jonli' | 'battle' | 'debat'; code: string };

export const lessonCall = (action: string, payload: object = {}) =>
  supabase.rpc('econ_live_lesson', { action, payload }).abortSignal(AbortSignal.timeout(8000));

type LessonNow = { topic?: number; screen?: LessonScreen };
let now: LessonNow = {};
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };

/** Talaba qatnashayotgan darsning mavzusi va ochiq oynasi. Uni LessonPresence yangilab turadi. */
export function setLessonNow(next: LessonNow) {
  if (JSON.stringify(next) === JSON.stringify(now)) return;
  now = next;
  listeners.forEach(listener => listener());
}
export const useLessonNow = () => useSyncExternalStore(subscribe, () => now);

/** Qo‘shilgandan keyingi eslatma o‘qilguncha oyna o‘zi ochilmay turadi. */
let held = false;
export const lessonHeld = () => held;
export function holdLesson(value: boolean) { held = value; }
