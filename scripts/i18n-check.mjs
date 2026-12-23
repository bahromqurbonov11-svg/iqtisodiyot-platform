/**
 * Tarjimalar to‘liqligini tekshiradi: npm run i18n:check
 * Koddagi tr('...') va localized(...) matnlarini yig‘ib, ru/en lug‘atlarida yo‘qlarini ko‘rsatadi.
 * --json bilan ishga tushirilsa, yetishmayotgan matnlarni JSON ko‘rinishida chiqaradi.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import ts from 'typescript';

const words = /\p{L}{2}/u;
const notText = /^(?!\d+-)(#|var\(|https?:|\/|\.{0,2}\/|[a-z0-9]+([-_:.][a-z0-9]+)*$)/;
const ignoredKeys = new Set(['id', 'to', 'color', 'icon', 'kind', 'tone', 'key', 'code', 'type', 'document', 'origin', 'group', 'tier']);
const keys = { ui: new Set(), data: new Set(), cases: new Set(), glossary: new Set() };

function walk(dir) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) { if (!/generated$|i18n$/.test(path)) walk(path); }
    else if (/\.tsx?$/.test(name)) scan(path);
  }
}

function literals(node, add) {
  if (ts.isStringLiteralLike(node)) add(node.text);
  else if (ts.isConditionalExpression(node)) { literals(node.whenTrue, add); literals(node.whenFalse, add); }
}

function scan(path) {
  const file = ts.createSourceFile(path, readFileSync(path, 'utf8'), ts.ScriptTarget.Latest, true,
    path.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const data = node => {
    if (ts.isPropertyAssignment(node)) { if (!ignoredKeys.has(node.name.getText())) data(node.initializer); return; }
    if (ts.isTypeNode(node)) return;
    if (ts.isStringLiteralLike(node)) { if (words.test(node.text) && !notText.test(node.text)) keys.data.add(node.text); return; }
    ts.forEachChild(node, data);
  };
  const visit = node => {
    if (ts.isCallExpression(node) && node.expression.getText() === 'tr' && node.arguments[0]) {
      literals(node.arguments[0], text => { if (words.test(text)) keys.ui.add(text); });
    }
    if (ts.isCallExpression(node) && node.expression.getText() === 'localized') { node.arguments.forEach(data); }
    ts.forEachChild(node, visit);
  };
  visit(file);
}

walk('src');

/** Keys matnidan CasesPage ko‘rsatadigan bo‘laklar. */
for (const item of JSON.parse(readFileSync('src/data/cases.json', 'utf8'))) {
  keys.cases.add(item.title);
  let mode = 'story';
  for (const raw of item.body) {
    const mark = raw.match(/^(Vaziyat tavsifi|Vaziyat|Muammolar|Muammo|Topshiriqlar|Topshiriq)\s*[.:]\s*(.*)$/is);
    if (mark) mode = /^(muammo|topshiriq)/i.test(mark[1]) ? 'list' : 'story';
    let text = (mark ? mark[2] : raw).trim();
    if (mode === 'list') text = text.replace(/^\d+\s*[.)-]\s*/, '');
    if (words.test(text)) keys.cases.add(text);
  }
}
for (const { term, definitions } of JSON.parse(readFileSync('iqtisodiyot-glossariy.json', 'utf8'))) {
  [term, ...definitions].forEach(text => keys.glossary.add(text));
}

const read = (locale, name) => {
  try { return JSON.parse(readFileSync(`src/i18n/locales/${locale}/${name}.json`, 'utf8')); } catch { return {}; }
};
const missing = {};
let count = 0;
for (const locale of ['ru', 'en']) {
  const known = Object.assign({}, ...Object.keys(keys).map(name => read(locale, name)));
  for (const [name, set] of Object.entries(keys)) {
    const list = [...set].filter(text => !known[text]);
    const broken = [...set].filter(text => known[text] && (text.match(/\{\d\}/g) ?? []).sort().join() !== (known[text].match(/\{\d\}/g) ?? []).sort().join());
    count += list.length + broken.length;
    (missing[name] ??= {})[locale] = [...list, ...broken];
  }
}
if (process.argv.includes('--json')) console.log(JSON.stringify(missing));
else {
  for (const [name, by] of Object.entries(missing)) console.log(`${name}: ${keys[name].size} matn · ru yetishmaydi ${by.ru.length} · en yetishmaydi ${by.en.length}`);
  if (count) process.exitCode = 1;
}
