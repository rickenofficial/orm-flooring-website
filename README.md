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
  data/gallery.json     ← fotos de la galería (se edita desde el panel /admin)
  i18n/en/*.json        ← textos en inglés, un archivo por página
  i18n/es/*.json        ← los mismos textos en español
css/
  main.css              ← índice: importa todos los módulos en orden
  base/                 ← colores (tokens.css), reset, layout
  components/           ← botones, header, footer, formularios…
  pages/                ← estilos propios de cada página
js/
  main.js               ← menú móvil y animaciones (todas las páginas)
  pages/*.js            ← lógica de cada página (formularios, galería, pagos)
images/                 ← fotos y logo
static/                 ← se copia tal cual (panel /admin, referrals)
netlify/functions/      ← función de Stripe
```

## Tareas comunes

| Quiero… | Edita |
|---|---|
| Cambiar teléfono, email o ciudades | `src/data/site.json` |
| Agregar o quitar fotos de la galería | Entra a **ormflooring.com/admin** (ver abajo) |
| Cambiar un texto | `src/i18n/en/<página>.json` **y** `src/i18n/es/<página>.json` |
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

## Panel de la galería (/admin)

Panel con login hecho con [Decap CMS](https://decapcms.org). Subes una foto, escoges el tipo de piso, escribes la descripción y le das **Publish**: se guarda en GitHub y Netlify publica el sitio solo en 1–2 minutos. Funciona desde el celular.

**Activarlo (una sola vez, en Netlify):**
1. *Project configuration → Identity* → **Enable Identity**.
2. *Identity → Registration* → **Invite only** (para que nadie más pueda registrarse).
3. *Identity → Services → Git Gateway* → **Enable Git Gateway**.
4. *Identity* → **Invite users** → tu correo (y el de quien quieras darle acceso).
5. Abre el correo de invitación, crea tu contraseña y entra a `ormflooring.com/admin`.

La configuración del panel está en `static/admin/config.yml`. Si una foto tiene un formato que el navegador no muestra (por ejemplo HEIC), el build falla con un mensaje claro y el sitio anterior sigue en línea.

## Idiomas

Las páginas con `langs: ["en", "es"]` se generan dos veces: `/estimate.html` y `/es/estimate.html`. Los enlaces usan `{{url:estimate}}` para quedarse en el mismo idioma. Si agregas un texto en inglés y no en español (o al revés), el build falla y te dice cuál falta. Los formularios enviados desde `/es/` llegan al correo con la marca **SPANISH — reply in Spanish**.

## Caché

CSS y JS salen con un hash en el nombre (`main.3f9a1c2b7e.css`). Cuando cambias un archivo, cambia el nombre, y los visitantes reciben la versión nueva al instante, aunque Netlify le diga al navegador que los guarde un año.
