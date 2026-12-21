// estimate.html — formulario de estimado en 5 pasos.
// Los textos vienen de src/i18n/<idioma>/estimate.json (bloque "js"),
// inyectados por el build en <script id="page-text">.
const T = JSON.parse(document.getElementById('page-text').textContent);
const LANG = document.documentElement.lang;
const WHATSAPP = 'https://wa.me/13859557472';
const STATICFORMS_KEY = 'sf_5d5fb898042349e78402628a';
const ROOM_TYPES = Object.keys(T.rooms); // valores en inglés (lo que llega por correo)

const $ = id => document.getElementById(id);
const val = id => ($(id) ? $(id).value.trim() : '');
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fill = (str, data) => str.replace(/\{(\w+)\}/g, (_, k) => data[k] ?? '');

// ─── ESTADO ───
let currentStep = 1;
const totalSteps = 5;
let rooms = [];
let photos = [];
let roomCounter = 0;

// ─── PASOS ───
function goStep(n) {
  if (n > currentStep && !validateStep(currentStep)) return;
  $('panel-' + currentStep).classList.remove('active');
  currentStep = n;
  $('panel-' + currentStep).classList.add('active');
  updateStepBar();
  if (n === 5) buildSummary();
  window.scrollTo({ top: $('steps-bar').offsetTop - 80, behavior: 'smooth' });
}

function updateStepBar() {
  for (let i = 1; i <= totalSteps; i++) {
    const num = $('snum-' + i);
    const lbl = $('slabel-' + i);
    num.className = 'step-num';
    lbl.className = 'step-label';
    if (i < currentStep) { num.className += ' done'; num.textContent = '✓'; }
    else if (i === currentStep) { num.className += ' active'; num.textContent = i; lbl.className += ' active'; }
    else { num.textContent = i; }
  }
}

// ─── VALIDACIÓN ───
function validateStep(step) {
  let valid = true;
  const req = id => {
    const el = $(id);
    if (!el) return;
    const ok = !!el.value.trim();
    el.classList.toggle('error', !ok);
    if (!ok) valid = false;
  };
  if (step === 1) ['s1-fname', 's1-lname', 's1-phone', 's1-address', 's1-proptype'].forEach(req);
  if (step === 2 && !document.querySelector('#service-grid input:checked')) { alert(T.needService); valid = false; }
  if (step === 3 && rooms.length === 0) { alert(T.needRoom); valid = false; }
  return valid;
}

// ─── CUARTOS ───
function addRoom() {
  rooms.push({ id: ++roomCounter, name: '', w: '', l: '' });
  renderRooms();
}

function removeRoom(id) {
  rooms = rooms.filter(r => r.id !== id);
  renderRooms();
}

function renderRooms() {
  $('room-builder').innerHTML = rooms.map(r => `
    <div class="room-entry" data-id="${r.id}">
      <div class="form-group">
        <label>${T.roomArea}</label>
        <select onchange="updateRoom(${r.id},'name',this.value)">
          <option value="">${T.selectRoom}</option>
          ${ROOM_TYPES.map(opt => `<option value="${opt}"${r.name === opt ? ' selected' : ''}>${T.rooms[opt]}</option>`).join('')}
        </select>
      </div>
      <div class="form-group">
        <label>${T.length}</label>
        <input type="number" min="1" inputmode="decimal" placeholder="15" value="${esc(r.l)}" onchange="updateRoom(${r.id},'l',this.value)">
      </div>
      <div class="form-group">
        <label>${T.width}</label>
        <input type="number" min="1" inputmode="decimal" placeholder="12" value="${esc(r.w)}" onchange="updateRoom(${r.id},'w',this.value)">
      </div>
      <button class="remove-room" type="button" onclick="removeRoom(${r.id})" aria-label="${T.remove}">✕</button>
    </div>`).join('');
  calcTotal();
}

function updateRoom(id, field, value) {
  const r = rooms.find(r => r.id === id);
  if (r) { r[field] = value; calcTotal(); }
}

function totalSqft() {
  return Math.round(rooms.reduce((sum, r) => sum + (parseFloat(r.l) || 0) * (parseFloat(r.w) || 0), 0));
}
function calcTotal() {
  $('sqft-display').textContent = `${totalSqft().toLocaleString()} ${T.sqft}`;
}

// ─── SERVICIOS ───
document.querySelectorAll('.service-option').forEach(opt => {
  opt.addEventListener('click', function (e) {
    e.preventDefault(); // evitamos el doble cambio del <label>
    const cb = this.querySelector('input[type="checkbox"]');
    cb.checked = !cb.checked;
    this.classList.toggle('selected', cb.checked);
  });
});
const selectedServices = () => [...document.querySelectorAll('#service-grid input:checked')].map(c => c.value);

// ─── FOTOS (vista previa; se envían por WhatsApp después) ───
function addFiles(files) {
  Array.from(files).filter(f => f.type.startsWith('image/')).forEach(file => {
    const reader = new FileReader();
    reader.onload = e => { photos.push({ name: file.name, dataUrl: e.target.result }); renderPreviews(); };
    reader.readAsDataURL(file);
  });
}
$('photo-input').addEventListener('change', function () { addFiles(this.files); });

const uploadZone = $('upload-zone');
uploadZone.addEventListener('dragover', e => { e.preventDefault(); uploadZone.classList.add('dragover'); });
uploadZone.addEventListener('dragleave', () => uploadZone.classList.remove('dragover'));
uploadZone.addEventListener('drop', e => {
  e.preventDefault();
  uploadZone.classList.remove('dragover');
  addFiles(e.dataTransfer.files);
});

