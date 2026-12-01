// Сборка одностраничника «ПРОТОКОЛ · СТОЛ 07».
// Запуск: node build.js
//
// Гейты падают, а не предупреждают:
//   1. нет файла из SRC_FILES / CSS_FILES / FONTS
//   2. в HTML остались сетевые URL в src/href ресурсов
//   3. литеральный hex вне tokens.css
//   4. index.html превысил бюджет
//
// Результат: index.html — один файл, работает с file://, ноль сетевых запросов.

const fs = require('fs');
const path = require('path');

const ROOT = __dirname;
const read = p => fs.readFileSync(path.join(ROOT, p), 'utf8');
const exists = p => fs.existsSync(path.join(ROOT, p));
const fail = msg => { console.error('\n✖ ' + msg + '\n'); process.exit(1); };

// ── порядок важен: данные и токены раньше потребителей ──────────────────────
const CSS_FILES = ['src/tokens.css', 'src/layout.css'];

const SRC_FILES = [
  'src/content.js',
  'src/timeline.js',
  'src/feed.js',
  'src/log.js',
  'src/rtp.js',
  'src/rtpview.js',
  'src/protocol.js',
  'src/main.js',
];

// ── шрифты: два подмножества на семейство, каждое со своим unicode-range ────
// Разделение обязательно: в cyrillic-подмножестве нет тире, кавычек-ёлочек,
// «×» и «№» — они лежат в latin. Без двух @font-face эти символы выпадут.
const FONTS = [
  { file: 'oswald-cyr.woff2', family: 'Protocol Display', weight: '200 700', style: 'normal',
    range: 'U+D,U+20,U+41,U+A0,U+C1,U+102,U+301,U+400-45F,U+490-491,U+4B0-4B1,U+2116' },
  { file: 'oswald-lat.woff2', family: 'Protocol Display', weight: '200 700', style: 'normal',
    range: 'U+D,U+20-7E,U+A0-AC,U+AE-FF,U+102,U+131,U+152-153,U+2BB-2BC,U+2C6,U+2DA,U+2DC,U+300-301,U+303-304,U+308-309,U+323,U+2013-2014,U+2018-201A,U+201C-201E,U+2022,U+2026,U+2032-2033,U+2039-203A,U+2044,U+20AC,U+2122,U+2212,U+2215' },

  { file: 'sans-400-cyr.woff2', family: 'Protocol Sans', weight: '400', style: 'normal',
    range: 'U+20,U+61-62,U+A0,U+301,U+400-45F,U+490-491,U+4B0-4B1,U+2116' },
  { file: 'sans-400-lat.woff2', family: 'Protocol Sans', weight: '400', style: 'normal',
    range: 'U+20-7E,U+A0-FF,U+131,U+152-153,U+2BB-2BC,U+2C6,U+2DA,U+2DC,U+300-301,U+303-304,U+308-309,U+323,U+2002,U+2009,U+200B,U+2013-2014,U+2018-201A,U+201C-201E,U+2022,U+2026,U+2032-2033,U+2039-203A,U+2044,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD' },

  { file: 'sans-600-cyr.woff2', family: 'Protocol Sans', weight: '600', style: 'normal',
    range: 'U+20,U+61-62,U+A0,U+301,U+400-45F,U+490-491,U+4B0-4B1,U+2116' },
  { file: 'sans-600-lat.woff2', family: 'Protocol Sans', weight: '600', style: 'normal',
    range: 'U+20-7E,U+A0-FF,U+131,U+152-153,U+2BB-2BC,U+2C6,U+2DA,U+2DC,U+300-301,U+303-304,U+308-309,U+323,U+2002,U+2009,U+200B,U+2013-2014,U+2018-201A,U+201C-201E,U+2022,U+2026,U+2032-2033,U+2039-203A,U+2044,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD' },

  { file: 'mono-cyr.woff2', family: 'Protocol Mono', weight: '400', style: 'normal',
    range: 'U+20,U+A0,U+301,U+401-40C,U+40E-44F,U+451-45C,U+45E-45F,U+490-491,U+4B0-4B1,U+2116' },
  { file: 'mono-lat.woff2', family: 'Protocol Mono', weight: '400', style: 'normal',
    range: 'U+20-7E,U+A0-FF,U+131,U+152-153,U+2BC,U+2C6,U+2DA,U+2DC,U+301,U+2013-2014,U+2018-201A,U+201C-201E,U+2022,U+2026,U+2039-203A,U+2044,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215' },
];

const BUDGET_KB = 1600;

// ── 1. проверка наличия всех исходников ────────────────────────────────────
const missing = [...CSS_FILES, ...SRC_FILES].filter(f => !exists(f));
if (missing.length) fail('нет файлов:\n  ' + missing.join('\n  '));
if (!exists('index.template.html')) fail('нет index.template.html');

