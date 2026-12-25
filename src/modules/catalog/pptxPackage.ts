/** .pptx faylining ichki tuzilishi: XML qismlar va ular orasidagi bog‘lanishlar. */
export type PresentationPackage = Awaited<ReturnType<typeof openPackage>>;

export const elements = (parent: Document | Element | null | undefined, name: string) =>
  parent ? Array.from(parent.getElementsByTagNameNS('*', name)) : [];

export const relationId = (node: Element | undefined) => Array.from(node?.attributes ?? [])
  .find(attribute => attribute.localName === 'id' && attribute.namespaceURI?.endsWith('/relationships'))?.value ?? '';

export async function openPackage(bytes: ArrayBuffer) {
  const { default: JSZip } = await import('jszip');
  const zip = await JSZip.loadAsync(bytes);
  const parser = new DOMParser();
  const readXml = async (path: string) => {
    const entry = zip.file(path);
    return entry ? parser.parseFromString(await entry.async('string'), 'application/xml') : null;
  };
  /** Qismning ichki bog‘lanishlari: identifikator → fayl yo‘li. */
  const relationships = async (path: string, type: 'slide' | 'chart') => {
    const file = new URL(path, 'https://pptx.invalid/');
    const parts = file.pathname.slice(1).split('/');
    const name = parts.pop();
    const xml = await readXml([...parts, '_rels', name + '.rels'].join('/'));
    return new Map(elements(xml, 'Relationship')
      .filter(item => item.getAttribute('Type')?.endsWith('/' + type) && item.getAttribute('TargetMode') !== 'External')
      .map(item => {
        const target = new URL(item.getAttribute('Target') || '', file);
        return [item.getAttribute('Id') ?? '', target.origin === file.origin ? target.pathname.slice(1) : ''];
      }));
  };
  const main = await readXml('ppt/presentation.xml');
  const references = await relationships('ppt/presentation.xml', 'slide');
  const slides = elements(elements(main, 'sldIdLst')[0], 'sldId').map(id => references.get(relationId(id)) ?? '');
  const size = elements(main, 'sldSz')[0];
  /**
   * Kutubxona matn bo‘lagining chetidagi bo‘shliqlarni kesib tashlaydi (“1  ” + “Talab” → “1Talab”).
   * Ko‘rinmas belgi qo‘yilgan nusxada bo‘shliqlar asl fayldagidek qoladi.
   */
  const keepSpaces = async () => {
    await Promise.all(Object.keys(zip.files).filter(name => /^ppt\/slides\/slide\d+\.xml$/.test(name)).map(async name => {
      const xml = await zip.file(name)!.async('string');
      zip.file(name, xml.replace(/(<a:t(?: [^>]*)?>)([^<]*)(?=<\/a:t>)/g, (_, tag: string, text: string) =>
        tag + (/^\s|\s$/.test(text) ? '\u200b' + text + '\u200b' : text).replace(/ {2}/g, '\u00a0 ')));
    }));
    return zip.generateAsync({ type: 'arraybuffer', compression: 'STORE' });
  };
  return { readXml, relationships, keepSpaces, slides, width: Number(size?.getAttribute('cx')), height: Number(size?.getAttribute('cy')) };
}