function renderPreviews() {
  $('photo-previews').innerHTML = photos.map((p, i) => `
    <div class="photo-thumb">
      <img src="${p.dataUrl}" alt="${esc(p.name)}">
      <button type="button" onclick="removePhoto(${i})" aria-label="${T.removePhoto}">✕</button>
    </div>`).join('');
}
function removePhoto(i) { photos.splice(i, 1); renderPreviews(); }

// ─── RESUMEN ───
const optionText = id => { const el = $(id); return el && el.value ? el.options[el.selectedIndex].text : '—'; };

function buildSummary() {
  const serviceNames = [...document.querySelectorAll('#service-grid input:checked')]
    .map(c => c.closest('.service-option').querySelector('.service-name-opt').textContent).join(', ') || '—';
  const roomList = rooms.map(r => `${r.name ? T.rooms[r.name] : T.room} (${r.l || '?'}×${r.w || '?'})`).join(', ') || '—';
  const items = [
    [T.sum.name, `${val('s1-fname')} ${val('s1-lname')}`],
    [T.sum.phone, val('s1-phone')],
    [T.sum.address, val('s1-address')],
    [T.sum.propType, optionText('s1-proptype')],
    [T.sum.services, serviceNames],
    [T.sum.current, optionText('s2-current')],
    [T.sum.timeline, optionText('s2-timeline')],
    [T.sum.sqft, $('sqft-display').textContent],
    [T.sum.rooms, roomList],
    [T.sum.photos, fill(T.photosCount, { n: photos.length })],
  ];
  $('summary-grid').innerHTML = items.map(([k, v]) =>
    `<div class="summary-item"><strong>${k}</strong><span>${esc(v)}</span></div>`).join('');
}

// ─── ENVIAR ───
async function submitForm() {
  const btn = $('submit-btn');
  btn.disabled = true;
  $('submit-spinner').style.display = 'block';
  $('submit-label').textContent = T.sending;

  const name = `${val('s1-fname')} ${val('s1-lname')}`;
  const roomDetails = rooms.map(r => `${r.name || 'Room'}: ${r.l || '?'} x ${r.w || '?'} ft`).join('\n');
  const language = LANG === 'es' ? 'SPANISH — reply in Spanish' : 'English';

  const payload = {
    apiKey: STATICFORMS_KEY,
    subject: `New Estimate Request — ORM Flooring — ${name}${LANG === 'es' ? ' (ES)' : ''}`,
    name,
    email: val('s1-email') || 'not provided',
    phone: val('s1-phone'),
    message: `
ESTIMATE REQUEST — ORM FLOORING & SERVICES LLC
==============================================
Language: ${language}

CONTACT INFO
Name: ${name}
Phone: ${val('s1-phone')}
Email: ${val('s1-email') || 'not provided'}
Address: ${val('s1-address')}
Property Type: ${val('s1-proptype')}
Preferred Contact: ${val('s1-contact-pref') || 'No preference'}

SERVICES REQUESTED
${selectedServices().join(', ') || 'Not specified'}

Current Flooring: ${val('s2-current') || 'Not specified'}
Timeline: ${val('s2-timeline') || 'Not specified'}

MEASUREMENTS
${roomDetails || 'No rooms added'}
Total Estimated Sq Ft: ${totalSqft()}

Notes: ${val('s3-notes') || 'None'}

PHOTOS
${photos.length ? `${photos.length} photo(s) selected — NOT attached to this email. The customer was asked to send them by WhatsApp.` : 'None'}

Additional Notes: ${val('s4-notes') || 'None'}
Final Notes: ${val('s5-final') || 'None'}`.trim(),
  };

  try {
    const res = await fetch('https://api.staticforms.xyz/submit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!data.success) throw new Error('Submission failed');
    showSuccess(val('s1-fname'), name);
  } catch (err) {
    alert(T.error);
    btn.disabled = false;
    $('submit-spinner').style.display = 'none';
    $('submit-label').textContent = T.send;
  }
}

function showSuccess(firstName, fullName) {
  const waPhotos = `${WHATSAPP}?text=${encodeURIComponent(fill(T.waPhotosMsg, { name: fullName }))}`;
  document.querySelector('.estimate-wrap').innerHTML = `
    <div class="success-screen visible" role="status">
      <div class="success-circle" aria-hidden="true">🎉</div>
      <h2>${T.doneTitle}</h2>
      <p>${fill(T.doneText, { name: esc(firstName) })}</p>
      ${photos.length ? `<p><strong>${fill(T.donePhotos, { n: photos.length })}</strong></p>` : ''}
      <p>${T.doneQuestions}</p>
      <div class="success-actions">
        ${photos.length ? `<a href="${waPhotos}" target="_blank" rel="noopener" class="btn-wa-success">${T.sendPhotos}</a>` : ''}
        <a href="tel:+13859557472" class="btn-call">${T.call}</a>
        ${photos.length ? '' : `<a href="${WHATSAPP}" target="_blank" rel="noopener" class="btn-wa-success">${T.whatsapp}</a>`}
      </div>
    </div>`;
  $('steps-bar').style.display = 'none';
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

// ─── INICIO ───
addRoom();

// Preseleccionar servicio desde la URL: /estimate.html?service=hardwood
(function preselectService() {
  const map = { hardwood: 'Hardwood', lvp: 'LVP / Luxury Vinyl Plank', laminate: 'Laminate', carpet: 'Carpet' };
  const wanted = map[new URLSearchParams(location.search).get('service')];
  const cb = wanted && document.querySelector(`.service-option input[value="${wanted}"]`);
  if (cb && !cb.checked) {
    cb.checked = true;
    cb.closest('.service-option').classList.add('selected');
  }
})();
