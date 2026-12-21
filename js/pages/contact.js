// contact.html — formulario de contacto (envío por StaticForms).
const T = JSON.parse(document.getElementById('page-text').textContent);
const LANG = document.documentElement.lang;
const STATICFORMS_KEY = 'sf_5d5fb898042349e78402628a';

const form = document.getElementById('contactForm');
const btn = document.getElementById('submitBtn');
const okAlert = document.getElementById('successAlert');
const errAlert = document.getElementById('errorAlert');

document.querySelectorAll('.checkbox-label input').forEach(cb => {
  cb.addEventListener('change', () => cb.closest('.checkbox-label').classList.toggle('checked', cb.checked));
});

form.addEventListener('submit', async e => {
  e.preventDefault();
  btn.disabled = true;
  btn.textContent = T.sending;
  okAlert.hidden = true;
  errAlert.hidden = true;

  const fd = new FormData(form);
  const services = fd.getAll('service').join(', ');
  const payload = {
    apiKey: STATICFORMS_KEY,
    subject: `New Contact — ORM Flooring${LANG === 'es' ? ' (ES)' : ''}`,
    name: `${fd.get('first_name')} ${fd.get('last_name')}`,
    email: fd.get('email') || 'not provided',
    phone: fd.get('phone'),
    message: [
      `Language: ${LANG === 'es' ? 'SPANISH — reply in Spanish' : 'English'}`,
      `Phone: ${fd.get('phone')}`,
      `City: ${fd.get('city')}`,
      `Services: ${services || 'Not specified'}`,
      `Message: ${fd.get('message') || ''}`,
    ].join('\n'),
  };

  try {
    const res = await fetch('https://api.staticforms.xyz/submit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const r = await res.json();
    if (!r.success) throw new Error('Submission failed');
    okAlert.hidden = false;
    form.reset();
    document.querySelectorAll('.checkbox-label').forEach(l => l.classList.remove('checked'));
  } catch (err) {
    errAlert.hidden = false;
  }
  btn.disabled = false;
  btn.textContent = T.send;
});
