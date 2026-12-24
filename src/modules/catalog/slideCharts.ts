import { elements, relationId, type PresentationPackage } from './pptxPackage';

/**
 * SLAYDLARDAGI GRAFIKLAR
 * Slaydni chizuvchi kutubxona nuqtali (talab va taklif, Lorens) grafiklarni tashlab ketadi, ustunli va
 * chiziqli grafiklarda esa nomlarni yo‘qotib, “40%” o‘rniga “4000%” yozadi. Shu uch turdagi
 * grafiklar fayldagi sonlardan shu yerda chiziladi, qolganlari (doiraviy va b.) kutubxonada qoladi.
 */
export interface SlideChart { id: string; before: string[]; svg: string }

const EMU = 9525; // 1 piksel
const FONT = 'Calibri, Carlito, sans-serif';
const OWN = ['scatterChart', 'lineChart', 'barChart'];
const PALETTE = ['#4472C4', '#ED7D31', '#A5A5A5', '#FFC000', '#5B9BD5', '#70AD47'];
const DASHES: Record<string, number[]> = {
  dash: [4, 3], sysDash: [3, 1], lgDash: [8, 3], dot: [1, 3], sysDot: [1, 1],
  dashDot: [4, 3, 1, 3], lgDashDot: [8, 3, 1, 3], sysDashDot: [3, 1, 1, 1],
};

const child = (node: Element | null | undefined, name: string) =>
  Array.from(node?.children ?? []).find(item => item.localName === name);
const children = (node: Element | null | undefined, name: string) =>
  Array.from(node?.children ?? []).filter(item => item.localName === name);
