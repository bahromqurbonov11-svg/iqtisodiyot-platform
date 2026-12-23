
import { useEffect, useState, type FormEvent } from 'react';
import {
  BookOpen,
  Upload,
  FileText,
  RefreshCw,
  Trash2,
  Download,
} from 'lucide-react';
import { PageHeader, Card, Button } from '@/components/ui';
import { catalogService } from '@/services/catalog.service';
import { supabase } from '@/services/supabase';
import { useAuth } from '@/services/auth/AuthContext';
import { paths } from '@/navigation/paths';
import { powerpointEmbedUrl } from '@/services/powerpointEmbed';
import { tr, useI18n } from '@/i18n';
import { fileTitle } from '@/i18n/remote';

type Resource = {
  id: string;
  title: string;
  description: string | null;
  topic_name: string | null;
  file_name: string;
  file_path: string;
  deletion_pending?: boolean;
  powerpoint_embed_url?: string | null;
  file_type: string | null;
  file_size: number | null;
  created_at: string;
};

const BUCKET = 'learning-resources';
const MAX_SIZE = 25 * 1024 * 1024;

export function AdminContentPage() {
  useI18n();
  const { user } = useAuth();
  const topics = catalogService.getTopics().data;

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [topicName, setTopicName] = useState('');
  const [kind, setKind] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [fileInputKey, setFileInputKey] = useState(0);

  const [resources, setResources] = useState<Resource[]>([]);
  const [embedResource, setEmbedResource] = useState('');
  const [embedDraft, setEmbedDraft] = useState('');
  const [embedStatus, setEmbedStatus] = useState('');
  const [embedSaving, setEmbedSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  async function loadResources() {
    setLoading(true);

    const { data, error: loadError } = await supabase
      .from('learning_resources')
      .select('*')
      .order('created_at', { ascending: false });

    if (loadError) {
      setError(loadError.message);
    } else {
      setResources((data ?? []) as Resource[]);
    }

    setLoading(false);
  }

  useEffect(() => {
    void loadResources();
  }, []);

  async function handleUpload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setMessage('');

    if (!user || user.role !== 'admin') {
      setError(tr('Faqat administrator resurs yuklay oladi.'));
      return;
    }

    if (!title.trim() || !topicName || !kind || !file) {
      setError(tr('Resurs nomi, mavzu, turi va faylni kiriting.'));
      return;
    }

    if (file.size > MAX_SIZE) {
      setError(tr('Fayl hajmi 25 MB dan oshmasligi kerak.'));
      return;
    }

    setUploading(true);

    try {
      const { data: authData, error: authError } =
        await supabase.auth.getUser();

      if (authError || !authData.user) {
        throw new Error(tr('Qayta tizimga kiring.'));
      }

      const extension =
        file.name.split('.').pop()?.toLowerCase() || 'bin';

      const filePath =
        `${topicName}/${crypto.randomUUID()}.${extension}`;

      const { error: uploadError } = await supabase.storage
        .from(BUCKET)
        .upload(filePath, file, {
          contentType: file.type || 'application/octet-stream',
          upsert: false,
        });

      if (uploadError) throw uploadError;

      const { error: insertError } = await supabase
        .from('learning_resources')
        .insert({
          title: title.trim(),
          description: description.trim() || null,
          topic_name: topicName,
          material_kind: kind,
          file_name: file.name,
          file_path: filePath,
          file_type: file.type || null,
          file_size: file.size,
          uploaded_by: authData.user.id,
        });

      if (insertError) {
        const { error: cleanupError } = await supabase.storage
          .from(BUCKET)
          .remove([filePath]);

        if (cleanupError) {
          console.error('Faylni tozalashda xatolik:', cleanupError);
        }

        throw insertError;
      }

      setTitle('');
      setKind('');
      setDescription('');
      setTopicName('');
      setFile(null);
      setFileInputKey((value) => value + 1);
      setMessage(tr('Resurs muvaffaqiyatli yuklandi.'));

      await loadResources();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : tr('Resursni yuklashda xatolik yuz berdi.')
      );
    } finally {
      setUploading(false);
    }
  }

  async function handleDownload(resource: Resource) {
    setError('');

    const { data, error: downloadError } = await supabase.storage
      .from(BUCKET)
      .createSignedUrl(resource.file_path, 60, {
        download: resource.file_name,
      });

    if (downloadError || !data?.signedUrl) {
      setError(downloadError?.message || tr('Faylni ochib bo‘lmadi.'));
      return;
    }

    const link = document.createElement('a');
    link.href = data.signedUrl;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    document.body.appendChild(link);
    link.click();
    link.remove();
  }

  async function handleDelete(resource: Resource) {
    if (user?.role !== 'admin') {
      setError(tr('Faqat administrator resurs o‘chira oladi.'));
      return;
    }

    if (!window.confirm(tr('"{0}" resursi o‘chirilsinmi?', fileTitle(resource.title)))) {
      return;
    }

    setError('');
    setMessage('');

    if (!resource.deletion_pending) {
      const { error } = await supabase.from('learning_resources')
        .update({ deletion_pending: true }).eq('id', resource.id).select('id').single();
      if (error) { setError(tr('O‘chirishni boshlashning imkoni bo‘lmadi.')); return; }
      setResources(rows => rows.map(row => row.id === resource.id ? { ...row, deletion_pending: true } : row));
    }

    const { error: storageError } = await supabase.storage
      .from(BUCKET)
      .remove([resource.file_path]);

    if (storageError) {
      setError(tr('Faylni o‘chirib bo‘lmadi. Shu resursda o‘chirishni qayta urining.'));
      return;
    }

    const { error: deleteError } = await supabase
      .from('learning_resources')
      .delete()
      .eq('id', resource.id);

    if (deleteError) {
      setError(tr('Ro‘yxatdagi yozuvni tozalab bo‘lmadi. Shu resursda o‘chirishni qayta urining.'));
      return;
    }

    setMessage(tr('Resurs o‘chirildi.'));
    await loadResources();
  }

  function formatSize(size: number | null) {
    if (size === null) return '—';
    return `${(size / 1024 / 1024).toFixed(2)} MB`;
  }

  return (
    <>
      <PageHeader
        eyebrow={tr('Administrator paneli')}
        title={tr('Kontent boshqaruvi')}
        description={tr('O‘quv resurslarini yuklash va boshqarish.')}
      />

      <Card title={tr('PowerPoint for the web')} className="mt-5">
        <form className="stack" onSubmit={async event => {
          event.preventDefault();
          if (!embedResource || user?.role !== 'admin') return;
          const url = powerpointEmbedUrl(embedDraft);
          if (embedDraft.trim() && !url) {
            setEmbedStatus(tr('OneDrive yoki SharePoint bergan Embed havolasini kiriting.'));
            return;
          }
          setEmbedSaving(true);
          const { data, error } = await supabase.from('learning_resources')
            .update({ powerpoint_embed_url: url }).eq('id', embedResource).select('id').single();
          if (!error && data) {
            setResources(rows => rows.map(row => row.id === embedResource ? { ...row, powerpoint_embed_url: url } : row));
          }
          setEmbedStatus(error || !data ? tr('Havolani saqlab bo‘lmadi.') : tr('Sozlama saqlandi.'));
          setEmbedSaving(false);
        }}>
          <label htmlFor="powerpoint-resource">{tr('Taqdimot')}</label>
          <select id="powerpoint-resource" className="search-control" value={embedResource} disabled={embedSaving}
            required onChange={event => {
              const id = event.target.value;
              setEmbedResource(id);
              setEmbedDraft(resources.find(row => row.id === id)?.powerpoint_embed_url ?? '');
              setEmbedStatus('');
            }}>
            <option value="">{tr('Taqdimotni tanlang')}</option>
            {resources.filter(row => /\.pptx$/i.test(row.file_name)).map(row =>
              <option key={row.id} value={row.id}>{row.title}</option>)}
          </select>
          <label htmlFor="powerpoint-embed">{tr('Microsoft Embed havolasi')}</label>
          <input id="powerpoint-embed" type="url" className="search-control" value={embedDraft} maxLength={4096}
            disabled={!embedResource || embedSaving} onChange={event => setEmbedDraft(event.target.value)} />
          <Button type="submit" disabled={!embedResource || embedSaving}>{tr('Saqlash')}</Button>
          {embedStatus && <p role="status">{embedStatus}</p>}
        </form>
      </Card>
      <Card title={tr('Yangi resurs yuklash')} className="mt-5">
        <form onSubmit={handleUpload}>
          <div className="mt-3">
            <label htmlFor="resource-title">
              {tr('Resurs nomi')}
            </label>
            <input
              id="resource-title"
              className="input"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder={tr('Masalan: Talab va taklif mavzusi')}
              required
            />
          </div>

          <div className="mt-3">
            <label htmlFor="resource-topic">
              {tr('Mavzu')}
            </label>
            <select
              id="resource-topic"
              className="input"
              value={topicName}
              onChange={(event) => setTopicName(event.target.value)}
              required
            >
              <option value="">{tr('Mavzuni tanlang')}</option>
              {topics.map((topic) => (
                <option key={topic.id} value={topic.id}>
                  {topic.globalOrder}. {topic.title}
                </option>
              ))}
            </select>
          </div>

          <div className="mt-3">
            <label htmlFor="resource-kind">{tr('Material turi')}</label>
            <select id="resource-kind" className="input" value={kind} onChange={(event) => setKind(event.target.value)} required>
              <option value="">{tr('Turini tanlang')}</option>
              <option value="slides">{tr('Taqdimot')}</option>
              <option value="lecture">{tr('Ma’ruza')}</option>
              <option value="glossary">{tr('Glossariy')}</option>
              <option value="case">{tr('Keys / amaliy topshiriq')}</option>
            </select>
          </div>

          <div className="mt-3">
            <label htmlFor="resource-description">
              {tr('Tavsif')}
            </label>
            <textarea
              id="resource-description"
              className="input"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder={tr('Resurs haqida qisqacha ma’lumot')}
              rows={3}
            />
          </div>

          <div className="mt-3">
            <label htmlFor="resource-file">
              {tr('Fayl tanlash')}
            </label>
            <input
              key={fileInputKey}
              id="resource-file"
              type="file"
              className="input"
              accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.jpg,.jpeg,.png,.zip"
              onChange={(event) =>
                setFile(event.target.files?.[0] ?? null)
              }
              required
            />
            <p className="small muted">
              {tr('Maksimal hajm: 25 MB.')}
            </p>
          </div>

          {error && (
            <p className="text-danger mt-3" role="alert">
              {error}
            </p>
          )}

          {message && (
            <p className="text-success mt-3" role="status">
              {message}
            </p>
          )}

          <div className="mt-4">
            <button
              type="submit"
              className="btn btn--primary btn--md"
              disabled={uploading}
            >
              <Upload size={16} />
              {uploading ? tr('Yuklanmoqda...') : tr('Resursni yuklash')}
            </button>
          </div>
        </form>
      </Card>

      <div className="stats mt-5">
        <div className="stat">
          <div className="stat__top">
            <span className="stat__label">
              {tr('Mavzular')}
            </span>
            <BookOpen size={18} />
          </div>
          <div className="stat__value">
            {topics.length}
          </div>
        </div>

        <div className="stat stat--success">
          <div className="stat__top">
            <span className="stat__label">
              {tr('Yuklangan resurslar')}
            </span>
            <FileText size={18} />
          </div>
          <div className="stat__value">
            {resources.length}
          </div>
        </div>
      </div>

      <Card title={tr('Yuklangan resurslar')} className="mt-5">
        <button
          type="button"
          className="btn btn--secondary btn--md"
          onClick={() => void loadResources()}
          disabled={loading}
        >
          <RefreshCw size={16} />
          {tr('Yangilash')}
        </button>

        {loading ? (
          <p className="muted mt-3">
            {tr('Resurslar yuklanmoqda...')}
          </p>
        ) : resources.length === 0 ? (
          <p className="muted mt-3">
            {tr('Hozircha resurs yuklanmagan.')}
          </p>
        ) : (
          <div className="table-wrap mt-3">
            <table className="table">
              <thead>
                <tr>
                  <th>{tr('Resurs nomi')}</th>
                  <th>{tr('Mavzu')}</th>
                  <th>{tr('Hajmi')}</th>
                  <th>{tr('Amallar')}</th>
                </tr>
              </thead>
              <tbody>
                {resources.map((resource) => {
                  const topic = topics.find(
                    (item) => item.id === resource.topic_name
                  );

                  return (
                    <tr key={resource.id}>
                      <td>
                        <strong>{fileTitle(resource.title)}</strong>
                        {resource.deletion_pending && <p className="small muted">{tr('O‘chirish yakunlanmagan')}</p>}
                        <div className="small muted">
                          {resource.file_name}
                        </div>
                      </td>
                      <td>
                        {topic?.title || resource.topic_name || '—'}
                      </td>
                      <td>
                        {formatSize(resource.file_size)}
                      </td>
                      <td>
                        <div className="row-actions">
                          <button
                            type="button"
                            className="chip-btn"
                            onClick={() =>
                              void handleDownload(resource)
                            }
                          >
                            <Download size={14} />
                            {tr('Yuklab olish')}
                          </button>

                          <button
                            type="button"
                            className="chip-btn"
                            onClick={() =>
                              void handleDelete(resource)
                            }
                          >
                            <Trash2 size={14} />
                            {tr('O‘chirish')}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Button
        to={paths.materials}
        variant="ghost"
        className="mt-4"
      >
        {tr('Materiallar sahifasi')}
      </Button>
    </>
  );
}
