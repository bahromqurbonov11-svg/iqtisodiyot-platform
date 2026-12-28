import { useEffect, useRef, useState } from 'react';
import { Card } from '@/components/ui';
import { LocalPresentationViewer } from '@/modules/catalog/PresentationViewer';
import { ReadOnlySlides } from '@/modules/materials/ReadOnlySlides';
import { catalogService } from '@/services/catalog.service';
import { lessonCall, type LessonScreen } from '@/services/lessonNow';
import { supabase } from '@/services/supabase';
import { tr, useI18n } from '@/i18n';

type SlideFile = { title: string; file_path: string };

/** Mavzuning eng yangi taqdimoti: undefined — yuklanmoqda, null — topilmadi. */
function useTopicSlides(number: number) {
  const [found, setFound] = useState<{ number: number; file: SlideFile | null }>();
  const topicId = catalogService.getTopics().data.find(item => item.globalOrder === number)?.id;
  useEffect(() => {
    if (!topicId) return;
    let active = true;
    let timer = 0;
    async function load(attempt: number) {
      const { data, error } = await supabase.from('learning_resources').select('title,file_path')
        .eq('topic_name', topicId!).eq('material_kind', 'slides').ilike('file_name', '%.pptx')
        .order('created_at', { ascending: false }).limit(1);
      if (!active) return;
      if (error && attempt < 5) timer = window.setTimeout(() => void load(attempt + 1), 2000);
      else setFound({ number, file: data?.[0] ?? null });
    }
    void load(0);
    return () => { active = false; window.clearTimeout(timer); };
  }, [number, topicId]);
  return found?.number === number ? found.file : undefined;
}

function SlidesMissing({ loading }: { loading: boolean }) {
  return <p role="status">{loading ? tr('Taqdimot yuklanmoqda…') : tr('Bu mavzu uchun slayd hali yo‘q')}</p>;
}

/** Talaba telefonidagi taqdimot: o‘qituvchi slaydni almashtirsa, bu yerda ham almashadi. */
export function StudentLessonSlides({ screen, external }: { screen: LessonScreen; external?: boolean }) {
  useI18n();
  const file = useTopicSlides(screen.topic);
  return <Card title={tr('{0}-mavzu taqdimoti', screen.topic)} subtitle={tr('O‘qituvchi slaydni almashtirsa, bu yerda ham almashadi.')}>
    {external ? <ReadOnlySlides number={screen.topic} follow={screen.slide ?? 0} />
      : file ? <LocalPresentationViewer key={file.file_path} file={file} follow={{ slide: screen.slide ?? 0, step: screen.step ?? 0 }} />
      : <SlidesMissing loading={file === undefined} />}
  </Card>;
}

/** O‘qituvchi taqdimoti: har bir qadam talabalar ekraniga yuboriladi. */
export function TeacherLessonSlides({ topic, screen }: { topic: number; screen?: LessonScreen | null }) {
  useI18n();
  const file = useTopicSlides(topic);
  const shown = screen?.kind === 'slides' && screen.topic === topic ? screen : undefined;
  const place = useRef({ slide: shown?.slide ?? 0, step: shown?.step ?? 0 });
  const screenId = useRef(shown?.id);
  const sending = useRef(false);
  const [start] = useState(place.current);

  async function send() {
    if (sending.current) return;
    sending.current = true;
    // Tez-tez almashtirilganda faqat oxirgi holat yuboriladi; aloqa uzilsa, qayta uriniladi.
    for (let tries = 0; screenId.current && tries < 10;) {
      const id = screenId.current;
      const sent = place.current;
      const { error } = await lessonCall('slide', { screen: id, ...sent });
      if (error) { tries += 1; await new Promise(resolve => window.setTimeout(resolve, 1000)); continue; }
      if (sent === place.current && id === screenId.current) break;
    }
    sending.current = false;
  }
  useEffect(() => {
    if (screenId.current === shown?.id) return;
    screenId.current = shown?.id;
    // Taqdimot qayta ochilsa, talabalar o‘qituvchi turgan slayddan davom etadi.
    if (shown && (place.current.slide || place.current.step)) void send();
  }, [shown?.id]);

  return file ? <LocalPresentationViewer key={file.file_path} file={file} start={start}
    onMove={next => { place.current = next; void send(); }} /> : <SlidesMissing loading={file === undefined} />;
}
