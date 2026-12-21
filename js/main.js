// ─────────────────────────────────────
//   ORM Flooring — JS compartido (todas las páginas)
//   • Menú móvil
//   • Animación al hacer scroll (.reveal)
// ─────────────────────────────────────
(function () {
  // ─── MENÚ MÓVIL ───
  const header = document.getElementById('site-header');
  const toggle = header && header.querySelector('.menu-toggle');
  if (toggle) {
    const setOpen = open => {
      header.classList.toggle('menu-open', open);
      toggle.setAttribute('aria-expanded', String(open));
    };
    toggle.addEventListener('click', () => setOpen(!header.classList.contains('menu-open')));
    header.querySelectorAll('.main-nav a').forEach(a => a.addEventListener('click', () => setOpen(false)));
    document.addEventListener('keydown', e => { if (e.key === 'Escape') setOpen(false); });
  }

  // ─── REVEAL ON SCROLL ───
  const els = document.querySelectorAll('.reveal');
  const showAll = () => els.forEach(el => el.classList.add('is-visible'));
  if (!('IntersectionObserver' in window)) return showAll();
  const io = new IntersectionObserver(entries => {
    entries.forEach(e => {
      if (e.isIntersecting) { e.target.classList.add('is-visible'); io.unobserve(e.target); }
    });
  }, { threshold: 0.12 });
  els.forEach(el => io.observe(el));
  // Red de seguridad: nunca dejar contenido invisible.
  setTimeout(showAll, 3000);
})();
