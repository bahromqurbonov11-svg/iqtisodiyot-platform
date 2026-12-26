import { NavLink } from 'react-router-dom';
import { BookOpen, ClipboardCheck, Gamepad2, Home, Library, Radio } from 'lucide-react';
import { paths } from '@/navigation/paths';
import { useAuth } from '@/services/auth/AuthContext';
import { useLessonCalling } from '@/modules/lessons/LiveLesson';
import { localized, tr, useI18n } from '@/i18n';

/**
 * Telefon uchun pastki tezkor menyu: asosiy bo‘limlarga bir bosishda o‘tish.
 * Faqat tor ekranlarda ko‘rinadi (uslub: src/styles/v3.css).
 */
const tabs = localized([
  { to: paths.home, label: 'Bosh', icon: Home, end: true },
  { to: paths.topics, label: 'Mavzular', icon: BookOpen },
  { to: paths.materials, label: 'Materiallar', icon: Library },
  { to: paths.tests, label: 'Testlar', icon: ClipboardCheck },
  { to: paths.games, label: 'O‘yinlar', icon: Gamepad2 },
]);
const lesson = localized({ label: 'Jonli dars' });

export function MobileTabBar() {
  useI18n();
  const { user } = useAuth();
  const calling = useLessonCalling();
  const lessonPath = !user ? paths.login + '?dars=1' : user.role === 'admin' ? paths.adminLesson : paths.cabinetLesson;
  const items: { to: string; label: string; icon: typeof Radio; end?: boolean; calling?: boolean }[] = [...tabs, { to: lessonPath, label: lesson.label, icon: Radio, end: false, calling }];
  return (
    <nav className="tabbar" aria-label={tr('Tezkor menyu')}>
      {items.map(({ to, label, icon: Icon, end, calling: live }) => (
        <NavLink key={to} to={to} end={end} className={({ isActive }) => 'tabbar__item' + (isActive ? ' is-active' : '') + (live ? ' is-live' : '')}
          aria-label={live ? tr('Jonli dars boshlandi') : undefined}>
          <span className="tabbar__icon"><Icon size={21} aria-hidden /></span>
          <span className="tabbar__label">{label}</span>
        </NavLink>
      ))}
    </nav>
  );
}
