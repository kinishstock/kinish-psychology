// Заявки с сайта: контакты, согласие и предпочтительный слот. Текст обращения сюда не принимается и не хранится.
import { HttpError, readJsonBody } from './security.mjs';

export const INTAKE_LANGS = ['uk', 'ru', 'en', 'fr', 'es', 'pt', 'zh'];
const CHANNELS = ['phone', 'email', 'text', 'voice'];
const STATUSES = ['new', 'contacted', 'closed'];
const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/;
const PHONE = /^\+?[\d\s()-]{7,29}$/;
const VERSION = /^[a-z0-9.-]{1,20}$/;

function text(value, max, code) {
  if (value === undefined || value === null || value === '') return '';
  if (typeof value !== 'string' || value.length > max) throw new HttpError(400, code);
  return value.trim();
}

// Заявка с сайта. Принимает только перечисленные поля: любые другие (например, message) игнорируются.
export async function submitContactRequest(ctx, req, clientIp) {
  const key = `contact|${clientIp(ctx, req)}`;
  if (ctx.contactLimiter.blocked(key)) throw new HttpError(429, 'too_many_attempts');
  ctx.contactLimiter.fail(key);
  const body = await readJsonBody(req, ctx.config.bodyLimitBytes);
  const name = text(body.name, 100, 'invalid_name');
  const phone = text(body.phone, 30, 'invalid_phone');
  const email = text(body.email, 254, 'invalid_email').toLowerCase();
  if (!phone && !email) throw new HttpError(400, 'contact_required');
  if (phone && !PHONE.test(phone)) throw new HttpError(400, 'invalid_phone');
  if (email && !EMAIL.test(email)) throw new HttpError(400, 'invalid_email');
  if (!CHANNELS.includes(body.channel)) throw new HttpError(400, 'invalid_channel');
  const slot = text(body.preferredSlot, 100, 'invalid_slot');
  if (body.consent !== true) throw new HttpError(400, 'consent_required');
  if (typeof body.textVersion !== 'string' || !VERSION.test(body.textVersion)) throw new HttpError(400, 'invalid_text_version');
  if (!INTAKE_LANGS.includes(body.language)) throw new HttpError(400, 'invalid_language');
  const timestamp = ctx.now().toISOString();
  ctx.db.prepare(`INSERT INTO contact_requests (name, phone, email, channel, preferred_slot, consent_version, consent_language, consent_at, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(name, phone, email, body.channel, slot, body.textVersion, body.language, timestamp, timestamp);
  // Ответ не повторяет данные заявки.
  return { status: 201, body: { ok: true } };
}

export function registerIntakeAdminRoutes(route, ctx, admin, clientIp) {
  route('POST', '/api/contact-requests', (req) => submitContactRequest(ctx, req, clientIp));

  route('GET', '/api/admin/contact-requests', async (req) => {
    const actor = await admin(req);
    const status = new URL(req.url, 'http://localhost').searchParams.get('status');
    if (status && !STATUSES.includes(status)) throw new HttpError(400, 'invalid_status');
    const rows = status
      ? ctx.db.prepare('SELECT * FROM contact_requests WHERE status = ? ORDER BY id DESC LIMIT 100').all(status)
      : ctx.db.prepare('SELECT * FROM contact_requests ORDER BY id DESC LIMIT 100').all();
    ctx.db.prepare('INSERT INTO audit_log (actor_id, action, target, created_at) VALUES (?, ?, ?, ?)')
      .run(actor.id, 'list_contact_requests', `status:${status || 'all'}`, ctx.now().toISOString());
    return { status: 200, body: { requests: rows.map(requestRow) } };
  });

  route('PATCH', '/api/admin/contact-requests/:id', async (req, params) => {
    const actor = await admin(req);
    const row = ctx.db.prepare('SELECT * FROM contact_requests WHERE id = ?').get(Number(params.id));
    if (!row) throw new HttpError(404, 'not_found');
    const body = await readJsonBody(req, ctx.config.bodyLimitBytes);
    if (!STATUSES.includes(body.status)) throw new HttpError(400, 'invalid_status');
    ctx.db.prepare('UPDATE contact_requests SET status = ? WHERE id = ?').run(body.status, row.id);
    ctx.db.prepare('INSERT INTO audit_log (actor_id, action, target, created_at) VALUES (?, ?, ?, ?)')
      .run(actor.id, 'update_contact_request', `request:${row.id}`, ctx.now().toISOString());
    return { status: 200, body: { request: requestRow({ ...row, status: body.status }) } };
  });

  route('DELETE', '/api/admin/contact-requests/:id', async (req, params) => {
    const actor = await admin(req);
    const row = ctx.db.prepare('SELECT * FROM contact_requests WHERE id = ?').get(Number(params.id));
    if (!row) throw new HttpError(404, 'not_found');
    const body = await readJsonBody(req, ctx.config.bodyLimitBytes);
    if (body.confirm !== 'DELETE') throw new HttpError(400, 'confirmation_required');
    ctx.db.prepare('DELETE FROM contact_requests WHERE id = ?').run(row.id);
    ctx.db.prepare('INSERT INTO audit_log (actor_id, action, target, created_at) VALUES (?, ?, ?, ?)')
      .run(actor.id, 'delete_contact_request', `request:${row.id}`, ctx.now().toISOString());
    return { status: 200, body: { ok: true } };
  });
}

function requestRow(row) {
  return {
    id: row.id,
    name: row.name,
    phone: row.phone,
    email: row.email,
    channel: row.channel,
    preferredSlot: row.preferred_slot,
    consentVersion: row.consent_version,
    consentLanguage: row.consent_language,
    consentAt: row.consent_at,
    status: row.status,
    createdAt: row.created_at,
  };
}
