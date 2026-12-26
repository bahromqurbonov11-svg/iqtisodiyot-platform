import { supabase } from './supabase';

/** Jonli darsdagi umumiy test, reyting, tahlil va baholar. Baza qismi: docs/lesson-test.sql */
export type LessonTest = {
  id: string; topic: number; count: number; startsAt: string; deadline: string;
  closed: boolean; takers: number; finished: number;
};
export type RankRow = { place: number; name: string; correct: number; answered: number; mine: boolean };
export type AnalysisRow = {
  number: number; question: string; options: string[]; answer: number;
  picks: number[]; correct: number; wrong: number; blank: number;
};
export type LessonGrade = { correct: number; total: number; percent: number | null; grade: number | null };
export type LessonTestState = {
  lesson?: string; ended?: boolean; startedAt?: string; serverNow?: string; test?: LessonTest;
  questions?: { question: string; options: string[] }[]; answers?: Record<string, number>; done?: boolean;
  ranking?: RankRow[]; analysis?: AnalysisRow[]; grade?: LessonGrade;
};
export type GradeRow = LessonGrade & { id: string; name: string; suggested: number | null };
export type LessonGrades = { lesson?: string; startedAt?: string; ended?: boolean; rows?: GradeRow[] };

export async function lessonTest<T = LessonTestState>(action: string, payload: object = {}) {
  const { data, error } = await supabase.rpc('econ_lesson_test', { action, payload }).abortSignal(AbortSignal.timeout(8000));
  return { data: (data ?? undefined) as T | undefined, error: error?.message };
}
