  import { Lock, ArrowLeft } from 'lucide-react';
import { Brand } from '@/components/Brand';
import { Button } from '@/components/ui';
import { paths } from '@/navigation/paths';
import { tr, useI18n } from '@/i18n';

export function AccessGate({ required }: { required: 'student' | 'admin' }) {
  useI18n();
  const isAdmin = required === 'admin';

  return (
    <div className="gate">
      <div className="gate__card">
        <Brand />
        <div className="gate__icon"><Lock size={26} /></div>
        <h1 className="gate__title">{isAdmin ? tr('Administrator paneli') : tr('Talaba kabineti')}</h1>
        <p className="muted">
          {isAdmin ? tr('Fan administratori hisobi bilan kiring.') : tr('Tasdiqlangan talaba hisobi bilan kiring.')}
        </p>
        <Button to="/kirish" size="lg" block>{tr('Kirish')}</Button>
        <Button to={paths.home} variant="ghost" icon={<ArrowLeft size={16} />}>{tr('Bosh sahifaga qaytish')}</Button>
      </div>
    </div>
  );
}
