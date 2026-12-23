import { ArrowRight } from 'lucide-react';
import { useEffect, useState } from 'react';
import { PageHeader, Card, Button } from '@/components/ui';
import { paths } from '@/navigation/paths';
import { appConfig } from '@/config/app.config';
import { catalogService } from '@/services/catalog.service';
import { supabase } from '@/services/supabase';
import { SiteStatTiles } from '@/layouts/VisitReport';
import { LoyaltyAdminCard } from './LoyaltyAdminCard';
import { ResearchLinkAdminCard } from './ResearchLinkAdminCard';
import { BadgeShelf } from '@/modules/student/BadgeShelf';
import { useAuth } from '@/services/auth/AuthContext';
import { useTopicAccess } from '@/services/TopicAccess';
import { tr, useI18n } from '@/i18n';

export function AdminOverviewPage() {
  useI18n();
  const { user } = useAuth();
  const access = useTopicAccess();
  const [topicDraft, setTopicDraft] = useState<number>();
  const [topicSaving, setTopicSaving] = useState(false);
  const [topicMessage, setTopicMessage] = useState('');

  async function saveTopicAccess() {
    if (topicDraft === undefined) return;
    setTopicSaving(true);
    const { data, error } = await supabase.rpc('econ_set_public_topic_limit', { new_maximum: topicDraft });
    if (!error && typeof data === 'number') {
      access.setMaximum(data);
      setTopicDraft(undefined);
    }
    setTopicMessage(error ? tr('Cheklovni saqlab bo‘lmadi.') : tr('Cheklov saqlandi.'));
    setTopicSaving(false);
  }
  const [limit, setLimit] = useState<number>();
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    void supabase.rpc('econ_runner_topic_limit').then(({ data, error }) => {
      if (error) setMessage(tr('O‘yin sozlamalarini yuklab bo‘lmadi.'));
      else setLimit(data);
    });
  }, []);

  async function saveLimit() {
    if (limit === undefined) return;
    setSaving(true);
    const { error } = await supabase.rpc('econ_runner_topic_limit', { maximum: limit });
    setSaving(false);
    setMessage(error ? tr('Chegarani saqlab bo‘lmadi.') : tr('Chegara saqlandi.'));
  }
  return (
    <>
      <PageHeader
        eyebrow={tr('Administrator paneli')}
        title={tr('Umumiy ko‘rinish')}
        description={`${tr(appConfig.subject.name)} · ${appConfig.subject.code}`}
        actions={<Button to={paths.analytics} iconRight={<ArrowRight size={16} />}>{tr('Analitika')}</Button>}
      />

      <LoyaltyAdminCard />
      <ResearchLinkAdminCard />
      <Card title={tr('Mavzu materiallari va testlariga kirish')} subtitle={tr('Tanlangan mavzugacha materiallar va testlar ochiq. Talaba har bir mavzu testida 80 foizdan yuqori natija bilan keyingi mavzuni ochishi mumkin.')} className="mt-5">
        <div className="stack">
          <label htmlFor="public-topic-limit">{tr('Materiallari va testi ochiq bo‘ladigan oxirgi mavzu')}</label>
          <select id="public-topic-limit" className="search-control" value={topicDraft ?? access.maximum ?? ''}
            disabled={access.maximum === null || topicSaving} onChange={event => {
              setTopicDraft(Number(event.target.value));
              setTopicMessage('');
            }}>
            <option value="" disabled>{access.failed ? tr('Sozlamani yuklab bo‘lmadi') : tr('Yuklanmoqda…')}</option>
            <option value="0">{tr('Barcha mavzularda materiallar va testlar yopiq')}</option>
            {catalogService.getTopics().data.map(topic => <option key={topic.id} value={topic.globalOrder}>
              {topic.globalOrder}. {topic.title}
            </option>)}
          </select>
          <Button disabled={topicDraft === undefined || topicSaving} onClick={() => void saveTopicAccess()}>{tr('Cheklovni saqlash')}</Button>
          {topicMessage && <p role="status">{topicMessage}</p>}
        </div>
      </Card>
      {user && <BadgeShelf userId={user.id} topics={new Map()} loading={false} />}

      <Card title={tr('Marraga yugurish va Mergan · Savollar')} className="mt-5">
        <div className="stack">
          <label htmlFor="runner-topic-limit">{tr('Savol chiqadigan oxirgi mavzu')}</label>
          <select id="runner-topic-limit" className="search-control" value={limit ?? ''} disabled={limit === undefined || saving}
            onChange={event => setLimit(Number(event.target.value))}>
            {limit === undefined && <option value="">{tr('Yuklanmoqda…')}</option>}
            {catalogService.getTopics().data.map(topic => (
              <option key={topic.id} value={topic.globalOrder}>{topic.globalOrder}. {topic.title}</option>
            ))}
          </select>
          <Button disabled={limit === undefined || saving} onClick={() => void saveLimit()}>{tr('Chegarani saqlash')}</Button>
          {message && <p role="status">{message}</p>}
        </div>
      </Card>
      <Card title={tr('Sayt statistikasi')} subtitle={tr('Barcha tashriflar va saytda o‘tkazilgan vaqt')} className="mt-5">
        <SiteStatTiles />
      </Card>

      <Card title={tr('Tezkor o‘tish')} className="mt-5">
        <div className="presentation-actions">
          <Button to={paths.analytics} variant="secondary">{tr('Natijalar va analitika')}</Button>
          <Button to={paths.topics} variant="secondary">{tr('Mavzular')}</Button>
          <Button to={paths.games} variant="secondary">{tr('O‘yinlar')}</Button>
        </div>
      </Card>
    </>
  );
}
