// estimate.html — lógica de la página (movida desde el HTML)
// ─── STATE ───
let currentStep = 1;
const totalSteps = 5;
let rooms = [];
let photos = [];
let roomCounter = 0;

// ─── STEP NAVIGATION ───
function goStep(n) {
  if (n > currentStep && !validateStep(currentStep)) return;
  document.getElementById('panel-' + currentStep).classList.remove('active');
  currentStep = n;
  document.getElementById('panel-' + currentStep).classList.add('active');
  updateStepBar();
  if (n === 5) buildSummary();
  window.scrollTo({top: document.querySelector('.steps-bar').offsetTop - 80, behavior:'smooth'});
}

function updateStepBar() {
  for (let i = 1; i <= totalSteps; i++) {
    const num = document.getElementById('snum-' + i);
    const lbl = document.getElementById('slabel-' + i);
    num.className = 'step-num';
    lbl.className = 'step-label';
    if (i < currentStep) { num.className += ' done'; num.textContent = '✓'; }
    else if (i === currentStep) { num.className += ' active'; num.textContent = i; lbl.className += ' active'; }
    else { num.textContent = i; }
  }
}

// ─── VALIDATION ───
function validateStep(step) {
  let valid = true;
  const req = (id) => {
    const el = document.getElementById(id);
    if (!el) return true;
    const val = el.value.trim();
    if (!val) { el.classList.add('error'); valid = false; }
    else el.classList.remove('error');
    return !!val;
  };
  if (step === 1) { req('s1-fname'); req('s1-lname'); req('s1-phone'); req('s1-address'); req('s1-proptype'); }
  if (step === 2) {
    const checked = document.querySelectorAll('#service-grid input:checked');
    if (checked.length === 0) { alert('Please select at least one service.'); valid = false; }
  }
  if (step === 3) {
    if (rooms.length === 0) { alert('Please add at least one room.'); valid = false; }
  }
  return valid;
}

// ─── ROOM BUILDER ───
function addRoom() {
  roomCounter++;
  const id = roomCounter;
  rooms.push({id, name:'', w:'', l:'', unit:'ft'});
  renderRooms();
}

function removeRoom(id) {
  rooms = rooms.filter(r => r.id !== id);
  renderRooms();
  calcTotal();
}

function renderRooms() {
  const builder = document.getElementById('room-builder');
  if (rooms.length === 0) { builder.innerHTML = ''; calcTotal(); return; }
  builder.innerHTML = rooms.map(r => `
    <div class="room-entry" data-id="${r.id}">
      <div class="form-group">
        <label>Room / Area</label>
        <select onchange="updateRoom(${r.id},'name',this.value)">
          <option value="">Select room</option>
          ${['Living Room','Bedroom','Master Bedroom','Kitchen','Hallway','Dining Room','Bathroom','Stairs','Office','Basement','Whole House','Other'].map(opt=>`<option${r.name===opt?' selected':''}>${opt}</option>`).join('')}
        </select>
      </div>
      <div class="form-group">
        <label>Length (ft)</label>
        <input type="number" min="1" placeholder="e.g. 15" value="${r.l}" onchange="updateRoom(${r.id},'l',this.value)">
      </div>
      <div class="form-group">
        <label>Width (ft)</label>
        <input type="number" min="1" placeholder="e.g. 12" value="${r.w}" onchange="updateRoom(${r.id},'w',this.value)">
      </div>
      <button class="remove-room" onclick="removeRoom(${r.id})" title="Remove">✕</button>
    </div>
  `).join('');
}

function updateRoom(id, field, val) {
  const r = rooms.find(r => r.id === id);
  if (r) { r[field] = val; calcTotal(); }
}

function calcTotal() {
  const total = rooms.reduce((sum, r) => {
    const area = (parseFloat(r.l)||0) * (parseFloat(r.w)||0);
    return sum + area;
  }, 0);
  document.getElementById('sqft-display').textContent = Math.round(total).toLocaleString() + ' sq ft';
}

// ─── SERVICE OPTIONS ───
document.querySelectorAll('.service-option').forEach(opt => {
  opt.addEventListener('click', function() {
    const cb = this.querySelector('input[type="checkbox"]');
    cb.checked = !cb.checked;
    this.classList.toggle('selected', cb.checked);
  });
});

// ─── PHOTO UPLOAD ───
document.getElementById('photo-input').addEventListener('change', function() {
  Array.from(this.files).forEach(file => {
    const reader = new FileReader();
    reader.onload = e => {
      photos.push({name: file.name, dataUrl: e.target.result});
      renderPreviews();
    };
    reader.readAsDataURL(file);
  });
});

const uploadZone = document.getElementById('upload-zone');
uploadZone.addEventListener('dragover', e => { e.preventDefault(); uploadZone.classList.add('dragover'); });
uploadZone.addEventListener('dragleave', () => uploadZone.classList.remove('dragover'));
uploadZone.addEventListener('drop', e => {
  e.preventDefault();
  uploadZone.classList.remove('dragover');
  Array.from(e.dataTransfer.files).filter(f=>f.type.startsWith('image/')).forEach(file => {
    const reader = new FileReader();
    reader.onload = ev => { photos.push({name:file.name, dataUrl:ev.target.result}); renderPreviews(); };
    reader.readAsDataURL(file);
  });
});

function renderPreviews() {
  document.getElementById('photo-previews').innerHTML = photos.map((p,i) => `
    <div class="photo-thumb">
      <img src="${p.dataUrl}" alt="${p.name}">
      <button onclick="removePhoto(${i})">✕</button>
    </div>
  `).join('');
}
function removePhoto(i) { photos.splice(i,1); renderPreviews(); }

