#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────
//  ORM Flooring — build del sitio (sin dependencias)
//
//  src/pages/*.html  ─┐
//  src/partials/      ├─►  dist/   (lo que publica Netlify)
//  src/layouts/       │
//  src/data, src/i18n ┘
//  css/main.css  ─► dist/assets/main.[hash].css  (un solo archivo, con caché)
//  js/**/*.js    ─► dist/assets/[nombre].[hash].js
//  images/, static/ ─► se copian tal cual
//
//  Uso:  node build.js          → compila una vez
//        node build.js --watch  → recompila al guardar (ver npm run dev)
//
//  Sintaxis de las plantillas:
//    {{> partial}}        incluye src/partials/partial.html
//    {{t.home.title}}     texto traducido (src/i18n/<idioma>.json)
//    {{site.phone}}       dato de src/data/site.json
//    {{page.title}}       dato del encabezado (front matter) de la página
//    {{asset:js/main.js}} ruta final con hash de un archivo CSS/JS
//    {{current:gallery}}  agrega aria-current="page" si es la página activa
//    {{url:estimate}}     enlace a otra página en el idioma actual
//                         (/es/estimate.html si existe en español)
//    {{json:t.estimate.js}} objeto como JSON (textos para el JavaScript)
//    {{img:900:/images/x.jpg}} foto optimizada (Netlify Image CDN) a 900px
//  Si una variable no existe, o si un texto existe en inglés y no en
//  español (o al revés), el build FALLA (así no se publica un error).
// ─────────────────────────────────────────────────────────────
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT = __dirname;
const SRC = path.join(ROOT, 'src');
const DIST = path.join(ROOT, 'dist');
const LANGS = { en: { prefix: '/', locale: 'en_US' }, es: { prefix: '/es/', locale: 'es_US' } };

const read = f => fs.readFileSync(f, 'utf8');
const readJSON = f => JSON.parse(read(f));
const hash = buf => crypto.createHash('sha256').update(buf).digest('hex').slice(0, 10);
const escapeHtml = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function write(file, content) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content);
}
function copyDir(from, to) {
  if (fs.existsSync(from)) fs.cpSync(from, to, { recursive: true });
}

// ─── ASSETS (CSS/JS con hash para caché de larga duración) ───
function bundleCss(file, seen = new Set()) {
  if (seen.has(file)) return '';
  seen.add(file);
  return read(file).replace(/@import\s+"([^"]+)";/g, (_, rel) =>
    bundleCss(path.join(path.dirname(file), rel), seen));
}
function minifyCss(css) {
  return css
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .split('\n').map(l => l.trim()).filter(Boolean).join('\n');
}
function buildAssets() {
  const map = {};
  const emit = (key, content, ext) => {
    const name = `${path.basename(key, ext)}.${hash(content)}${ext}`;
    write(path.join(DIST, 'assets', name), content);
    map[key] = `/assets/${name}`;
  };
  emit('css/main.css', minifyCss(bundleCss(path.join(ROOT, 'css/main.css'))), '.css');
  const jsFiles = ['js/main.js', ...fs.readdirSync(path.join(ROOT, 'js/pages')).map(f => `js/pages/${f}`)];
  jsFiles.filter(f => f.endsWith('.js')).forEach(f => emit(f, read(path.join(ROOT, f)), '.js'));
  return map;
}

// ─── FRONT MATTER ───
function parsePage(file) {
  const raw = read(file);
  const m = raw.match(/^---\n([\s\S]*?)\n---\n?/);
  const meta = {};
  if (m) {
    m[1].split('\n').forEach(line => {
      const i = line.indexOf(':');
      if (i < 1) return;
      const key = line.slice(0, i).trim();
      const val = line.slice(i + 1).trim();
      try { meta[key] = JSON.parse(val); } catch { meta[key] = val; }
    });
  }
  return { meta, body: m ? raw.slice(m[0].length) : raw };
}

