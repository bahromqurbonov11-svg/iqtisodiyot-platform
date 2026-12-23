import { downloadBytes } from '@/services/download';

/** Matn (lecture.json) arxiv oxirida turadi, shuning uchun birinchi so‘rovdayoq keladi. */
const TAIL = 24_576;
const DIRECTORY_ENTRY = 0x02014b50;
const DIRECTORY_END = 0x06054b50;

interface Entry { offset: number; next: number; record: Uint8Array }

/**
 * Mavzu arxividan faqat kerakli faylni oladi. Sekin tarmoqda ma’ruza matni butun arxiv
 * (rasmlar bilan 150–320 KB) yuklanishini kutmaydi: avval matn, keyin rasmlar ochiladi.
 */
export async function openTopicContent(number: number) {
  const path = number + '.zip';
  const tail = await downloadBytes('topic-content', path, -TAIL);
  const view = new DataView(tail.buffer, tail.byteOffset, tail.byteLength);
  let end = tail.length - 22;
  while (end >= 0 && view.getUint32(end, true) !== DIRECTORY_END) end -= 1;
  if (end < 0) throw new Error('Topic content unavailable');
  const directory = view.getUint32(end + 16, true);
  const directorySize = view.getUint32(end + 12, true);
  // Fayl boshidan hisoblangan o‘rinni yuklangan oxirgi qismdagi o‘ringa o‘tkazadi.
  const base = directory + directorySize - end;
  const names: { name: string; offset: number; record: Uint8Array }[] = [];
  for (let at = directory - base; at < end && view.getUint32(at, true) === DIRECTORY_ENTRY;) {
    const nameLength = view.getUint16(at + 28, true);
    const size = 46 + nameLength + view.getUint16(at + 30, true) + view.getUint16(at + 32, true);
    names.push({
      name: new TextDecoder().decode(tail.subarray(at + 46, at + 46 + nameLength)),
      offset: view.getUint32(at + 42, true),
      record: tail.slice(at, at + size),
    });
    at += size;
  }
  const offsets = [...names.map(item => item.offset), directory].sort((a, b) => a - b);
  const entries = new Map<string, Entry>(names.map(item =>
    [item.name, { ...item, next: offsets.find(offset => offset > item.offset) ?? directory }]));

  return async function read(name: string): Promise<Blob> {
    const entry = entries.get(name);
    if (!entry) throw new Error('Topic content unavailable');
    const local = entry.offset >= base
      ? tail.subarray(entry.offset - base, entry.next - base)
      : await downloadBytes('topic-content', path, [entry.offset, entry.next - 1]);
    const { default: JSZip } = await import('jszip');
    const zip = await JSZip.loadAsync(singleFileArchive(local, entry.record));
    return zip.file(name)!.async('blob');
  };
}

/** Bitta faylning siqilgan qismidan mustaqil kichik arxiv yasaydi. */
function singleFileArchive(local: Uint8Array, record: Uint8Array) {
  const archive = new Uint8Array(local.length + record.length + 22);
  const view = new DataView(archive.buffer);
  archive.set(local);
  archive.set(record, local.length);
  view.setUint32(local.length + 42, 0, true);
  const end = local.length + record.length;
  view.setUint32(end, DIRECTORY_END, true);
  view.setUint16(end + 8, 1, true);
  view.setUint16(end + 10, 1, true);
  view.setUint32(end + 12, record.length, true);
  view.setUint32(end + 16, local.length, true);
  return archive;
}
