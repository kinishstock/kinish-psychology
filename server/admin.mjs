// Административные маршруты: CRM клиентов, заметки консультаций, записи. Доступ только роли admin.
// Каждое действие пишется в audit_log без содержимого заметок и контактов.
import { HttpError, readJsonBody } from './security.mjs';
import { encryptNote, decryptNote } from './notes-crypto.mjs';
import { getProduct, getPublishedProduct, listAllProducts, createProduct, updateProduct, deleteProduct } from './products.mjs';

const BOOKING_NEXT = {
  requested: ['confirmed', 'cancelled'],
  confirmed: ['completed', 'cancelled'],
  completed: [],
  cancelled: [],
};

export function registerAdminRoutes(route, ctx, requireUser) {
  const admin = async (req) => {
    const user = await requireUser(ctx, req);
    if (user.role !== 'admin') throw new HttpError(403, 'forbidden');
    return user;
  };

  route('GET', '/api/admin/customers', async (req) => {
    const actor = await admin(req);
    const q = new URL(req.url, 'http://localhost').searchParams.get('q') || '';
    if (q.length > 100) throw new HttpError(400, 'query_too_long');
    const limit = Math.min(Number(new URL(req.url, 'http://localhost').searchParams.get('limit')) || 50, 100);
    const rows = ctx.db.prepare(`
      SELECT id, email, name, phone, disabled, created_at FROM users
      WHERE role = 'client' AND (? = '' OR instr(lower(email), lower(?)) > 0 OR instr(lower(name), lower(?)) > 0)
      ORDER BY id DESC LIMIT ?
    `).all(q, q, q, limit);
    audit(ctx, actor.id, 'list_customers', `query_length:${q.length}`);
    return { status: 200, body: { customers: rows.map(customerRow) } };
  });

  route('GET', '/api/admin/customers/:id', async (req, params) => {
    const actor = await admin(req);
    const customer = findClient(ctx, params.id);
    const bookings = ctx.db.prepare('SELECT * FROM bookings WHERE user_id = ? ORDER BY scheduled_at').all(customer.id);
    const notes = ctx.db.prepare('SELECT id, body, created_at FROM crm_notes WHERE user_id = ? ORDER BY id DESC').all(customer.id);
    const readable = (stored) => {
      if (!ctx.notesKey) return '[ключ шифрования не задан]';
      try {
        return decryptNote(ctx.notesKey, stored);
      } catch {
        return '[не удалось расшифровать]';
      }
    };
    const access = ctx.db.prepare('SELECT product_id, source, granted_at, revoked_at FROM access_grants WHERE user_id = ?').all(customer.id);
    const consents = ctx.db.prepare('SELECT consent_type, status, text_version, language, recorded_at FROM consents WHERE user_id = ? ORDER BY id').all(customer.id);
    audit(ctx, actor.id, 'view_customer', `user:${customer.id}`);
    return {
      status: 200,
      body: {
        customer: customerRow(customer),
        bookings: bookings.map(bookingRow),
        notes: notes.map((n) => ({ id: n.id, body: readable(n.body), createdAt: n.created_at })),
        access: access.map((a) => ({ productId: a.product_id, source: a.source, grantedAt: a.granted_at, revokedAt: a.revoked_at })),
        consents: consents.map((c) => ({ type: c.consent_type, status: c.status, textVersion: c.text_version, language: c.language, recordedAt: c.recorded_at })),
      },
    };
  });

  route('PATCH', '/api/admin/customers/:id', async (req, params) => {
    const actor = await admin(req);
    const customer = findClient(ctx, params.id);
    const body = await readJsonBody(req, ctx.config.bodyLimitBytes);
    const name = body.name === undefined ? customer.name : limitedText(body.name, 100, 'invalid_name');
    const phone = body.phone === undefined ? customer.phone : limitedText(body.phone, 30, 'invalid_phone');
    ctx.db.prepare('UPDATE users SET name = ?, phone = ?, updated_at = ? WHERE id = ?').run(name, phone, ctx.now().toISOString(), customer.id);
    audit(ctx, actor.id, 'update_customer', `user:${customer.id}`);
    return { status: 200, body: { customer: customerRow({ ...customer, name, phone }) } };
  });

  route('POST', '/api/admin/customers/:id/notes', async (req, params) => {
    const actor = await admin(req);
    const customer = findClient(ctx, params.id);
    const body = await readJsonBody(req, ctx.config.bodyLimitBytes);
    const noteText = limitedText(body.body, 5000, 'invalid_note');
    if (!noteText) throw new HttpError(400, 'note_required');
    // Без ключа заметку не сохраняем в открытом виде.
    if (!ctx.notesKey) throw new HttpError(503, 'notes_unavailable');
    const info = ctx.db.prepare('INSERT INTO crm_notes (user_id, author_id, body, created_at) VALUES (?, ?, ?, ?)')
      .run(customer.id, actor.id, encryptNote(ctx.notesKey, noteText), ctx.now().toISOString());
    audit(ctx, actor.id, 'add_note', `user:${customer.id}`);
    return { status: 201, body: { note: { id: Number(info.lastInsertRowid) } } };
  });

  // Удаление клиента необратимо. Требуется явное подтверждение и только для роли client.
  route('DELETE', '/api/admin/customers/:id', async (req, params) => {
    const actor = await admin(req);
    const customer = findClient(ctx, params.id);
    const body = await readJsonBody(req, ctx.config.bodyLimitBytes);
    if (body.confirm !== 'DELETE') throw new HttpError(400, 'confirmation_required');
    // Заказы и согласия остаются: миграция 6 отвязывает их от клиента (user_id = NULL), а не удаляет.
    // Срок их хранения юрист ещё не утвердил, поэтому автоматического удаления и обезличивания нет.
    // Заявки с сайта не привязаны к аккаунту по ключу: удаляем по совпадению email. Всё в одной транзакции.
    ctx.db.exec('BEGIN IMMEDIATE');
    try {
      ctx.db.prepare('DELETE FROM contact_requests WHERE lower(email) = lower(?)').run(customer.email);
      ctx.db.prepare('DELETE FROM users WHERE id = ? AND role = ?').run(customer.id, 'client');
      ctx.db.exec('COMMIT');
    } catch (error) {
      ctx.db.exec('ROLLBACK');
      throw error;
    }
    audit(ctx, actor.id, 'delete_customer', `user:${customer.id}`);
    return { status: 200, body: { ok: true } };
  });

  route('GET', '/api/admin/bookings', async (req) => {
    const actor = await admin(req);
    const status = new URL(req.url, 'http://localhost').searchParams.get('status');
    const rows = status
      ? ctx.db.prepare('SELECT * FROM bookings WHERE status = ? ORDER BY scheduled_at LIMIT 200').all(status)
      : ctx.db.prepare('SELECT * FROM bookings ORDER BY scheduled_at LIMIT 200').all();
    audit(ctx, actor.id, 'list_bookings', `status:${status || 'all'}`);
    return { status: 200, body: { bookings: rows.map(bookingRow) } };
  });

  route('PATCH', '/api/admin/bookings/:id', async (req, params) => {
    const actor = await admin(req);
    const row = ctx.db.prepare('SELECT * FROM bookings WHERE id = ?').get(Number(params.id));
    if (!row) throw new HttpError(404, 'not_found');
    const body = await readJsonBody(req, ctx.config.bodyLimitBytes);
    if (!BOOKING_NEXT[row.status]?.includes(body.status)) throw new HttpError(409, 'invalid_transition', { from: row.status });
    ctx.db.prepare('UPDATE bookings SET status = ?, updated_at = ? WHERE id = ?').run(body.status, ctx.now().toISOString(), row.id);
    audit(ctx, actor.id, 'update_booking', `booking:${row.id}`);
    return { status: 200, body: { booking: bookingRow({ ...row, status: body.status }) } };
  });

  // Заказы: только статусы и суммы. Оплаты через этот API не меняются: платёжного провайдера пока нет.
  route('GET', '/api/admin/orders', async (req) => {
    const actor = await admin(req);
    const status = new URL(req.url, 'http://localhost').searchParams.get('status');
    if (status && !['not_paid', 'paid', 'failed', 'refunded'].includes(status)) throw new HttpError(400, 'invalid_status');
    const rows = ctx.db.prepare(`
      SELECT orders.*, users.email AS customer_email FROM orders LEFT JOIN users ON users.id = orders.user_id
      WHERE (? IS NULL OR orders.payment_status = ?) ORDER BY orders.id DESC LIMIT 200
    `).all(status, status);
    audit(ctx, actor.id, 'list_orders', `status:${status || 'all'}`);
    return { status: 200, body: { orders: rows.map((o) => ({
      id: o.id, customerId: o.user_id, customerEmail: o.customer_email, productId: o.product_id,
      productTitle: getProduct(ctx.db, o.product_id)?.title ?? o.product_id, amount: o.amount, currency: o.currency,
      paymentStatus: o.payment_status, createdAt: o.created_at,
    })) } };
  });

  route('GET', '/api/admin/catalog', async (req) => {
    await admin(req);
    return { status: 200, body: { products: listAllProducts(ctx.db) } };
  });

  // Доступ выдаётся вручную только к бесплатным материалам. Платный доступ появляется только после подтверждённой оплаты.
  route('POST', '/api/admin/access', async (req) => {
    const actor = await admin(req);
    const body = await readJsonBody(req, ctx.config.bodyLimitBytes);
    const customer = findClient(ctx, body.userId);
    const product = getPublishedProduct(ctx.db, typeof body.productId === 'string' ? body.productId : '');
    if (!product || product.type === 'consultation') throw new HttpError(404, 'not_found');
    if (product.price !== 0) throw new HttpError(409, 'paid_access_requires_payment');
    ctx.db.prepare(`INSERT INTO access_grants (user_id, product_id, source, granted_at) VALUES (?, ?, 'free', ?)
      ON CONFLICT (user_id, product_id) DO UPDATE SET revoked_at = NULL, granted_at = excluded.granted_at, source = 'free'`)
      .run(customer.id, product.id, ctx.now().toISOString());
    audit(ctx, actor.id, 'grant_access', `user:${customer.id} product:${product.id}`);
    return { status: 201, body: { granted: true } };
  });

  route('DELETE', '/api/admin/access/:userId/:productId', async (req, params) => {
    const actor = await admin(req);
    const customer = findClient(ctx, params.userId);
    const result = ctx.db.prepare('UPDATE access_grants SET revoked_at = ? WHERE user_id = ? AND product_id = ? AND revoked_at IS NULL')
      .run(ctx.now().toISOString(), customer.id, params.productId);
    if (!result.changes) throw new HttpError(404, 'not_found');
    audit(ctx, actor.id, 'revoke_access', `user:${customer.id} product:${params.productId}`);
    return { status: 200, body: { ok: true } };
  });

  // Управление продуктами: создание, правки, публикация. Удаление только для продуктов без заказов и доступа.
  route('POST', '/api/admin/products', async (req) => {
    const actor = await admin(req);
    const body = await readJsonBody(req, ctx.config.bodyLimitBytes);
    const product = createProduct(ctx.db, body, ctx.now());
    audit(ctx, actor.id, 'create_product', `product:${product.id}`);
    return { status: 201, body: { product } };
  });

  route('PATCH', '/api/admin/products/:productId', async (req, params) => {
    const actor = await admin(req);
    const body = await readJsonBody(req, ctx.config.bodyLimitBytes);
    const product = updateProduct(ctx.db, params.productId, body, ctx.now());
    audit(ctx, actor.id, 'update_product', `product:${product.id}`);
    return { status: 200, body: { product } };
  });

  route('DELETE', '/api/admin/products/:productId', async (req, params) => {
    const actor = await admin(req);
    const body = await readJsonBody(req, ctx.config.bodyLimitBytes);
    if (body.confirm !== 'DELETE') throw new HttpError(400, 'confirmation_required');
    deleteProduct(ctx.db, params.productId);
    audit(ctx, actor.id, 'delete_product', `product:${params.productId}`);
    return { status: 200, body: { ok: true } };
  });

  route('GET', '/api/admin/audit', async (req) => {
    await admin(req);
    const rows = ctx.db.prepare('SELECT id, actor_id, action, target, created_at FROM audit_log ORDER BY id DESC LIMIT 100').all();
    return { status: 200, body: { entries: rows.map((r) => ({ id: r.id, actorId: r.actor_id, action: r.action, target: r.target, createdAt: r.created_at })) } };
  });
}

function findClient(ctx, rawId) {
  const row = ctx.db.prepare(`SELECT * FROM users WHERE id = ? AND role = 'client'`).get(Number(rawId));
  if (!row) throw new HttpError(404, 'not_found');
  return row;
}

function limitedText(value, max, code) {
  if (typeof value !== 'string' || value.length > max) throw new HttpError(400, code);
  return value.trim();
}

function audit(ctx, actorId, action, target) {
  ctx.db.prepare('INSERT INTO audit_log (actor_id, action, target, created_at) VALUES (?, ?, ?, ?)')
    .run(actorId, action, target, ctx.now().toISOString());
}

function customerRow(row) {
  return { id: row.id, email: row.email, name: row.name, phone: row.phone, disabled: Boolean(row.disabled), createdAt: row.created_at };
}

function bookingRow(row) {
  return { id: row.id, customerId: row.user_id, serviceId: row.service_id, scheduledAt: row.scheduled_at, status: row.status, createdAt: row.created_at };
}