// ─── MOTOR DE PLANTILLAS ───
function lookup(obj, dotted) {
  return dotted.split('.').reduce((o, k) => (o == null ? undefined : o[k]), obj);
}
function render(tpl, ctx, where) {
  // 1) partials (pueden contener otros partials)
  for (let i = 0; i < 10 && /\{\{>\s*[\w-]+\s*\}\}/.test(tpl); i++) {
    tpl = tpl.replace(/\{\{>\s*([\w-]+)\s*\}\}/g, (_, name) => {
      const f = path.join(SRC, 'partials', `${name}.html`);
      if (!fs.existsSync(f)) throw new Error(`[${where}] partial no encontrado: ${name}`);
      return read(f).trimEnd();
    });
  }
  // 2) variables
  return tpl.replace(/\{\{\s*([^}]+?)\s*\}\}/g, (_, expr) => {
    if (expr.startsWith('asset:')) {
      const key = expr.slice(6);
      if (!ctx.assets[key]) throw new Error(`[${where}] asset no encontrado: ${key}`);
      return ctx.assets[key];
    }
    if (expr.startsWith('current:')) return ctx.page.nav === expr.slice(8) ? ' aria-current="page"' : '';
    if (expr.startsWith('url:')) {
      const name = expr.slice(4);
      const langs = ctx.pages[name];
      if (!langs) throw new Error(`[${where}] página no encontrada: ${name}`);
      return pathFor(name, langs.includes(ctx.lang) ? ctx.lang : 'en');
    }
    if (expr.startsWith('img:')) { // {{img:900:/images/foto.jpg}} → foto optimizada a 900px de ancho
      const [, width, src] = expr.match(/^img:(\d+):(.+)$/) || [];
      if (!src || !fs.existsSync(path.join(ROOT, src))) throw new Error(`[${where}] imagen no encontrada: ${expr}`);
      return img(src, width);
    }
    if (expr.startsWith('json:')) {
      const val = lookup(ctx, expr.slice(5));
      if (val === undefined) throw new Error(`[${where}] variable no definida: {{${expr}}}`);
      return JSON.stringify(val).replace(/</g, '\\u003c');
    }
    const val = lookup(ctx, expr);
    if (val === undefined) throw new Error(`[${where}] variable no definida: {{${expr}}}`);
    return val;
  });
}

// ─── IMÁGENES ───
// Lee ancho/alto de JPEG, PNG o WebP sin dependencias (evita saltos de diseño).
function imageSize(file) {
  const b = fs.readFileSync(file);
  if (b.readUInt32BE(0) === 0x89504e47) return { width: b.readUInt32BE(16), height: b.readUInt32BE(20) };
  if (b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP') {
    const kind = b.toString('ascii', 12, 16);
    if (kind === 'VP8X') return { width: 1 + b.readUIntLE(24, 3), height: 1 + b.readUIntLE(27, 3) };
    if (kind === 'VP8 ') return { width: b.readUInt16LE(26) & 0x3fff, height: b.readUInt16LE(28) & 0x3fff };
    if (kind === 'VP8L') { const n = b.readUInt32LE(21); return { width: 1 + (n & 0x3fff), height: 1 + ((n >> 14) & 0x3fff) }; }
  }
  if (b[0] === 0xff && b[1] === 0xd8) {
    let i = 2;
    while (i < b.length) {
      if (b[i] !== 0xff) { i++; continue; }
      const marker = b[i + 1];
      const len = b.readUInt16BE(i + 2);
      if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
        return { width: b.readUInt16BE(i + 7), height: b.readUInt16BE(i + 5) };
      }
      i += 2 + len;
    }
  }
  return null;
}

// En Netlify las fotos pasan por su Image CDN (redimensiona y convierte a WebP/AVIF).
// En local se usan los archivos tal cual.
const ON_NETLIFY = process.env.NETLIFY === 'true';
function img(src, width) {
  return ON_NETLIFY ? `/.netlify/images?url=${encodeURIComponent(src)}&amp;w=${width}` : encodeURI(src);
}

// ─── BLOQUES GENERADOS ───
const GALLERY_CATEGORIES = ['lvp', 'hardwood', 'laminate', 'carpet'];

function loadGallery() {
  const { photos } = readJSON(path.join(SRC, 'data/gallery.json'));
  return photos.map((p, i) => {
    const file = path.join(ROOT, p.image);
    if (!fs.existsSync(file)) throw new Error(`gallery.json: no existe la foto ${p.image} (foto #${i + 1})`);
    if (!GALLERY_CATEGORIES.includes(p.category)) throw new Error(`gallery.json: categoría inválida "${p.category}" en ${p.image}`);
    if (!/\.(jpe?g|png|webp|avif)$/i.test(p.image)) throw new Error(`gallery.json: formato no soportado en ${p.image} (usa JPG o PNG)`);
    return { ...p, size: imageSize(file) };
  });
}

