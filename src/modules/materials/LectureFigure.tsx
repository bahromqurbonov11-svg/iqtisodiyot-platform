import { useEffect, useState } from 'react';
import { hasTranslation, tr, useI18n } from '@/i18n';

/**
 * Chizma ustiga tushadigan tarjima: o‘zbekcha yozuv yopiladi, o‘rniga tarjimasi yoziladi.
 * Bu yerda faqat o‘rin va o‘lchamlar turadi; so‘zlarning o‘zi ma’ruza tarjimasi kabi
 * bazadan rasm nomi bo‘yicha, shu tartibda keladi.
 */
interface FigureLayout {
  size: [width: number, height: number];
  /** x, y, kenglik, balandlik, fon rangi */
  cover: [number, number, number, number, string][];
  /** Yozuv bilan birga yopilib qolgan chiziqlar: nuqtalar, qalinlik, rang, uzuq chiziq */
  lines: [points: string, width: number, color: string, dash: string][];
  /** x, y, o‘lcham, kenglik, tekislash, burilish, uslub, rang */
  text: [number, number, number, number, 'start' | 'middle' | 'end', number, '' | 'b' | 'i', string][];
}
type Layouts = Record<string, Record<'ru' | 'en', FigureLayout> | undefined>;

/** Chizmadagi so‘zlar bazada shu kalit bilan turadi: “chizma 6-446595”. */
export const figureKey = (name: string) => 'chizma ' + name.slice(0, name.indexOf('-') + 7);

function readWords(name: string): string[] {
  const key = figureKey(name);
  if (!hasTranslation(key)) return [];
  try {
    return JSON.parse(tr(key)) as string[];
  } catch {
    return [];
  }
}

export function LectureFigure({ name, src, failed }: { name: string; src?: string; failed: boolean }) {
  const { locale } = useI18n();
  const [layouts, setLayouts] = useState<Layouts>();
  useEffect(() => {
    if (locale === 'uz') return;
    let active = true;
    void import('./figureLayout.json').then(file => { if (active) setLayouts(file.default as unknown as Layouts); })
      .catch(() => { /* Asl chizma ko‘rinib turadi. */ });
    return () => { active = false; };
  }, [locale]);

  if (!src) return failed ? null : <p className="small muted" role="status">{tr('Chizma yuklanmoqda…')}</p>;
  const layout = locale === 'uz' ? undefined : layouts?.[figureKey(name)]?.[locale];
  const words = layout ? readWords(name) : [];
  if (!layout || words.length !== layout.text.length) return <img src={src} alt={tr('Ma’ruzadagi chizma')} />;
  const [width, height] = layout.size;
  return <svg className="lecture-figure" viewBox={`0 0 ${width} ${height}`} role="img" aria-label={tr('Ma’ruzadagi chizma')}
    style={{ maxWidth: width }}>
    <image href={src} width={width} height={height} />
    {layout.cover.map(([x, y, w, h, fill], i) => <rect key={i} x={x} y={y} width={w} height={h} fill={fill} />)}
    {layout.lines.map(([points, thickness, color, dash], i) =>
      <polyline key={i} points={points} fill="none" stroke={color} strokeWidth={thickness} strokeDasharray={dash || undefined} />)}
    {layout.text.map(([x, y, size, length, anchor, turn, style, fill], i) =>
      <text key={i} x={x} y={y} fontSize={size} textLength={length} lengthAdjust="spacingAndGlyphs" textAnchor={anchor} fill={fill}
        fontWeight={style === 'b' ? 700 : 400} fontStyle={style === 'i' ? 'italic' : undefined}
        transform={turn ? `rotate(${turn} ${x} ${y})` : undefined}>{words[i]}</text>)}
  </svg>;
}
