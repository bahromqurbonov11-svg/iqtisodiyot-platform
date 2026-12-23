import { supabase, supabaseKey, supabaseUrl } from '@/services/supabase';

const FIRST_BYTE = 5_000;
const STALL = 5_000;
/** Ketma-ket shuncha urinishda hech narsa kelmasa, foydalanuvchiga xabar beriladi (taxminan 40 soniya). */
const ATTEMPTS = 4;

/**
 * XOTIRADAGI FAYLNI ISHONCHLI YUKLASH
 * Telefon tarmog‘ida ulanish ba’zan uzilmasdan “qotib” qoladi va brauzer uni daqiqalab
 * kutadi. Shu sababli bir necha soniya ma’lumot kelmasa, ulanish yopiladi va yuklash
 * to‘xtagan joyidan yangi ulanishda davom etadi: kelib bo‘lgan qism qayta yuklanmaydi.
 *
 * range berilsa faylning faqat shu qismi olinadi; manfiy son — oxiridan shuncha bayt.
 */
export async function downloadBytes(bucket: string, path: string, range?: number | [number, number]): Promise<Uint8Array> {
  const url = `${supabaseUrl}/storage/v1/object/${bucket}/${path.split('/').map(encodeURIComponent).join('/')}`;
  const { data: { session } } = await supabase.auth.getSession();
  const headers = { apikey: supabaseKey, Authorization: 'Bearer ' + (session?.access_token ?? supabaseKey) };
  const start = Array.isArray(range) ? range[0] : 0;
  const end = Array.isArray(range) ? range[1] : '';
  let chunks: Uint8Array[] = [];
  let received = 0;

  for (let attempt = 0; attempt < ATTEMPTS; attempt += 1) {
    const before = received;
    // Oxiridan olishda fayl hajmi hali noma’lum, shuning uchun bu kichik qism boshidan so‘raladi.
    if (typeof range === 'number') { chunks = []; received = 0; }
    const from = start + received;
    const wanted = typeof range === 'number' ? `bytes=${range}` : from || end !== '' ? `bytes=${from}-${end}` : undefined;
    const control = new AbortController();
    let timer = window.setTimeout(() => control.abort(), FIRST_BYTE + attempt * 3_000);
    try {
      const response = await fetch(url, { headers: wanted ? { ...headers, Range: wanted } : headers, signal: control.signal });
      if (response.status >= 400 && response.status < 500 && response.status !== 408 && response.status !== 429) {
        throw new FileUnavailable();
      }
      if (!response.ok || !response.body) throw new Error('Download failed');
      if (wanted && response.status !== 206) {
        // Server qismlab berishni qo‘llamadi: to‘liq fayldan kerakli bo‘lagi kesib olinadi.
        window.clearTimeout(timer);
        timer = window.setTimeout(() => control.abort(), 60_000);
        const whole = new Uint8Array(await response.arrayBuffer());
        return typeof range === 'number' ? whole.slice(range) : whole.slice(start, end === '' ? undefined : Number(end) + 1);
      }
      const reader = response.body.getReader();
      for (;;) {
        const { done, value } = await reader.read();
        window.clearTimeout(timer);
        if (done) return join(chunks, received);
        chunks.push(value);
        received += value.length;
        timer = window.setTimeout(() => control.abort(), STALL);
      }
    } catch (error) {
      if (error instanceof FileUnavailable) throw error;
      // Oxirgi bayt kelgan, lekin ulanish yopilmay qolgan bo‘lishi mumkin.
      if (end !== '' && received === Number(end) - start + 1) return join(chunks, received);
      if (typeof range !== 'number' && received > before) attempt = -1;
      await new Promise(resolve => window.setTimeout(resolve, 300 * (attempt + 2)));
    } finally {
      window.clearTimeout(timer);
    }
  }
  throw new Error('Download failed');
}

class FileUnavailable extends Error {}

function join(chunks: Uint8Array[], size: number) {
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.length;
  }
  return bytes;
}