function galleryItems(gallery, t, lang) {
  return gallery.map(p => {
    const label = escapeHtml((lang === 'es' && p.label_es) || p.label);
    const dims = p.size ? ` width="${p.size.width}" height="${p.size.height}"` : '';
    const srcset = ON_NETLIFY ? ` srcset="${img(p.image, 480)} 480w, ${img(p.image, 900)} 900w" sizes="(max-width: 600px) 100vw, (max-width: 900px) 50vw, 33vw"` : '';
    return `<button class="gallery-item" type="button" data-category="${p.category}" data-full="${img(p.image, 1600)}" data-label="${label}">
      <img src="${img(p.image, 900)}"${srcset} alt="${label}"${dims} loading="lazy" decoding="async">
      <span class="gallery-overlay"><span><span class="gallery-cat-tag">${t.gallery.filter[p.category]}</span><span class="gallery-label">${label}</span></span></span>
    </button>`;
  }).join('\n    ');
}

function galleryFilters(gallery, t) {
  const used = GALLERY_CATEGORIES.filter(c => gallery.some(p => p.category === c));
  return [`<button class="filter-btn active" type="button" data-filter="all" aria-pressed="true">${t.gallery.filter.all}</button>`,
    ...used.map(c => `<button class="filter-btn" type="button" data-filter="${c}" aria-pressed="false">${t.gallery.filter[c]}</button>`)].join('\n  ');
}

function outPath(name, lang) {
  const prefix = lang === 'en' ? '' : `${lang}/`;
  return name === 'index' ? `${prefix}index.html` : `${prefix}${name}.html`;
}
function pathFor(name, lang) {
  return '/' + outPath(name, lang).replace(/index\.html$/, '');
}
function urlFor(site, name, lang) {
  return site.url + pathFor(name, lang);
}

// ─── TRADUCCIONES ───
// src/i18n/<idioma>/common.json → t.nav, t.footer…   home.json → t.home…
function loadDictionaries() {
  const dict = {};
  for (const lang of Object.keys(LANGS)) {
    const dir = path.join(SRC, 'i18n', lang);
    dict[lang] = {};
    for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.json'))) {
      const data = readJSON(path.join(dir, f));
      const ns = path.basename(f, '.json');
      if (ns === 'common') Object.assign(dict[lang], data);
      else dict[lang][ns] = data;
    }
  }
  // Mismas claves en todos los idiomas
  const keys = (o, p = '') => Object.entries(o).flatMap(([k, v]) =>
    v && typeof v === 'object' && !Array.isArray(v) ? keys(v, `${p}${k}.`) : [`${p}${k}`]);
  const [base, ...others] = Object.keys(LANGS);
  const baseKeys = new Set(keys(dict[base]));
  for (const lang of others) {
    const k = new Set(keys(dict[lang]));
    const missing = [...baseKeys].filter(x => !k.has(x)).map(x => `falta en ${lang}: ${x}`);
    const extra = [...k].filter(x => !baseKeys.has(x)).map(x => `falta en ${base}: ${x}`);
    if (missing.length || extra.length) throw new Error('Traducciones incompletas:\n  ' + [...missing, ...extra].join('\n  '));
  }
  return dict;
}

