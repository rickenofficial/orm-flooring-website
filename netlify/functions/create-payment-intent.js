// Crea un PaymentIntent de Stripe para depósitos y saldos (payments.html).
// La clave secreta vive en Netlify → Site settings → Environment variables (STRIPE_SECRET_KEY).
const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);

const MIN_CENTS = 100;                                              // $1.00
const MAX_CENTS = Number(process.env.MAX_PAYMENT_CENTS) || 10000000; // $100,000 por defecto
const json = (statusCode, body) => ({
  statusCode,
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
});

exports.handler = async (event) => {
  if (event.httpMethod !== 'POST') return json(405, { error: 'Method Not Allowed' });

  let data;
  try {
    data = JSON.parse(event.body || '{}');
  } catch {
    return json(400, { error: 'Invalid request' });
  }

  const amount = Number(data.amount);
  if (!Number.isInteger(amount) || amount < MIN_CENTS || amount > MAX_CENTS) {
    return json(400, { error: 'Invalid amount' });
  }

  const email = typeof data.receipt_email === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.receipt_email)
    ? data.receipt_email
    : undefined;

  try {
    const paymentIntent = await stripe.paymentIntents.create({
      amount,
      currency: 'usd', // el sitio solo cobra en dólares
      description: String(data.description || 'ORM Flooring Payment').slice(0, 500),
      receipt_email: email,
      automatic_payment_methods: { enabled: true },
    });
    return json(200, { clientSecret: paymentIntent.client_secret });
  } catch (err) {
    console.error('Stripe error:', err.message);
    return json(500, { error: 'Payment could not be started. Please try again or call us.' });
  }
};