const missingFonts = FONTS.filter(f => !exists('assets/fonts/' + f.file)).map(f => f.file);
if (missingFonts.length) fail('нет шрифтов:\n  ' + missingFonts.join('\n  '));

// ── 2. шрифты -> @font-face c base64 ───────────────────────────────────────
const fontsCss = FONTS.map(f => {
  const b64 = fs.readFileSync(path.join(ROOT, 'assets/fonts', f.file)).toString('base64');
  return `@font-face{font-family:'${f.family}';font-style:${f.style};font-weight:${f.weight};` +
    `font-display:swap;` +
    `src:url(data:font/woff2;base64,${b64}) format('woff2');` +
    `unicode-range:${f.range};}`;
}).join('\n');

// ── 3. CSS ─────────────────────────────────────────────────────────────────
const css = CSS_FILES.map(f => `/* ── ${f} ── */\n` + read(f)).join('\n');

// ── 4. JS в один IIFE ──────────────────────────────────────────────────────
const js = SRC_FILES.map(f => `// ── ${f} ──\n` + read(f)).join('\n');

// ── 5. сборка ──────────────────────────────────────────────────────────────
let html = read('index.template.html')
  .replace('/*{{FONTS_CSS}}*/', fontsCss)
  .replace('/*{{CSS}}*/', css)
  .replace('/*{{JS}}*/', js);

// ── 6. гейт: ни одного сетевого URL в ресурсах ─────────────────────────────
// Разрешены только http(s) в <a href>, но не в src/link/script.
const netHits = [];
for (const m of html.matchAll(/<(?:img|script|link|source|video|audio|iframe)\b[^>]*?\b(?:src|href)\s*=\s*["'](https?:|\/\/)[^"']*/gi)) {
  netHits.push(m[0].slice(0, 120));
}
for (const m of html.matchAll(/url\(\s*["']?(https?:|\/\/)/gi)) {
  netHits.push('css url(): ' + m[0].slice(0, 100));
}
if (netHits.length) fail('сетевые ресурсы в собранном HTML:\n  ' + netHits.join('\n  '));

// ── 7. гейт: литеральные hex вне tokens.css ─────────────────────────────────
// Палитра живёт только в src/tokens.css. В layout.css и сценарных файлах —
// только var(--token) или rgba из переменных.
const hexIn = (label, text) => {
  const out = [];
  for (const m of text.matchAll(/#[0-9a-fA-F]{3,8}\b/g)) {
    const line = text.slice(0, m.index).split('\n').length;
    out.push(`${label}:${line}  ${m[0]}`);
  }
  return out;
};
const hexOffenders = [
  ...hexIn('src/layout.css', read('src/layout.css')),
  ...SRC_FILES.flatMap(f => hexIn(f, read(f))),
];
if (hexOffenders.length) {
  fail('литеральный цвет вне tokens.css:\n  ' + hexOffenders.join('\n  '));
}

// ── 8. гейт: бюджет размера ────────────────────────────────────────────────
fs.writeFileSync(path.join(ROOT, 'index.html'), html, 'utf8');
const kb = fs.statSync(path.join(ROOT, 'index.html')).size / 1024;
if (kb > BUDGET_KB) fail(`index.html ${kb.toFixed(0)} КБ — бюджет ${BUDGET_KB} КБ превышен`);

// ── 9. печатная версия: та же палитра шрифтов, свой документ ────────────────
// Печатная A4 собирается отдельно: у бумаги другой кегль и другой ритм,
// но шрифты обязаны совпадать, иначе PDF «не похож» на страницу.
if (exists('print/resume-a4.template.html')) {
  const printHtml = read('print/resume-a4.template.html').replace('/*{{FONTS_CSS}}*/', fontsCss);
  fs.writeFileSync(path.join(ROOT, 'print/resume-a4.html'), printHtml, 'utf8');
  const pkb = fs.statSync(path.join(ROOT, 'print/resume-a4.html')).size / 1024;
  console.log(`  print/resume-a4.html собран: ${pkb.toFixed(0)} КБ`);
}

console.log(`index.html собран: ${kb.toFixed(0)} КБ  ✓ в бюджете ${BUDGET_KB} КБ`);
console.log(`  шрифтов: ${FONTS.length} (${(FONTS.reduce((s, f) => s + fs.statSync(path.join(ROOT, 'assets/fonts', f.file)).size, 0) / 1024).toFixed(0)} КБ исходных)`);
console.log(`  модулей JS: ${SRC_FILES.length}, CSS: ${CSS_FILES.length}`);