const value = (node: Element | null | undefined, name: string) => child(node, name)?.getAttribute('val') ?? undefined;
const number = (text: string | null | undefined) => (text === undefined || text === null || !text.trim() ? undefined : Number(text));
const escape = (text: string) => text.replace(/[&<>"]/g, sign => '&#' + sign.charCodeAt(0) + ';');
const round = (amount: number) => Math.round(amount * 100) / 100;
const total = (amounts: number[]) => amounts.reduce((sum, amount) => sum + amount, 0);

export async function readSlideCharts(pack: PresentationPackage, path: string): Promise<SlideChart[]> {
  const tree = elements(await pack.readXml(path), 'spTree')[0];
  const shapes = Array.from(tree?.children ?? []);
  const targets = await pack.relationships(path, 'chart');
  const charts = await Promise.all(shapes.map(async (frame, index) => {
    if (frame.localName !== 'graphicFrame') return [];
    const file = targets.get(relationId(elements(frame, 'chart')[0]));
    const xml = file ? await pack.readXml(file) : null;
    const plot = elements(xml, 'plotArea')[0];
    const groups = Array.from(plot?.children ?? []).filter(item => /Chart$/.test(item.localName));
    if (!groups.length || groups.some(item => !OWN.includes(item.localName))) return [];
    const offset = elements(frame, 'off')[0];
    const size = elements(frame, 'ext')[0];
    const box = [offset?.getAttribute('x'), offset?.getAttribute('y'), size?.getAttribute('cx'), size?.getAttribute('cy')]
      .map(item => Number(item) / EMU);
    if (!box.every(Number.isFinite) || box[2] <= 0 || box[3] <= 0) return [];
    const id = shapeId(frame);
    const drawing = drawChart(xml!, plot, groups, box[2], box[3]);
    return [{ id, before: shapes.slice(index + 1).map(shapeId).filter(Boolean),
      svg: `<g data-pagus-id="${escape(id)}" transform="translate(${round(box[0])},${round(box[1])})">${drawing}</g>` }];
  }));
  return charts.flat();
}

const shapeId = (shape: Element) => elements(shape, 'cNvPr')[0]?.getAttribute('id') ?? '';

/** Grafik o‘z qatlamiga qo‘yiladi: fayldagi keyingi shakllar uning ustida qoladi. */
export function addSlideCharts(svg: string, charts: SlideChart[]) {
  return charts.reduceRight((result, chart) => {
    // Raqamlar shablon va slaydda takrorlanishi mumkin, slayd shakllari oxirida turadi.
    const next = chart.before.map(id => result.lastIndexOf(`<g data-pagus-id="${id}"`)).find(position => position >= 0);
    const position = next ?? result.lastIndexOf('</svg>');
    return result.slice(0, position) + chart.svg + result.slice(position);
  }, svg);
}

interface Point { order: number; x: number; y: number }
type Series = ReturnType<typeof readSeries>;

function readSeries(item: Element, index: number, group: Element) {
  const kind = group.localName;
  const line = child(child(item, 'spPr'), 'ln');
  const marker = child(item, 'marker');
  const base = color(child(item, 'spPr')) ?? color(line) ?? PALETTE[index % PALETTE.length];
  const xs = readPoints(child(item, 'xVal'));
  const ys = readPoints(child(item, kind === 'scatterChart' ? 'yVal' : 'val'));
  const noMarker = value(marker, 'symbol') === 'none' || (kind === 'lineChart' && !marker);
  return {
    kind, group,
    name: elements(child(item, 'tx'), 'v')[0]?.textContent ?? '',
    points: Array.from(ys).flatMap(([order, y]): Point[] => {
      const x = kind === 'scatterChart' && xs.size ? xs.get(order) : order + 1;
      return x === undefined ? [] : [{ order, x, y }];
    }).sort((a, b) => a.order - b.order),
    color: kind === 'barChart' ? base : color(line) ?? base,
    fills: new Map(children(item, 'dPt').map(point => [Number(value(point, 'idx')), color(child(point, 'spPr'))])),
    width: Number(line?.getAttribute('w') ?? 28575) / EMU,
    dash: DASHES[value(line, 'prstDash') ?? ''],
    line: kind !== 'barChart' && value(group, 'scatterStyle') !== 'marker' && !child(line, 'noFill'),
    smooth: value(item, 'smooth') === '1',
    marker: noMarker || kind === 'barChart' ? 0 : Number(value(marker, 'size') ?? 5) * 4 / 3,
    markerColor: color(child(marker, 'spPr')) ?? base,
    labels: readLabels(child(item, 'dLbls') ?? child(group, 'dLbls'), elements(item, 'formatCode').at(-1)?.textContent),
  };
}

function drawChart(xml: Document, plot: Element, groups: Element[], width: number, height: number) {
  const series = groups.flatMap(group => children(group, 'ser').map(item => ({ item, group })))
    .map(({ item, group }, index) => readSeries(item, index, group));
  const sideways = groups.some(group => value(group, 'barDir') === 'bar');
  const bars = layoutBars(series.filter(item => item.kind === 'barChart'), groups);

  const axes = Array.from(plot.children).filter(item => ['valAx', 'catAx', 'dateAx'].includes(item.localName));
  const categorical = groups.every(group => group.localName !== 'scatterChart');
  const base = categorical ? axes.find(item => item.localName !== 'valAx')
    : axes.find(item => /^[bt]$/.test(value(item, 'axPos') ?? '')) ?? axes[0];
  const measure = axes.find(item => item !== base && item.localName === 'valAx');
  const points = series.flatMap(item => item.points);
  const names = categorical ? readNames(groups) : [];
  const baseAxis = categorical ? readNameAxis(base, names, points, value(measure, 'crossBetween') === 'midCat')
    : readValueAxis(base, points.map(point => point.x));
  const measureAxis = readValueAxis(measure, [...bars.flatMap(bar => [bar.from, bar.to]),
    ...series.filter(item => item.kind !== 'barChart').flatMap(item => item.points.map(point => point.y))]);
  const across = sideways ? measureAxis : baseAxis;
  const up = sideways ? baseAxis : measureAxis;

  const out: string[] = [];
  const text = (x: number, y: number, content: string, size: number, fill: string, anchor = 'middle', extra = '') =>
    out.push(`<text x="${round(x)}" y="${round(y)}" font-family="${FONT}" font-size="${round(size)}" fill="${fill}" text-anchor="${anchor}"${extra}>${escape(content)}</text>`);
  const rule = (x1: number, y1: number, x2: number, y2: number, stroke: string, thickness: number) =>
    out.push(`<path d="M${round(x1)} ${round(y1)}L${round(x2)} ${round(y2)}" stroke="${stroke}" stroke-width="${round(thickness)}" fill="none"/>`);

  // Joylashuv: sarlavha, izohlar va o‘q yozuvlaridan qolgan joy chizmaga beriladi.
  const heading = readTitle(child(elements(xml, 'chart')[0], 'title'), 18.67);
  const legendNode = elements(xml, 'legend')[0];
  const legend = layoutLegend(legendNode, series, width);
  const legendOnTop = value(legendNode, 'legendPos') === 't';
  // Asosiy o‘q teskari yo‘nalgan bo‘lsa, ikkinchi o‘qning yozuvlari qarama-qarshi tomonga o‘tadi.
  const acrossOnTop = up.reversed;
  const upOnRight = across.reversed;
  const upTicks = up.ticks.map(tick => ({ ...tick, lines: wrap(tick.label, up.size, width * 0.36) }));
  const upRoom = (up.title ? up.titleSize * 1.5 : 0) +
    (up.hidden ? 0 : Math.max(0, ...upTicks.flatMap(tick => tick.lines.map(line => textWidth(line, up.size)))) + 8);
  const left = 8 + (upOnRight ? 0 : upRoom);
  const right = width - Math.max(8, across.hidden || categorical && !sideways ? 0 : across.size) - (upOnRight ? upRoom : 0);
  const band = (right - left) / Math.max(1, across.ticks.length);
  const skip = across.names ? Math.max(1, Math.ceil(Math.max(...across.ticks.flatMap(tick =>
    tick.label.split(/\s+/).map(word => textWidth(word, across.size))), 0) / (band - 2))) : 1;
  const acrossTicks = across.ticks.filter((_, index) => index % skip === 0)
    .map(tick => ({ ...tick, lines: across.names ? wrap(tick.label, across.size, band * skip - 4) : [tick.label] }));
  const acrossRoom = across.hidden ? 0 : across.size * (0.4 + 1.15 * Math.max(1, ...acrossTicks.map(tick => tick.lines.length)));
  const titleRoom = across.title ? across.titleSize * 1.6 : 0;
  const headRoom = (heading.text ? heading.size * 1.7 : 0) + (legendOnTop ? legend.height : 0);
  const labelRoom = !sideways && bars.length ? 6 : 0;
  const top = headRoom + Math.max(8, up.hidden ? 0 : up.size * 0.6) + (acrossOnTop ? acrossRoom : 0) + labelRoom;
  const bottom = height - 6 - (legendOnTop ? 0 : legend.height) - titleRoom - (acrossOnTop ? 0 : acrossRoom);
  const px = (amount: number) => round(left + across.share(amount) * (right - left));
  const py = (amount: number) => round(bottom - up.share(amount) * (bottom - top));
  const inside = (axis: Axis, amount: number) => axis.share(amount) >= -1e-6 && axis.share(amount) <= 1 + 1e-6;
  const origin = (axis: Axis) => axis.names ? axis.min : Math.min(axis.max, Math.max(axis.min, 0));

  if (heading.text) text(width / 2, heading.size * 1.15, heading.text, heading.size, heading.color, 'middle', heading.bold ? ' font-weight="bold"' : '');
  if (up.grid) up.lines.forEach(amount => rule(left, py(amount), right, py(amount), up.grid!, 0.75));
  if (across.grid) across.lines.forEach(amount => rule(px(amount), top, px(amount), bottom, across.grid!, 0.75));

  bars.forEach(bar => {
    const [x1, x2, y1, y2] = sideways ? [px(clamp(bar.from, across)), px(clamp(bar.to, across)), py(bar.start), py(bar.end)]
      : [px(bar.start), px(bar.end), py(clamp(bar.from, up)), py(clamp(bar.to, up))];
    out.push(`<rect x="${Math.min(x1, x2)}" y="${Math.min(y1, y2)}" width="${round(Math.abs(x2 - x1))}" height="${round(Math.abs(y2 - y1))}" fill="${bar.series.fills.get(bar.point.order) ?? bar.series.color}"/>`);
  });

  if (!across.hidden) {
    if (across.line) rule(left, py(origin(up)), right, py(origin(up)), across.line, 1.33);
    acrossTicks.forEach(tick => tick.lines.forEach((line, index) => text(px(tick.value),
      acrossOnTop ? top - across.size * (0.5 + 1.15 * (tick.lines.length - 1 - index)) : bottom + across.size * (1.2 + 1.15 * index),
      line, across.size, across.color)));
  }
  if (!up.hidden) {
    if (up.line) rule(px(origin(across)), top, px(origin(across)), bottom, up.line, 1.33);
    upTicks.forEach(tick => tick.lines.forEach((line, index) => text(upOnRight ? right + 6 : left - 6,
      py(tick.value) + up.size * (0.33 + 1.1 * (index - (tick.lines.length - 1) / 2)), line, up.size, up.color, upOnRight ? 'start' : 'end')));
  }
  if (across.title) text((left + right) / 2, bottom + (acrossOnTop ? 0 : acrossRoom) + across.titleSize * 1.2, across.title, across.titleSize, across.titleColor);
  if (up.title) {
    const x = upOnRight ? width - 6 : 6 + up.titleSize * 0.8;
    const y = (top + bottom) / 2;
    text(x, y, up.title, up.titleSize, up.titleColor, 'middle', ` transform="rotate(-90 ${round(x)} ${round(y)})"`);
  }

  // Ichki svg o‘q chegarasidan chiqqan chiziqlarni kesadi (clipPath raqamlari to‘qnashmasligi uchun).
  const frame = [left, top, right - left, bottom - top].map(round);
  out.push(`<svg x="${frame[0]}" y="${frame[1]}" width="${frame[2]}" height="${frame[3]}" viewBox="${frame.join(' ')}">`);
  const gaps = value(elements(xml, 'chart')[0], 'dispBlanksAs') !== 'span';
  for (const item of series.filter(entry => entry.line)) {
    const dash = item.dash ? ` stroke-dasharray="${item.dash.map(part => round(part * item.width)).join(' ')}"` : '';
    const parts: number[][][] = [];
    item.points.forEach((point, index) => {
      if (!index || (gaps && point.order !== item.points[index - 1].order + 1)) parts.push([]);
      parts[parts.length - 1].push([px(point.x), py(point.y)]);
    });
    parts.filter(part => part.length > 1).forEach(part => out.push(
      `<path d="${item.smooth ? curve(part) : 'M' + part.map(point => point.join(' ')).join('L')}" fill="none" stroke="${item.color}" stroke-width="${round(item.width)}" stroke-linejoin="round"${dash}/>`));
  }
  out.push('</svg>');

  const note = (label: Label, x: number, y: number, shift: number[]) =>
    text(x + shift[0], y + shift[1] * label.size, label.text, label.size, label.color,
      shift[0] > 0 ? 'start' : shift[0] < 0 ? 'end' : 'middle', label.bold ? ' font-weight="bold"' : '');
  for (const item of series.filter(entry => entry.kind !== 'barChart')) {
    for (const point of item.points.filter(entry => inside(across, entry.x) && inside(up, entry.y))) {
      if (item.marker) out.push(`<circle cx="${px(point.x)}" cy="${py(point.y)}" r="${round(item.marker / 2)}" fill="${item.markerColor}"/>`);
      const label = item.labels(point);
      if (!label) continue;
      const gap = item.marker / 2 + 4;
      const shifts: Record<string, number[]> = { r: [gap, 0.33], l: [-gap, 0.33], t: [0, -0.7], b: [0, 1.4], ctr: [0, 0.33] };
      note(label, px(point.x), py(point.y), shifts[label.position ?? 'r'] ?? shifts.r);
    }
  }
  for (const bar of bars) {
    const label = bar.series.labels(bar.point);
    if (!label) continue;
    const position = label.position ?? (bar.stacked ? 'ctr' : 'outEnd');
    const middle = (bar.start + bar.end) / 2;
    const at = position === 'ctr' ? (bar.from + bar.to) / 2 : position === 'inBase' ? bar.from : bar.to;
    // Yozuv ustun uchidan tashqarida (outEnd) yoki ichkarida turadi.
    const outward = (bar.to < bar.from ? -1 : 1) * (position === 'outEnd' || position === 'inBase' ? 1 : -1) *
      ((sideways ? across : up).reversed ? -1 : 1);
    if (sideways) note(label, px(clamp(at, across)), py(middle), [position === 'ctr' ? 0 : 5 * outward, 0.33]);
    else note(label, px(middle), py(clamp(at, up)), [0, position === 'ctr' ? 0.33 : outward > 0 ? -0.4 : 1.1]);
  }

  const legendTop = legendOnTop ? heading.text ? heading.size * 1.7 : 0 : height - legend.height;
  legend.items.forEach(({ x, y, index }) => {
    const item = series[index];
    const centre = legendTop + y - legend.size * 0.33;
    if (item.kind === 'barChart') out.push(`<rect x="${round(x + KEY - 11)}" y="${round(centre - 5)}" width="10" height="10" fill="${item.color}"/>`);
    if (item.line) rule(x, centre, x + KEY, centre, item.color, Math.min(3, item.width));
    if (item.marker) out.push(`<circle cx="${round(x + KEY / 2)}" cy="${round(centre)}" r="${round(Math.min(item.marker, legend.size * 0.7) / 2)}" fill="${item.markerColor}"/>`);
    text(x + KEY + 5, legendTop + y, item.name, legend.size, legend.color, 'start');
  });
  return out.join('');
}

const clamp = (amount: number, { min, max }: Axis) => Math.min(max, Math.max(min, amount));

/** Har bir ustunning asosiy o‘qdagi o‘rni (start–end) va qiymati (from–to). */
function layoutBars(series: Series[], groups: Element[]) {
  const group = groups.find(item => item.localName === 'barChart');
  const grouping = value(group, 'grouping') ?? 'clustered';
  const stacked = /stacked/i.test(grouping);
  const columns = stacked ? 1 : series.length;
  const overlap = stacked ? 0 : Number(value(group, 'overlap') ?? 0) / 100;
  const thick = 1 / (columns - (columns - 1) * overlap + Number(value(group, 'gapWidth') ?? 150) / 100);
  const span = thick * (columns - (columns - 1) * overlap);
  const sums = new Map<string, number>();
  return series.flatMap((item, index) => item.points.map(point => {
    const whole = grouping !== 'percentStacked' ? 1
      : total(series.map(entry => Math.abs(entry.points.find(other => other.order === point.order)?.y ?? 0))) || 1;
    const key = point.order + (point.y < 0 ? '-' : '+');
    const from = stacked ? sums.get(key) ?? 0 : 0;
    const to = from + point.y / whole;
    sums.set(key, to);
    const start = point.x - span / 2 + (stacked ? 0 : index * thick * (1 - overlap));
    return { series: item, point, from, to, start, end: start + thick, stacked };
  }));
}

function readPoints(node: Element | undefined) {
  return new Map(elements(node, 'pt').flatMap(point => {
    const amount = number(elements(point, 'v')[0]?.textContent);
    return amount === undefined || !Number.isFinite(amount) ? [] : [[Number(point.getAttribute('idx')), amount] as const];
  }));
}

function color(node: Element | null | undefined) {
  const hex = elements(child(node, 'solidFill'), 'srgbClr')[0]?.getAttribute('val');
  return hex && /^[\da-f]{6}$/i.test(hex) ? '#' + hex : undefined;
}

/** Yozuv o‘lchami (piksel), rangi va qalinligi. */
function textStyle(node: Element | undefined, size = 13.33) {
  const style = elements(node, 'rPr')[0] ?? elements(node, 'defRPr')[0];
  return { size: Number(style?.getAttribute('sz') || size * 75) / 75, color: color(style) ?? '#595959', bold: style?.getAttribute('b') === '1' };
}

function readTitle(node: Element | undefined, size?: number) {
  return { text: elements(node, 't').map(part => part.textContent).join('').trim(), ...textStyle(node, size) };
}

interface Label { text: string; position?: string; size: number; color: string; bold: boolean }

function readLabels(node: Element | undefined, source?: string | null) {
  const custom = new Map(children(node, 'dLbl').map(item => [Number(value(item, 'idx')), item]));
  return ({ order, y }: Point): Label | undefined => {
    const own = custom.get(order);
    if (own && value(own, 'delete') === '1') return undefined;
    const place = own ?? node;
    const text = elements(child(own, 'tx'), 't').map(part => part.textContent).join('') ||
      (value(place, 'showVal') === '1' ? format(y, formatOf(child(own, 'numFmt') ?? child(node, 'numFmt'), source)) : '');
    if (!text.trim()) return undefined;
    return { text, position: value(place, 'dLblPos'), ...textStyle(child(own, 'tx') ?? child(own, 'txPr') ?? child(node, 'txPr')) };
  };
}

interface Axis {
  min: number; max: number; reversed: boolean; hidden: boolean;
  /** Qiymatning o‘qdagi o‘rni: 0 — boshi (chap yoki past), 1 — oxiri. */
  share: (amount: number) => number;
  /** Toifali o‘q (nomlar), qiymatli o‘q emas. */
  names: boolean;
  ticks: { value: number; label: string }[]; lines: number[];
  size: number; color: string; title: string; titleSize: number; titleColor: string; line?: string; grid?: string;
}

function readAxis(node: Element | undefined, min: number, max: number) {
  const reversed = value(child(node, 'scaling'), 'orientation') === 'maxMin';
  const title = readTitle(child(node, 'title'));
  const line = child(child(node, 'spPr'), 'ln');
  const grid = child(node, 'majorGridlines');
  const { size, color: fill } = textStyle(child(node, 'txPr'));
  const labels = value(node, 'tickLblPos') !== 'none';
  return {
    min, max, reversed, labels, hidden: !node || value(node, 'delete') === '1', size, color: fill,
    share: (amount: number) => (reversed ? max - amount : amount - min) / (max - min),
    title: value(node, 'delete') === '1' ? '' : title.text, titleSize: title.size, titleColor: title.color,
    line: child(line, 'noFill') ? undefined : color(line) ?? '#888888',
    grid: grid ? color(child(child(grid, 'spPr'), 'ln')) ?? '#D9D9D9' : undefined,
  };
}

function readValueAxis(node: Element | undefined, values: number[]): Axis {
  const scaling = child(node, 'scaling');
  const low = Math.min(0, ...values);
  const high = Math.max(...values, low + Number.EPSILON);
  const fixed = [number(value(scaling, 'min')), number(value(scaling, 'max'))];
  const step = number(value(node, 'majorUnit')) || niceStep((fixed[1] ?? high) - (fixed[0] ?? low));
  const min = fixed[0] ?? Math.floor(low / step) * step;
  const max = fixed[1] ?? Math.ceil(high / step) * step;
  const axis = readAxis(node, min, max > min ? max : min + 1);
  const count = Math.min(200, Math.floor((axis.max - min) / step + 1e-6));
  const lines = Array.from({ length: count + 1 }, (_, index) => min + index * step);
  const code = formatOf(child(node, 'numFmt'));
  return { ...axis, names: false, lines, ticks: axis.labels ? lines.map(amount => ({ value: amount, label: format(amount, code) })) : [] };
}

/** Toifa nomlari 1, 2, 3… o‘rinlarda turadi; ustunlar uchun har biriga bir birlik kenglik ajratiladi. */
function readNameAxis(node: Element | undefined, names: string[], points: Point[], tight: boolean): Axis {
  const count = Math.max(1, names.length, ...points.map(point => point.order + 1));
  const axis = tight && count > 1 ? readAxis(node, 1, count) : readAxis(node, 0.5, count + 0.5);
  const every = Number(value(node, 'tickLblSkip') ?? 1) || 1;
  return { ...axis, names: true, lines: Array.from({ length: count + 1 }, (_, index) => index + 0.5),
    ticks: axis.labels ? Array.from({ length: count }, (_, index) => ({ value: index + 1, label: index % every ? '' : names[index] ?? String(index + 1) })) : [] };
}

function readNames(groups: Element[]) {
  const source = groups.flatMap(group => children(group, 'ser')).map(item => child(item, 'cat')).find(Boolean);
  const names: string[] = [];
  const code = elements(source, 'formatCode')[0]?.textContent;
  const numeric = elements(source, 'numCache').length > 0;
  const level = elements(source, 'lvl')[0] ?? source;
  for (const point of elements(level, 'pt')) {
    const name = elements(point, 'v')[0]?.textContent ?? '';
    const amount = numeric ? number(name) : undefined;
    names[Number(point.getAttribute('idx'))] = amount === undefined ? name : format(amount, code);
  }
  return Array.from(names, name => name ?? '');
}

function niceStep(range: number) {
  const power = 10 ** Math.floor(Math.log10(range / 5));
  return power * ([1, 2, 5].find(factor => factor * power >= range / 5) ?? 10);
}

const formatOf = (node: Element | undefined, source?: string | null) =>
  (node && !(source && node.getAttribute('sourceLinked') === '1') ? node.getAttribute('formatCode') : source) ?? 'General';

/** Excel son formati: “0.0”, “# ##0”, “0%”, “0"%"”, “0;;;” (nol yashirin) kabi ko‘p uchraydigan ko‘rinishlar. */
function format(amount: number, code: string | null = 'General') {
  const parts = (code ?? 'General').split(';');
  const chosen = parts[amount < 0 ? 1 : amount === 0 ? 2 : 0] ?? parts[0];
  if (parts.length > 1 && !chosen) return '';
  if (/^general$/i.test(chosen) || !/[0#]/.test(chosen)) return String(Number(amount.toPrecision(12)));
  // Qo‘shtirnoq ichidagi va \ belgisidan keyingi yozuv son qismi emas, o‘zgarishsiz qoladi.
  const literals: string[] = [];
  const mask = chosen.replace(/"([^"]*)"|\\(.)/g, (_, quoted?: string, single?: string) =>
    '\u0001' + String.fromCharCode(0xe000 + literals.push(quoted ?? single ?? '') - 1)).replace(/\[[^\]]*\]|[_*]./g, '');
  const digits = mask.match(/[#0][#0,.\s]*/)?.[0].trimEnd() ?? '0';
  const decimals = digits.split('.')[1]?.replace(/[^0#]/g, '').length ?? 0;
  const scaled = Math.abs(amount) * (mask.includes('%') ? 100 : 1);
  let [whole, fraction] = scaled.toFixed(decimals).split('.');
  if (/[,\s]/.test(digits.split('.')[0])) whole = whole.replace(/\B(?=(\d{3})+$)/g, '\u00a0');
  const sign = amount < 0 && (parts.length < 2 || chosen === parts[0]) ? '-' : '';
  return sign + mask.replace(digits, () => whole + (fraction ? '.' + fraction : ''))
    .replace(/\u0001(.)/g, (_, mark: string) => literals[mark.charCodeAt(0) - 0xe000]);
}

let context: CanvasRenderingContext2D | null | undefined;
function textWidth(text: string, size: number) {
  context ??= document.createElement('canvas').getContext('2d');
  if (!context) return text.length * size * 0.55;
  context.font = `${size}px ${FONT}`;
  return context.measureText(text).width;
}

function wrap(text: string, size: number, room: number) {
  return text.split(/\s+/).reduce<string[]>((lines, word) => {
    const last = lines[lines.length - 1];
    if (last !== undefined && textWidth(last + ' ' + word, size) <= room) lines[lines.length - 1] = last + ' ' + word;
    else lines.push(word);
    return lines;
  }, []);
}

const KEY = 24;
/** Izohlar grafik ostida, sig‘maganlari keyingi qatorda markazlashtirib joylanadi. */
function layoutLegend(node: Element | undefined, series: { name: string }[], width: number) {
  const { size, color: fill } = textStyle(child(node, 'txPr'));
  const items: { x: number; y: number; index: number }[] = [];
  if (!node) return { items, size, color: fill, height: 0 };
  const hidden = new Set(children(node, 'legendEntry').filter(item => value(item, 'delete') === '1')
    .map(item => Number(value(item, 'idx'))));
  const rows: { index: number; wide: number }[][] = [[]];
  series.forEach((item, index) => {
    if (!item.name || hidden.has(index)) return;
    const wide = KEY + 5 + textWidth(item.name, size) + 14;
    const row = rows[rows.length - 1];
    if (row.length && row.reduce((sum, entry) => sum + entry.wide, wide) > width) rows.push([{ index, wide }]);
    else row.push({ index, wide });
  });
  rows.forEach((row, line) => {
    let x = (width - row.reduce((sum, entry) => sum + entry.wide, -14)) / 2;
    for (const { index, wide } of row) {
      items.push({ x, y: 8 + size * (1 + line * 1.35), index });
      x += wide;
    }
  });
  return { items, size, color: fill, height: items.length ? 12 + rows.length * size * 1.35 : 0 };
}

/** Silliq chiziq (Catmull–Rom), PowerPoint’dagi “smoothed line” kabi. */
function curve(points: number[][]) {
  return points.slice(1).reduce((path, end, index) => {
    const start = points[index];
    const before = points[index - 1] ?? start;
    const after = points[index + 2] ?? end;
    const handles = [start[0] + (end[0] - before[0]) / 6, start[1] + (end[1] - before[1]) / 6,
      end[0] - (after[0] - start[0]) / 6, end[1] - (after[1] - start[1]) / 6].map(round);
    return path + 'C' + [...handles, ...end].join(' ');
  }, 'M' + points[0].join(' '));
}
