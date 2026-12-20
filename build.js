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
//  Si una variable no existe, el build FALLA (así no se publica un error).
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
    const val = lookup(ctx, expr);
    if (val === undefined) throw new Error(`[${where}] variable no definida: {{${expr}}}`);
    return val;
  });
}

// ─── BLOQUES GENERADOS ───
function galleryItems(gallery) {
  return gallery.map(p => {
    const src = `/images/gallery/${p.file}`;
    const tag = p.category === 'lvp' ? 'LVP / Vinyl' : 'Hardwood';
    return `<button class="gallery-item" type="button" data-category="${p.category}" data-full="${src}" data-label="${escapeHtml(p.label)}">
      <img src="${src}" alt="${escapeHtml(p.label)}" width="${p.width}" height="${p.height}" loading="lazy">
      <span class="gallery-overlay"><span><span class="gallery-cat-tag">${tag}</span><span class="gallery-label">${escapeHtml(p.label)}</span></span></span>
    </button>`;
  }).join('\n    ');
}

function outPath(name, lang) {
  const prefix = lang === 'en' ? '' : `${lang}/`;
  return name === 'index' ? `${prefix}index.html` : `${prefix}${name}.html`;
}
function urlFor(site, name, lang) {
  const p = outPath(name, lang).replace(/index\.html$/, '');
  return `${site.url}/${p}`;
}

// ─── BUILD ───
function build() {
  const t0 = Date.now();
  fs.rmSync(DIST, { recursive: true, force: true });

  const site = readJSON(path.join(SRC, 'data/site.json'));
  const gallery = readJSON(path.join(SRC, 'data/gallery.json'));
  const dict = Object.fromEntries(Object.keys(LANGS).map(l => [l, readJSON(path.join(SRC, `i18n/${l}.json`))]));
  const layout = read(path.join(SRC, 'layouts/base.html'));

  copyDir(path.join(ROOT, 'static'), DIST);
  copyDir(path.join(ROOT, 'images'), path.join(DIST, 'images'));
  const assets = buildAssets();

  const sitemap = [];
  const pageFiles = fs.readdirSync(path.join(SRC, 'pages')).filter(f => f.endsWith('.html'));

  for (const file of pageFiles) {
    const name = path.basename(file, '.html');
    const { meta, body } = parsePage(path.join(SRC, 'pages', file));
    const langs = meta.langs || ['en'];

    for (const lang of langs) {
      const where = `${file} (${lang})`;
      const ctx = {
        site, assets, lang,
        t: dict[lang],
        home: LANGS[lang].prefix,
        year: new Date().getFullYear(),
        ogLocale: LANGS[lang].locale,
        canonical: urlFor(site, name, lang),
        galleryItems: galleryItems(gallery),
        galleryCount: gallery.length,
        serviceAreaChips: site.serviceAreas.map(a => `<li>${escapeHtml(a)}</li>`).join(''),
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
            `<a href="${urlFor(site, name, l).replace(site.url, '')}" hreflang="${l}" lang="${l}"${l === lang ? ' aria-current="true"' : ''}>${l.toUpperCase()}</a>`).join('')}</nav>`
        : '';
      ctx.headExtra = ctx.page.headExtra || '';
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
    `User-agent: *\nDisallow: /admin.html\nDisallow: /referrals.html\n\nSitemap: ${site.url}/sitemap.xml\n`);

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
      let target = path.join(DIST, url);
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
  for (const dir of ['src', 'css', 'js', 'images', 'static']) {
    fs.watch(path.join(ROOT, dir), { recursive: true }, () => {
      clearTimeout(timer);
      timer = setTimeout(safeBuild, 100);
    });
  }
  console.log('👀 Observando cambios…');
} else if (!safeBuild()) {
  process.exit(1);
}