// ─── BUILD ───
function build() {
  const t0 = Date.now();
  fs.rmSync(DIST, { recursive: true, force: true });

  const site = readJSON(path.join(SRC, 'data/site.json'));
  const gallery = loadGallery();
  const dict = loadDictionaries();
  const layout = read(path.join(SRC, 'layouts/base.html'));

  copyDir(path.join(ROOT, 'static'), DIST);
  copyDir(path.join(ROOT, 'images'), path.join(DIST, 'images'));
  const assets = buildAssets();

  const sitemap = [];
  const pageFiles = fs.readdirSync(path.join(SRC, 'pages')).filter(f => f.endsWith('.html'));
  const parsed = Object.fromEntries(pageFiles.map(f => [path.basename(f, '.html'), parsePage(path.join(SRC, 'pages', f))]));
  const pages = Object.fromEntries(Object.entries(parsed).map(([n, p]) => [n, p.meta.langs || ['en']]));

  for (const file of pageFiles) {
    const name = path.basename(file, '.html');
    const { meta, body } = parsed[name];
    const langs = pages[name];

    for (const lang of langs) {
      const where = `${file} (${lang})`;
      const ctx = {
        site, assets, lang, pages,
        t: dict[lang],
        home: LANGS[lang].prefix,
        year: new Date().getFullYear(),
        ogLocale: LANGS[lang].locale,
        canonical: urlFor(site, name, lang),
        galleryCount: gallery.length,
        serviceAreaChips: site.serviceAreas.map(a => `<li>${escapeHtml(a)}</li>`).join(''),
        serviceAreaTags: site.serviceAreas.map(a => `<li class="area-tag">${escapeHtml(a)}</li>`).join(''),
        page: {},
      };
      // Front matter: los valores también pueden usar {{t.x}} o {{site.x}}
      for (const [k, v] of Object.entries(meta)) ctx.page[k] = typeof v === 'string' ? render(v, ctx, where) : v;
      ctx.page.nav = ctx.page.nav || name;

      ctx.hreflang = langs.length > 1
        ? [...langs.map(l => `<link rel="alternate" hreflang="${l}" href="${urlFor(site, name, l)}">`),
           `<link rel="alternate" hreflang="x-default" href="${urlFor(site, name, 'en')}">`].join('\n')
        : '';
      ctx.langSwitch = langs.length > 1
        ? `<nav class="lang-switch" aria-label="${ctx.t.a11y.language}">${langs.map(l =>
            `<a href="${pathFor(name, l)}" hreflang="${l}" lang="${l}"${l === lang ? ' aria-current="true"' : ''}>${l.toUpperCase()}</a>`).join('')}</nav>`
        : '';
      ctx.galleryItems = galleryItems(gallery, ctx.t, lang);
      ctx.galleryFilters = galleryFilters(gallery, ctx.t);
      ctx.headExtra = ctx.page.headExtra || '';
      ctx.pageText = '';
      if (meta.jsText) {
        const text = lookup(ctx, meta.jsText);
        if (text === undefined) throw new Error(`[${where}] jsText no encontrado: ${meta.jsText}`);
        ctx.pageText = `<script type="application/json" id="page-text">${JSON.stringify(text).replace(/</g, '\\u003c')}</script>`;
      }
      ctx.pageScripts = (meta.scripts || []).map(s => {
        if (!assets[s]) throw new Error(`[${where}] script no encontrado: ${s}`);
        return `<script src="${assets[s]}" defer></script>`;
      }).join('\n');

      ctx.content = render(body, ctx, where);
      const html = render(layout, ctx, where);
      write(path.join(DIST, outPath(name, lang)), html);
      if (meta.sitemap !== false) sitemap.push(ctx.canonical);
    }
  }

  // ─── SEO: sitemap + robots ───
  write(path.join(DIST, 'sitemap.xml'),
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
    sitemap.map(u => `  <url><loc>${u}</loc></url>`).join('\n') + '\n</urlset>\n');
  write(path.join(DIST, 'robots.txt'),
    `User-agent: *\nDisallow: /admin/\nDisallow: /referrals.html\n\nSitemap: ${site.url}/sitemap.xml\n`);

  checkLinks();
  console.log(`✔ Build listo en ${Date.now() - t0} ms → dist/ (${sitemap.length} páginas en el sitemap)`);
}

// ─── VERIFICACIÓN: enlaces internos rotos hacen fallar el build ───
function checkLinks() {
  const broken = [];
  const walk = dir => fs.readdirSync(dir, { withFileTypes: true }).flatMap(d =>
    d.isDirectory() ? walk(path.join(dir, d.name)) : [path.join(dir, d.name)]);
  for (const file of walk(DIST).filter(f => f.endsWith('.html'))) {
    const html = read(file);
    for (const [, url] of html.matchAll(/(?:href|src)="(\/[^"#?]*)/g)) {
      if (url.startsWith('/.netlify/')) continue;
      let target = path.join(DIST, decodeURIComponent(url));
      if (url.endsWith('/')) target = path.join(target, 'index.html');
      if (!fs.existsSync(target)) broken.push(`${path.relative(DIST, file)} → ${url}`);
    }
  }
  if (broken.length) throw new Error('Enlaces internos rotos:\n  ' + broken.join('\n  '));
}

// ─── CLI ───
function safeBuild() {
  try { build(); return true; } catch (e) { console.error('✘ ' + e.message); return false; }
}

if (process.argv.includes('--watch')) {
  safeBuild();
  let timer;
  for (const dir of ['src', 'css', 'js', 'images', 'static'].filter(d => fs.existsSync(path.join(ROOT, d)))) {
    fs.watch(path.join(ROOT, dir), { recursive: true }, () => {
      clearTimeout(timer);
      timer = setTimeout(safeBuild, 100);
    });
  }
  console.log('👀 Observando cambios…');
} else if (!safeBuild()) {
  process.exit(1);
}
