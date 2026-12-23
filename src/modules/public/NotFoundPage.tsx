import { Button } from '@/components/ui';
import { paths } from '@/navigation/paths';
import { tr, useI18n } from '@/i18n';

export function NotFoundPage() {
  useI18n();
  return (
    <div className="container page empty-page">
      <div className="empty-page__code serif">404</div>
      <h1>{tr('Sahifa topilmadi')}</h1>
      <p className="muted">{tr('Manzil noto‘g‘ri yoki sahifa hali yaratilmagan.')}</p>
      <Button to={paths.home}>{tr('Bosh sahifaga qaytish')}</Button>
    </div>
  );
}
