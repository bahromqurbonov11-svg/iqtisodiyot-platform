import { supabase } from '@/services/supabase';
import { getLocale } from '@/i18n';
import { translatePresentation } from '@/i18n/pptx';

/** O‘quv faylini yuklab beradi. Taqdimot (.pptx) tanlangan tildagi nusxada tushadi. */
export async function downloadResource(file: { file_path: string; file_name: string }) {
  const { data, error } = await supabase.storage
    .from('learning-resources')
    .createSignedUrl(file.file_path, 60, { download: file.file_name });
  if (error || !data?.signedUrl) throw new Error('Download unavailable');

  const link = document.createElement('a');
  link.href = data.signedUrl;
  const locale = getLocale();
  if (locale !== 'uz' && /\.pptx$/i.test(file.file_name)) {
    const original = await fetch(data.signedUrl);
    if (!original.ok) throw new Error('Download unavailable');
    const translated = await translatePresentation(await original.arrayBuffer());
    const url = URL.createObjectURL(new Blob([translated], { type: original.headers.get('content-type') ?? '' }));
    window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
    link.href = url;
    link.download = file.file_name.replace(/(\.pptx)$/i, '_' + locale.toUpperCase() + '$1');
  }
  document.body.appendChild(link);
  link.click();
  link.remove();
}
