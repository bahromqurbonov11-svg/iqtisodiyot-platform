import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router-dom';
import { router } from '@/app/router';
import { SiteStatsProvider } from '@/layouts/VisitReport';
import { TimeTracker } from '@/layouts/TimeTracker';
import { LessonPresence, LessonStatusBar } from '@/modules/lessons/LiveLesson';
import { I18nProvider, prepareLocale } from '@/i18n';
import { AuthProviderRoot } from '@/services/auth/AuthContext';
import { TopicAccessProvider } from '@/services/TopicAccess';
import '@/styles/tokens.css';
import '@/styles/base.css';
import '@/styles/components.css';
import '@/styles/layout.css';
import '@/styles/pages.css';
import '@/styles/motion.css';
import '@/styles/v2.css';
import '@/styles/v3.css';
import '@/styles/v4.css';
import '@/styles/v5.css';
import '@/styles/v6.css';
import '@/styles/v7.css';
import '@/styles/v8.css';

void prepareLocale().then(() => createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <I18nProvider>
      <AuthProviderRoot>
        <TimeTracker />
        <LessonPresence router={router} />
        <SiteStatsProvider><TopicAccessProvider><RouterProvider router={router} /></TopicAccessProvider></SiteStatsProvider>
        <LessonStatusBar />
      </AuthProviderRoot>
    </I18nProvider>
  </StrictMode>,
));
