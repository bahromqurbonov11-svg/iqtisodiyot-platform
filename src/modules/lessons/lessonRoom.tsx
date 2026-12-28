import { useEffect, useState, type ReactNode } from 'react';
import { Card } from '@/components/ui';
import { useAuth } from '@/services/auth/AuthContext';
import { supabase } from '@/services/supabase';
import { tr, useI18n } from '@/i18n';

/** Talaba qo‘shilgan dars shu kalitda turadi; dars tugagach, LessonPresence uni o‘chiradi. */
export const lessonKey = (student: string) => 'econ-live-lesson:' + student;
const roomKey = (teacher: string, kind: string) => 'econ-lesson-room:' + teacher + ':' + kind;

type ActiveLesson = { id: string; code?: string };

/** Foydalanuvchining hozirgi jonli darsi: undefined — tekshirilmoqda, null — darsda emas. */
export function useActiveLesson() {
  const { user } = useAuth();
  const id = user?.id;
  const role = user?.role;
  const [lesson, setLesson] = useState<ActiveLesson | null>();
  useEffect(() => {
    if (!id) { setLesson(null); return; }
    if (role === 'admin') {
      let active = true;
      setLesson(undefined);
      void supabase.rpc('econ_live_lesson', { action: 'report', payload: {} }).abortSignal(AbortSignal.timeout(4500))
        .then(({ data }) => { if (active) setLesson(data?.id ? { id: data.id, code: data.code } : null); });
      return () => { active = false; };
    }
    const read = () => {
      const saved = localStorage.getItem(lessonKey(id));
      setLesson(saved ? { id: saved } : null);
    };
    read();
    window.addEventListener('lesson-presence-joined', read);
    window.addEventListener('lesson-presence-ended', read);
    return () => {
      window.removeEventListener('lesson-presence-joined', read);
      window.removeEventListener('lesson-presence-ended', read);
    };
  }, [id, role]);
  return lesson;
}

/** O‘qituvchi shu darsda ochgan xona: sahifadan chiqib ketsa ham, unga kodsiz qaytadi. */
export function rememberLessonRoom(teacher: string, kind: string, lesson: string, code: string) {
  localStorage.setItem(roomKey(teacher, kind), lesson + ':' + code);
}
export function lessonRoomCode(teacher: string | undefined, kind: string, lesson: ActiveLesson | null | undefined) {
  if (!teacher || !lesson) return undefined;
  const [savedLesson, code] = (localStorage.getItem(roomKey(teacher, kind)) ?? '').split(':');
  return savedLesson === lesson.id ? code : undefined;
}

/** Darsdagi talabaga kod so‘rash o‘rniga ko‘rsatiladi. Boshqa xonaga kirish yig‘ilgan holda qoladi. */
export function LessonWaiting({ joining, open, children }: { joining: boolean; open: boolean; children: ReactNode }) {
  useI18n();
  if (joining) return <Card title={tr('O‘yinga ulanmoqda…')}><p role="status">{tr('Kod kiritish shart emas, o‘yin o‘zi ochiladi.')}</p></Card>;
  return <>
    <Card title={tr('Siz jonli darsdasiz')}>
      <p>{tr('O‘qituvchi o‘yin boshlasa, u ekraningizda o‘zi ochiladi. Kod kiritish shart emas.')}</p>
    </Card>
    <details className="lesson-other" open={open}><summary>{tr('Boshqa xonaga kod bilan qo‘shilish')}</summary>
      <div className="stack">{children}</div></details>
  </>;
}

/** O‘qituvchining darsda ochilgan xonasida xona kodi o‘rnida turadi. */
export function LessonRoomNote({ code }: { code?: string }) {
  useI18n();
  return <p>{tr('O‘yin darsdagi talabalar ekranida o‘zi ochiladi.')}
    {code && ' ' + tr('Kechikkan talaba dars kodi bilan qo‘shiladi: {0}', code)}</p>;
}
