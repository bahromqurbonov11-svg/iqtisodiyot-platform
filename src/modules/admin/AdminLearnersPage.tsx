import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Card, PageHeader } from '@/components/ui';
import { paths } from '@/navigation/paths';
import { useAdminActivity } from './adminActivity';
import { AdminBadgesCard } from './AdminBadgesCard';
import { tr, useI18n } from '@/i18n';

export function AdminLearnersPage() {
  useI18n();
  const { data, error } = useAdminActivity();
  const [group, setGroup] = useState('');
  const [query, setQuery] = useState('');
  const students = (data?.students ?? []).filter(student =>
    (!group || String(student.group_id) === group) && student.name.toLocaleLowerCase('uz').includes(query.trim().toLocaleLowerCase('uz')));
  return <>
    <PageHeader eyebrow={tr('Administrator paneli')} title={tr('Talabalar va guruhlar')} />
    <Card className="mt-5">
      {error && <p role="alert">{tr('Ro‘yxatni yuklab bo‘lmadi.')}</p>}
      {!data && !error && <p role="status">{tr('Ro‘yxat yuklanmoqda…')}</p>}
      {data && <div className="stack">
        <div className="admin-summary">
          <strong>{tr('{0} ta guruh', data.groups.length)}</strong><strong>{tr('{0} ta talaba', data.students.length)}</strong>
        </div>
        <label>{tr('Guruh')}<select className="search-control" value={group} onChange={e => setGroup(e.target.value)}>
          <option value="">{tr('Barcha guruhlar')}</option>
          {data.groups.map(g => <option key={g.id} value={g.id}>{g.name} ({data.students.filter(s => s.group_id === g.id).length})</option>)}
        </select></label>
        <label>{tr('Ism yoki familiya')}<input type="search" className="search-control" value={query} onChange={e => setQuery(e.target.value)} /></label>
        <p>{tr('{0} ta talaba', students.length)}</p>
        {students.length > 0 && <ul className="admin-roster">
          {students.map(s => <li key={s.id}>
            <strong>{s.name || tr('Ismi kiritilmagan')}</strong>
            <span>{data.groups.find(g => g.id === s.group_id)?.name ?? tr('Guruh biriktirilmagan')}</span>
            <Link to={paths.analytics + '?talaba=' + s.id}>{tr('Natijalar')}</Link>
          </li>)}
        </ul>}
      </div>}
    </Card>
    <AdminBadgesCard />
  </>;
}
