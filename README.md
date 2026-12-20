# ormflooring.com

Sitio web de **ORM Flooring & Services LLC**. HTML/CSS/JS sin frameworks, compilado por un script propio (`build.js`, sin dependencias) y publicado en Netlify.

## Comandos

```bash
npm run build   # compila src/ → dist/
npm run dev     # compila al guardar + servidor en http://localhost:8080
```

Netlify ejecuta `node build.js` en cada push y publica la carpeta `dist/` (que **no** se sube a GitHub).

## Estructura

```
src/
  layouts/base.html     ← esqueleto de TODAS las páginas (head, header, footer)
  partials/             ← piezas reutilizables: header, footer, logo, íconos…
  pages/                ← una página por archivo (index, gallery, estimate…)
  data/site.json        ← teléfono, email, WhatsApp, ciudades… (cámbialos aquí, una sola vez)
  data/gallery.json     ← fotos de la galería
  i18n/en.json, es.json ← textos en inglés y español
css/
  main.css              ← índice: importa todos los módulos en orden
  base/                 ← colores (tokens.css), reset, layout
  components/           ← botones, header, footer, formularios…
  pages/                ← estilos propios de cada página
js/
  main.js               ← menú móvil y animaciones (todas las páginas)
  pages/*.js            ← lógica de cada página (formularios, galería, pagos)
images/                 ← fotos y logo
static/                 ← se copia tal cual (paneles admin/referrals)
netlify/functions/      ← función de Stripe
```

## Tareas comunes

| Quiero… | Edita |
|---|---|
| Cambiar teléfono, email o ciudades | `src/data/site.json` |
| Cambiar un texto del inicio | `src/i18n/en.json` **y** `src/i18n/es.json` |
| Agregar una foto a la galería | Sube la foto a `images/gallery/` y agrega una entrada en `src/data/gallery.json` |
| Cambiar un color de la marca | `css/base/tokens.css` |
| Cambiar el menú o el pie de página | `src/partials/header.html` / `footer.html` |
| Crear una página nueva | Copia una de `src/pages/` y cambia el encabezado `---` |

## Plantillas

Cada página empieza con un encabezado:

```
---
title: Gallery — ORM Flooring &amp; Services LLC
description: Texto para Google
nav: gallery                       # qué enlace del menú se marca como activo
scripts: ["js/pages/gallery.js"]   # JS propio de la página
langs: ["en", "es"]                # opcional: genera también /es/
---
```

Dentro se usan `{{site.phone}}`, `{{t.home.hero.title}}`, `{{> partial}}`. Si una variable no existe o un enlace interno está roto, **el build falla** y Netlify no publica — así un error nunca llega a los clientes.

## Caché

CSS y JS salen con un hash en el nombre (`main.3f9a1c2b7e.css`). Cuando cambias un archivo, cambia el nombre, y los visitantes reciben la versión nueva al instante, aunque Netlify le diga al navegador que los guarde un año.