// ─── SUMMARY ───
function buildSummary() {
  const services = [...document.querySelectorAll('#service-grid input:checked')].map(c=>c.value).join(', ') || '—';
  const sqft = document.getElementById('sqft-display').textContent;
  const roomList = rooms.map(r=>`${r.name||'Room'} (${r.l||'?'}×${r.w||'?'} ft)`).join(', ') || '—';
  const grid = document.getElementById('summary-grid');
  const items = [
    ['Name', `${document.getElementById('s1-fname').value} ${document.getElementById('s1-lname').value}`],
    ['Phone', document.getElementById('s1-phone').value],
    ['Address', document.getElementById('s1-address').value],
    ['Property Type', document.getElementById('s1-proptype').value],
    ['Services', services],
    ['Current Flooring', document.getElementById('s2-current').value || '—'],
    ['Timeline', document.getElementById('s2-timeline').value || '—'],
    ['Total Sq Ft', sqft],
    ['Rooms', roomList],
    ['Photos', photos.length + ' attached'],
  ];
  grid.innerHTML = items.map(([k,v])=>`
    <div class="summary-item"><strong>${k}</strong><span>${v}</span></div>
  `).join('');
}

// ─── SUBMIT ───
async function submitForm() {
  const btn = document.getElementById('submit-btn');
  const spinner = document.getElementById('submit-spinner');
  const label = document.getElementById('submit-label');
  btn.disabled = true;
  spinner.style.display = 'block';
  label.textContent = 'Sending...';

  const services = [...document.querySelectorAll('#service-grid input:checked')].map(c=>c.value).join(', ');
  const roomDetails = rooms.map(r=>`${r.name||'Room'}: ${r.l||'?'} x ${r.w||'?'} ft`).join('\n');
  const sqft = document.getElementById('sqft-display').textContent;

  const payload = {
    apiKey: 'sf_5d5fb898042349e78402628a',
    subject: `New Estimate Request — ORM Flooring — ${document.getElementById('s1-fname').value} ${document.getElementById('s1-lname').value}`,
    name: `${document.getElementById('s1-fname').value} ${document.getElementById('s1-lname').value}`,
    email: document.getElementById('s1-email').value || 'not provided',
    phone: document.getElementById('s1-phone').value,
    message: `
ESTIMATE REQUEST — ORM FLOORING & SERVICES LLC
==============================================
CONTACT INFO
Name: ${document.getElementById('s1-fname').value} ${document.getElementById('s1-lname').value}
Phone: ${document.getElementById('s1-phone').value}
Email: ${document.getElementById('s1-email').value || 'not provided'}
Address: ${document.getElementById('s1-address').value}
Property Type: ${document.getElementById('s1-proptype').value}
Preferred Contact: ${document.getElementById('s1-contact-pref').value || 'No preference'}

SERVICES REQUESTED
${services || 'Not specified'}

Current Flooring: ${document.getElementById('s2-current').value || 'Not specified'}
Timeline: ${document.getElementById('s2-timeline').value || 'Not specified'}

MEASUREMENTS
${roomDetails || 'No rooms added'}
Total Estimated Sq Ft: ${sqft}

Notes: ${document.getElementById('s3-notes').value || 'None'}

PHOTOS
${photos.length} photo(s) attached

Additional Notes: ${document.getElementById('s4-notes').value || 'None'}
Final Notes: ${document.getElementById('s5-final').value || 'None'}
    `.trim()
  };

  try {
    const res = await fetch('https://api.staticforms.xyz/submit', {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    if (data.success) {
      document.querySelector('.estimate-wrap').innerHTML = '';
      document.getElementById('success-screen') && document.getElementById('success-screen').remove();
      document.querySelector('.estimate-wrap').innerHTML = `
        <div class="success-screen visible">
          <div class="success-circle">🎉</div>
          <h2>Estimate Request Sent!</h2>
          <p>Thank you, ${document.getElementById('s1-fname') ? document.getElementById('s1-fname').value : ''}! We received your request and will get back to you within 24 hours — usually same day.<br><br>Questions? Call or text us directly.</p>
          <div class="success-actions">
            <a href="tel:+13859557472" class="btn-call">📞 Call (385) 955-7472</a>
            <a href="https://wa.me/13859557472" target="_blank" class="btn-wa">💬 WhatsApp</a>
          </div>
        </div>`;
      document.querySelector('.steps-bar').style.display = 'none';
      window.scrollTo({top:0,behavior:'smooth'});
    } else {
      throw new Error('Submission failed');
    }
  } catch(err) {
    alert('Something went wrong. Please call us directly at (385) 955-7472 or send a WhatsApp message.');
    btn.disabled = false;
    spinner.style.display = 'none';
    label.textContent = '🚀 Send My Estimate Request';
  }
}

// ─── INIT — add first room automatically ───
addRoom();

// ─── PRESELECCIONAR SERVICIO DESDE LA URL ───
// Ej: /estimate.html?service=hardwood (los botones "Get a price" del inicio usan esto)
(function preselectService() {
  const map = { hardwood: 'Hardwood', lvp: 'LVP / Luxury Vinyl Plank', laminate: 'Laminate', carpet: 'Carpet' };
  const wanted = map[new URLSearchParams(location.search).get('service')];
  if (!wanted) return;
  const cb = document.querySelector(`.service-option input[value="${wanted}"]`);
  if (cb && !cb.checked) {
    cb.checked = true;
    cb.closest('.service-option').classList.add('selected');
  }
})();
