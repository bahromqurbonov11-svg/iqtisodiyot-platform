import { Link } from 'react-router-dom';
import { Brand } from '@/components/Brand';
import { paths } from '@/navigation/paths';
import { appConfig } from '@/config/app.config';
import { tr, useI18n } from '@/i18n';
import { useAuth } from '@/services/auth/AuthContext';
import { SiteStatsLine } from './VisitReport';

export function Footer() {
  const { t } = useI18n();
  const { user } = useAuth();
  return (
    <footer className="site-footer">
      <div className="container site-footer__grid">
        <div className="site-footer__about">
          <Brand />
          <p className="muted small">
            {tr('{0}. Fan kodi {1}. Platforma talabalar bilimidagi bo‘shliqlarni aniqlash va o‘qituvchiga tahliliy ma’lumot berish uchun ishlab chiqilgan.', tr(appConfig.organization.name), appConfig.subject.code)}
          </p>
          <address className="small" style={{ fontStyle: 'normal', marginTop: 12, lineHeight: 1.65 }}>
            <div>{tr('Mualliflar:')}</div>
            <ul className="site-footer__authors">
              <li><strong>{tr('Shadmanov Erkin Sherkulovich')}</strong></li>
              <li><strong>{tr('Qurbonov Baxromjon Baxtiyor o‘g‘li')}</strong></li>
            </ul>
            <div>{tr('Telefon:')}{' '}<a href="tel:+998938636355" className="link">+998 93 863 63 55</a></div>
            <div>{tr('Telegram:')}{' '}<a href="https://t.me/BaxromjonQurbonov" className="link">{'@BaxromjonQurbonov'}</a></div>
          </address>
        </div>
        <div>
          <h4>{t.nav.study}</h4>
          <ul>
            <li><Link to={paths.topics}>{t.nav.topics}</Link></li>
            <li><Link to={paths.materials}>{t.nav.materials}</Link></li>
            <li><Link to={paths.about}>{t.nav.about}</Link></li>
          </ul>
        </div>
        <div>
          <h4>{t.nav.tests}</h4>
          <ul>
            <li><Link to={paths.tests}>{t.nav.tests}</Link></li>
            <li><Link to={paths.games}>{t.nav.games}</Link></li>
            <li><Link to={paths.simulator}>{t.nav.simulator}</Link></li>
          </ul>
        </div>
        <div>
          <h4>{t.nav.cabinet}</h4>
          <ul>
            <li><Link to={paths.cabinet}>{t.nav.cabinet}</Link></li>
            {user?.role === 'student' && (
              <li><Link to={paths.cabinetResults}>{t.nav.results}</Link></li>
            )}
          </ul>
        </div>
      </div>
      <div className="container site-footer__bottom">
        <SiteStatsLine />
        <div>
          <p>{tr('© 2026 Shadmanov E.Sh., Qurbonov B.B. Barcha huquqlar himoyalangan.')}</p>
          <p>{tr('Sayt materiallaridan foydalanganda «Iqtisodiyot nazariyasi — ta’lim va analitika» saytini manba sifatida ko‘rsating.')}</p>
        </div>
      </div>
    </footer>
  );
}
