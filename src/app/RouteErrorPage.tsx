import { useEffect } from 'react';
import { useRouteError } from 'react-router-dom';
import { Button } from '@/components/ui';
import { paths } from '@/navigation/paths';
import { tr, useI18n } from '@/i18n';

const reloadKey = 'platform:route-reload';

export function RouteErrorPage() {
  useI18n();
  const error = useRouteError();
  const failedImport = error instanceof Error &&
    /failed to fetch dynamically imported module|error loading dynamically imported module|importing a module script failed|unable to preload css/i.test(error.message);

  useEffect(() => {
    if (!failedImport || !navigator.onLine) return;

    try {
      const lastReload = Number(sessionStorage.getItem(reloadKey));
      if (Date.now() - lastReload < 60_000) return;
      sessionStorage.setItem(reloadKey, String(Date.now()));
    } catch {
      // Without session storage, a manual retry avoids a reload loop.
      return;
    }

    window.location.reload();
  }, [failedImport]);

  return (
    <main className="container page empty-page">
      <h1>{tr('Sahifani yuklab bo‘lmadi')}</h1>
      <p className="muted">{tr('Internet aloqasini tekshiring va qayta urinib ko‘ring.')}</p>
      <div>
        <Button onClick={() => window.location.reload()}>{tr('Qayta yuklash')}</Button>{' '}
        <Button to={paths.home}>{tr('Bosh sahifaga qaytish')}</Button>
      </div>
    </main>
  );
}
