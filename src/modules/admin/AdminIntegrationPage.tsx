import { PageHeader, Card, Badge } from '@/components/ui';
import { appConfig } from '@/config/app.config';
import { tr, useI18n } from '@/i18n';

/** Markaziy ko‘p fanli platforma bilan integratsiya rejasi */
export function AdminIntegrationPage() {
  useI18n();
  const ids = [
    ['organization_id', appConfig.organization.id, tr('Ta’lim muassasasi')],
    ['subject_id', appConfig.subject.id, tr('Fan (har bir fan sayti o‘z identifikatoriga ega)')],
    ['topic_id', 'in1-t01 … in2-t13', tr('Mavzu (25 ta)')],
    ['concept_id', tr('mavzu tushunchasi'), tr('Tushuncha')],
    ['learner_id', 'lrn-…', tr('Talaba (barcha fanlar uchun yagona)')],
    ['activity_id', 'test-… / game-…', tr('Test, o‘yin yoki so‘rovnoma')],
    ['attempt_id', tr('server yaratadi'), tr('Har bir urinish')],
  ];

  return (
    <>
      <PageHeader
        eyebrow={tr('Administrator paneli')}
        title={tr('Markaziy platforma bilan integratsiya')}
        description={tr('Bu sayt ko‘p fanli ta’lim ekotizimining birinchi moduli. Quyida ma’lumot almashinuvida ishlatiladigan identifikatorlar.')}
        badges={<Badge tone="info">{tr('API {0}', appConfig.api.version)}</Badge>}
      />
      <div className="mt-5">
        <Card title={tr('Global identifikatorlar')} padded={false}>
          <div className="table-wrap table-wrap--flush">
            <table className="table">
              <thead><tr><th>{tr('Maydon')}</th><th>{tr('Qiymat')}</th><th>{tr('Ma’nosi')}</th></tr></thead>
              <tbody>
                {ids.map(([k, v, d]) => (
                  <tr key={k}><td className="mono">{k}</td><td className="mono small">{v}</td><td className="small">{d}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </>
  );
}
