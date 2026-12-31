const JSON_HEADERS = { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' };

function json(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: JSON_HEADERS });
}
function securityHeaders(response) {
  const h = new Headers(response.headers);
  h.set('X-Content-Type-Options', 'nosniff');
  h.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  h.set('X-Frame-Options', 'DENY');
  h.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  h.set('Content-Security-Policy', "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; script-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'");
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers: h });
}
function clean(value, max) { return typeof value === 'string' ? value.trim().slice(0, max) : ''; }
function validDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(d.valueOf()) && d.toISOString().slice(0, 10) === value;
}
function validTime(value) { return /^([01]\d|2[0-3]):[0-5]\d$/.test(value); }
async function body(request) {
  const length = Number(request.headers.get('content-length') || 0);
  if (length > 12000) throw new Error('Request is too large.');
  const text = await request.text();
  if (text.length > 12000) throw new Error('Request is too large.');
  try { return text ? JSON.parse(text) : {}; } catch { throw new Error('Invalid JSON.'); }
}
async function digest(value) {
  const bytes = new TextEncoder().encode(value);
  const hash = await crypto.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(hash)].map(b => b.toString(16).padStart(2, '0')).join('');
}
async function route(request, env) {
  const url = new URL(request.url);
  if (request.method === 'GET' && url.pathname === '/api/health') {
    await env.DB.prepare('SELECT 1').first();
    return json({ ok: true, service: 'Bluehouse Clinic', database: 'connected', environment: env.ENVIRONMENT || 'production' });
  }
  if (request.method === 'GET' && url.pathname === '/api/appointment-types') {
    const { results } = await env.DB.prepare('SELECT id,name,description,duration_minutes FROM appointment_types WHERE active=1 ORDER BY name').all();
    return json({ appointmentTypes: results });
  }
  if (request.method === 'GET' && url.pathname === '/api/reviews') {
    const { results } = await env.DB.prepare('SELECT first_name,rating,message,created_at FROM feedback WHERE approved=1 AND consent_to_publish=1 ORDER BY created_at DESC LIMIT 12').all();
    return json({ reviews: results });
  }
  if (request.method === 'POST' && url.pathname === '/api/feedback') {
    let b;
    try { b = await body(request); } catch (e) { return json({ error: e.message }, 400); }
    const firstName = clean(b.firstName, 40);
    const rating = Number(b.rating);
    const message = clean(b.message, 700);
    if (!firstName || !Number.isInteger(rating) || rating < 1 || rating > 5 || message.length < 5) return json({ error: 'Please check your name, rating and message.' }, 400);
    await env.DB.prepare('INSERT INTO feedback (id,first_name,rating,message,consent_to_contact,consent_to_publish,approved) VALUES (?,?,?,?,?,?,0)')
      .bind(crypto.randomUUID(), firstName, rating, message, b.consent ? 1 : 0, b.publishConsent ? 1 : 0).run();
    return json({ ok: true, message: b.publishConsent ? 'Thank you. Your feedback is awaiting clinic review.' : 'Thank you. Your private feedback has been sent to the clinic team.' }, 201);
  }
  if (request.method === 'POST' && url.pathname === '/api/appointments') {
    let b;
    try { b = await body(request); } catch (e) { return json({ error: e.message }, 400); }
    const name = clean(b.name, 90), phone = clean(b.phone, 24), email = clean(b.email, 254);
    const typeId = clean(b.typeId, 80), date = clean(b.date, 10), time = clean(b.time, 5);
    if (name.length < 2 || phone.length < 7 || !/[0-9]/.test(phone) || !/^\S+@\S+\.\S+$/.test(email) || !typeId || !validDate(date) || !validTime(time)) {
      return json({ error: 'Please provide your name, phone, valid email, appointment type, date and time.' }, 400);
    }
    // Booking creation is intentionally disabled until staff authentication, live slot calculation,
    // transactional overlap protection and notification delivery are completed and tested.
    return json({ error: 'Online booking is being prepared. Please contact reception while bookings are unavailable.' }, 503);
  }
  return json({ error: 'Not found.' }, 404);
}
export default {
  async fetch(request, env) {
    let response;
    try { response = await route(request, env); }
    catch (error) {
      console.error('Request failed:', error?.message || 'unknown error');
      response = json({ error: 'The service could not complete that request. Please try again later.' }, 500);
    }
    return securityHeaders(response);
  }
};
