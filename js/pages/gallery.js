// gallery.html — filtros y visor de fotos.
// Las fotos vienen en el HTML (build.js las genera desde src/data/gallery.json,
// que se edita desde el panel /admin),
// así Google las ve y la página carga sin esperar a JavaScript.
(function () {
  const T = JSON.parse(document.getElementById('page-text').textContent);
  const grid = document.getElementById('gallery-grid');
  const count = document.getElementById('gallery-count');
  const items = Array.from(grid.querySelectorAll('.gallery-item'));
  const filters = document.querySelectorAll('.filter-btn');

  const lb = document.getElementById('lightbox');
  const lbImg = document.getElementById('lb-img');
  const lbCaption = document.getElementById('lb-caption');
  let visible = items;
  let index = 0;
  let lastFocus = null;

  const setCount = n => { count.textContent = n === 1 ? T.countOne : T.count.replace('{n}', n); };
  setCount(items.length);

  // ─── FILTROS ───
  filters.forEach(btn => btn.addEventListener('click', () => {
    const f = btn.dataset.filter;
    filters.forEach(b => {
      b.classList.toggle('active', b === btn);
      b.setAttribute('aria-pressed', b === btn);
    });
    items.forEach(it => { it.hidden = f !== 'all' && it.dataset.category !== f; });
    visible = items.filter(it => !it.hidden);
    setCount(visible.length);
  }));

  // ─── VISOR (LIGHTBOX) ───
  function show(i) {
    index = (i + visible.length) % visible.length;
    const it = visible[index];
    lbImg.src = it.dataset.full;
    lbImg.alt = it.dataset.label;
    lbCaption.textContent = it.dataset.label;
  }
  function open(i) {
    lastFocus = document.activeElement;
    show(i);
    lb.hidden = false;
    requestAnimationFrame(() => lb.classList.add('open'));
    document.getElementById('lb-close').focus();
  }
  function close() {
    lb.classList.remove('open');
    lb.hidden = true;
    if (lastFocus) lastFocus.focus();
  }

  items.forEach(it => it.addEventListener('click', () => open(visible.indexOf(it))));
  document.getElementById('lb-close').addEventListener('click', close);
  document.getElementById('lb-prev').addEventListener('click', () => show(index - 1));
  document.getElementById('lb-next').addEventListener('click', () => show(index + 1));
  lb.addEventListener('click', e => { if (e.target === lb) close(); });
  document.addEventListener('keydown', e => {
    if (lb.hidden) return;
    if (e.key === 'Escape') close();
    if (e.key === 'ArrowLeft') show(index - 1);
    if (e.key === 'ArrowRight') show(index + 1);
  });
})();
