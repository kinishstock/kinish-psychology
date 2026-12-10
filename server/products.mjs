// Продукты в базе. Публикация и цена меняются администратором. Заказ и доступ проверяют только опубликованные продукты.
import { CATALOG, BASE_CURRENCY, RETIRED_PRODUCTS } from './catalog.mjs';
import { HttpError } from './security.mjs';

const TYPES = ['video_lesson', 'consultation'];
const ID = /^[a-z0-9-]{3,60}$/;
const MAX_PRICE = 10000000;

// Начальное заполнение из каталога. Уже существующие продукты не перезаписываются: правки администратора сохраняются.
export function seedProducts(db, now) {
  const stamp = now.toISOString();
  const insert = db.prepare(`INSERT OR IGNORE INTO products (id, type, title, description, price, currency, published, created_at, updated_at)
    VALUES (?, ?, ?, '', ?, ?, 1, ?, ?)`);
  for (const product of CATALOG) {
    insert.run(product.id, product.type, product.title, product.price, BASE_CURRENCY, stamp, stamp);
  }
  // Снятые с продажи курсы: не удаляем (заказы и доступы ссылаются на них), а скрываем.
  for (const id of RETIRED_PRODUCTS) db.prepare('UPDATE products SET published = 0, updated_at = ? WHERE id = ?').run(stamp, id);
}

function dto(row) {
  return {
    id: row.id,
    type: row.type,
    title: row.title,
    description: row.description,
    price: row.price,
    currency: row.currency,
    published: Boolean(row.published),
  };
}

// Публичная выдача: только опубликованные, без внутренних полей.
export function listPublicProducts(db) {
  return db.prepare('SELECT * FROM products WHERE published = 1 ORDER BY rowid').all().map(dto);
}

export function listAllProducts(db) {
  return db.prepare('SELECT * FROM products ORDER BY rowid').all().map(dto);
}

export function getProduct(db, id) {
  const row = db.prepare('SELECT * FROM products WHERE id = ?').get(String(id ?? ''));
  return row ? dto(row) : null;
}

// Для заказа и доступа: продукт должен быть опубликован.
export function getPublishedProduct(db, id) {
  const product = getProduct(db, id);
  return product && product.published ? product : null;
}

function checkTitle(value) {
  if (typeof value !== 'string' || !value.trim() || value.length > 200) throw new HttpError(400, 'invalid_title');
  return value.trim();
}

function checkDescription(value) {
  if (value === undefined) return undefined;
  if (typeof value !== 'string' || value.length > 4000) throw new HttpError(400, 'invalid_description');
  return value.trim();
}

// Цена: null — не продаётся, 0 — бесплатно, целое число в базовой валюте — платно.
function checkPrice(value) {
  if (value === null) return null;
  if (!Number.isInteger(value) || value < 0 || value > MAX_PRICE) throw new HttpError(400, 'invalid_price');
  return value;
}

export function createProduct(db, input, now) {
  if (typeof input.id !== 'string' || !ID.test(input.id)) throw new HttpError(400, 'invalid_id');
  if (!TYPES.includes(input.type)) throw new HttpError(400, 'invalid_type');
  if (getProduct(db, input.id)) throw new HttpError(409, 'id_taken');
  const title = checkTitle(input.title);
  const description = checkDescription(input.description) ?? '';
  const price = input.price === undefined ? null : checkPrice(input.price);
  const stamp = now.toISOString();
  db.prepare(`INSERT INTO products (id, type, title, description, price, currency, published, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(input.id, input.type, title, description, price, BASE_CURRENCY, input.published === true ? 1 : 0, stamp, stamp);
  return getProduct(db, input.id);
}

// Редактирование: id и тип не меняются. Цена меняется только для новых заказов.
export function updateProduct(db, id, input, now) {
  const current = getProduct(db, id);
  if (!current) throw new HttpError(404, 'not_found');
  const next = {
    title: input.title === undefined ? current.title : checkTitle(input.title),
    description: checkDescription(input.description) ?? current.description,
    price: input.price === undefined ? current.price : checkPrice(input.price),
    published: input.published === undefined ? current.published : input.published === true,
  };
  db.prepare('UPDATE products SET title = ?, description = ?, price = ?, published = ?, updated_at = ? WHERE id = ?')
    .run(next.title, next.description, next.price, next.published ? 1 : 0, now.toISOString(), current.id);
  return getProduct(db, current.id);
}

// Удалить можно только продукт без заказов, доступов и прогресса. Иначе — снять с публикации.
export function deleteProduct(db, id) {
  const current = getProduct(db, id);
  if (!current) throw new HttpError(404, 'not_found');
  const used = db.prepare(`SELECT
      (SELECT COUNT(*) FROM orders WHERE product_id = ?) + (SELECT COUNT(*) FROM access_grants WHERE product_id = ?) +
      (SELECT COUNT(*) FROM lesson_progress WHERE product_id = ?) AS n`).get(current.id, current.id, current.id).n;
  if (used > 0) throw new HttpError(409, 'product_in_use');
  db.prepare('DELETE FROM products WHERE id = ?').run(current.id);
}
