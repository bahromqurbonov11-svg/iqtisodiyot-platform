import { PageHeader, Card, StatusBadge } from '@/components/ui';
import { LanguageSelect } from '@/components/LanguageSelect';
import { useAuth } from '@/services/auth/AuthContext';
import { tr, useI18n } from '@/i18n';

export function CabinetProfilePage() {
  useI18n();
  const { user } = useAuth();
  if (!user) return null;
  return (
    <>
      <PageHeader eyebrow={tr('Talaba kabineti')} title={tr('Profil')} description={tr('Shaxsiy ma’lumotlar va akkaunt holati.')} />
      <div className="grid grid--2 mt-5">
        <Card title={tr('Shaxsiy ma’lumotlar')}>
          <dl className="kv">
            <div><dt>{tr('F.I.Sh.')}</dt><dd>{user.fullName}</dd></div>
            <div><dt>{tr('Guruh')}</dt><dd>{user.group}</dd></div>
            <div><dt>{tr('Rol')}</dt><dd>{tr('Talaba')}</dd></div>
            <div><dt>{tr('Akkaunt holati')}</dt><dd><StatusBadge status={user.status} /></dd></div>
            <div><dt>{tr('Interfeys menyulari tili')}</dt><dd><LanguageSelect /></dd></div>
          </dl>
        </Card>
      </div>
    </>
  );
}
