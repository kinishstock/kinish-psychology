import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startServer, api, registerClient, makeAdmin } from './helpers/server.mjs';

test('каталог: только опубликованные продукты; снятый с публикации пропадает из выдачи', async () => {
  const srv = await startServer();
  try {
    const admin = await makeAdmin(srv, 'cat-admin@example.test');
    const before = await api(srv, 'GET', '/api/catalog');
    assert.ok(before.body.products.some((p) => p.id === 'inner-value'));
    await api(srv, 'PATCH', '/api/admin/products/inner-value', { cookie: admin.cookie, body: { published: false } });
    const after = await api(srv, 'GET', '/api/catalog');
    assert.equal(after.body.products.some((p) => p.id === 'inner-value'), false);
    const order = await api(srv, 'POST', '/api/orders', { cookie: (await registerClient(srv, 'cat-c@example.test')).cookie, body: { productId: 'inner-value' } });
    assert.equal(order.status, 404);
  } finally {
    await srv.close();
  }
});

test('создание продукта: только админ, валидация id, типа и цены', async () => {
  const srv = await startServer();
  try {
    const admin = await makeAdmin(srv, 'create-admin@example.test');
    const client = await registerClient(srv, 'create-c@example.test');
    const good = { id: 'new-course-1', type: 'video_lesson', title: 'Новый курс', price: 3900, published: true };
    assert.equal((await api(srv, 'POST', '/api/admin/products', { body: good })).status, 401);
    assert.equal((await api(srv, 'POST', '/api/admin/products', { cookie: client.cookie, body: good })).status, 403);
    const created = await api(srv, 'POST', '/api/admin/products', { cookie: admin.cookie, body: good });
    assert.equal(created.status, 201);
    assert.equal(created.body.product.price, 3900);
    assert.equal((await api(srv, 'POST', '/api/admin/products', { cookie: admin.cookie, body: good })).body.error, 'id_taken');
    assert.equal((await api(srv, 'POST', '/api/admin/products', { cookie: admin.cookie, body: { ...good, id: 'Bad ID' } })).body.error, 'invalid_id');
    assert.equal((await api(srv, 'POST', '/api/admin/products', { cookie: admin.cookie, body: { ...good, id: 'x-type', type: 'diagnosis' } })).body.error, 'invalid_type');
    for (const price of [-1, 1.5, '4900', 1e12]) {
      assert.equal((await api(srv, 'POST', '/api/admin/products', { cookie: admin.cookie, body: { ...good, id: `p-${String(price).replace(/\W/g, '')}`, price } })).body.error, 'invalid_price');
    }
  } finally {
    await srv.close();
  }
});

test('смена цены не меняет уже созданный заказ, новый заказ берёт новую цену', async () => {
  const srv = await startServer();
  try {
    const admin = await makeAdmin(srv, 'price-admin@example.test');
    const client = await registerClient(srv, 'price-c@example.test');
    const first = await api(srv, 'POST', '/api/orders', { cookie: client.cookie, body: { productId: 'procrastination' } });
    assert.equal(first.body.order.amount, 49);
    await api(srv, 'PATCH', '/api/admin/products/procrastination', { cookie: admin.cookie, body: { price: 99 } });
    const stored = srv.db.prepare('SELECT amount FROM orders WHERE id = ?').get(first.body.order.id);
    assert.equal(stored.amount, 49);
    const other = await registerClient(srv, 'price-c2@example.test');
    const second = await api(srv, 'POST', '/api/orders', { cookie: other.cookie, body: { productId: 'procrastination' } });
    assert.equal(second.body.order.amount, 99);
  } finally {
    await srv.close();
  }
});

test('платный продукт без оплаты: доступа и прогресса нет, даже если продукт опубликован', async () => {
  const srv = await startServer();
  try {
    const client = await registerClient(srv, 'paid-c@example.test');
    await api(srv, 'POST', '/api/orders', { cookie: client.cookie, body: { productId: 'inner-value' } });
    assert.equal((await api(srv, 'GET', '/api/me/access/inner-value', { cookie: client.cookie })).status, 403);
    const progress = await api(srv, 'POST', '/api/me/progress/inner-value/lessons/l1', { cookie: client.cookie, body: { done: true } });
    assert.equal(progress.status, 403);
    assert.equal(srv.db.prepare('SELECT COUNT(*) AS n FROM lesson_progress').get().n, 0);
  } finally {
    await srv.close();
  }
});

test('бесплатный материал: прогресс по урокам сохраняется и виден только владельцу', async () => {
  const srv = await startServer();
  try {
    const alice = await registerClient(srv, 'prog-a@example.test');
    const bob = await registerClient(srv, 'prog-b@example.test');
    await api(srv, 'POST', '/api/products/free-guide/claim-free', { cookie: alice.cookie });
    const set = await api(srv, 'POST', '/api/me/progress/free-guide/lessons/l1', { cookie: alice.cookie, body: { done: true } });
    assert.equal(set.status, 200);
    const mine = await api(srv, 'GET', '/api/me/progress', { cookie: alice.cookie });
    assert.deepEqual(mine.body.progress.map((p) => [p.productId, p.lessonId, p.done]), [['free-guide', 'l1', true]]);
    assert.deepEqual((await api(srv, 'GET', '/api/me/progress', { cookie: bob.cookie })).body.progress, []);
    assert.equal((await api(srv, 'POST', '/api/me/progress/free-guide/lessons/l1', { cookie: bob.cookie, body: { done: true } })).status, 403);
    assert.equal((await api(srv, 'POST', '/api/me/progress/free-guide/lessons/Bad_ID', { cookie: alice.cookie, body: { done: true } })).body.error, 'invalid_lesson');
    assert.equal((await api(srv, 'POST', '/api/me/progress/free-guide/lessons/l1', { cookie: alice.cookie, body: { done: 'yes' } })).body.error, 'done_required');
    assert.equal((await api(srv, 'POST', '/api/me/progress/individual-consultation/lessons/l1', { cookie: alice.cookie, body: { done: true } })).status, 404);
  } finally {
    await srv.close();
  }
});

test('отзыв доступа закрывает запись прогресса', async () => {
  const srv = await startServer();
  try {
    const admin = await makeAdmin(srv, 'rev-admin@example.test');
    const client = await registerClient(srv, 'rev-c@example.test');
    await api(srv, 'POST', '/api/admin/access', { cookie: admin.cookie, body: { userId: client.id, productId: 'free-guide' } });
    assert.equal((await api(srv, 'POST', '/api/me/progress/free-guide/lessons/l1', { cookie: client.cookie, body: { done: true } })).status, 200);
    await api(srv, 'DELETE', `/api/admin/access/${client.id}/free-guide`, { cookie: admin.cookie, body: { confirm: 'DELETE' } });
    assert.equal((await api(srv, 'POST', '/api/me/progress/free-guide/lessons/l2', { cookie: client.cookie, body: { done: true } })).status, 403);
  } finally {
    await srv.close();
  }
});

test('упражнения: ответы шифруются, видны только владельцу, без ключа не сохраняются', async () => {
  const srv = await startServer();
  try {
    const alice = await registerClient(srv, 'ex-a@example.test');
    const bob = await registerClient(srv, 'ex-b@example.test');
    const secret = 'Личная формулировка, которую нельзя видеть в базе';
    const res = await api(srv, 'POST', '/api/me/exercises/diary', { cookie: alice.cookie, body: { answers: { feeling: secret, score: 3, done: true } } });
    assert.equal(res.status, 201);
    const raw = srv.db.prepare('SELECT answers FROM exercise_results').get().answers;
    assert.equal(raw.includes('Личная'), false);
    const mine = await api(srv, 'GET', '/api/me/exercises', { cookie: alice.cookie });
    assert.deepEqual(mine.body.results[0].answers, { feeling: secret, score: 3, done: true });
    assert.deepEqual((await api(srv, 'GET', '/api/me/exercises', { cookie: bob.cookie })).body.results, []);
  } finally {
    await srv.close();
  }
});

test('упражнения: без ключа шифрования сохранение отключено', async () => {
  const srv = await startServer({ config: { notesKey: '' } });
  try {
    const client = await registerClient(srv, 'ex-nokey@example.test');
    const res = await api(srv, 'POST', '/api/me/exercises/diary', { cookie: client.cookie, body: { answers: { a: 'x' } } });
    assert.equal(res.status, 503);
    assert.equal(srv.db.prepare('SELECT COUNT(*) AS n FROM exercise_results').get().n, 0);
  } finally {
    await srv.close();
  }
});

test('упражнения: некорректные ответы отклоняются', async () => {
  const srv = await startServer();
  try {
    const client = await registerClient(srv, 'ex-bad@example.test');
    const send = (answers) => api(srv, 'POST', '/api/me/exercises/diary', { cookie: client.cookie, body: { answers } });
    assert.equal((await send(['x'])).body.error, 'invalid_answers');
    assert.equal((await send({ 'Bad Key': 'x' })).body.error, 'invalid_answer_key');
    assert.equal((await send({ a: { nested: true } })).body.error, 'invalid_answer_value');
    assert.equal((await send({ a: 'x'.repeat(2001) })).body.error, 'invalid_answer_value');
    const many = Object.fromEntries(Array.from({ length: 21 }, (_, i) => [`k${i}`, 'v']));
    assert.equal((await send(many)).body.error, 'too_many_answers');
    assert.equal((await api(srv, 'POST', '/api/me/exercises/Bad..Id', { cookie: client.cookie, body: { answers: { a: 'x' } } })).body.error, 'invalid_exercise');
  } finally {
    await srv.close();
  }
});

test('админ не получает ни ответы упражнений, ни прогресс через карточку клиента', async () => {
  const srv = await startServer();
  try {
    const admin = await makeAdmin(srv, 'ex-admin@example.test');
    const client = await registerClient(srv, 'ex-seen@example.test');
    await api(srv, 'POST', '/api/products/free-guide/claim-free', { cookie: client.cookie });
    await api(srv, 'POST', '/api/me/progress/free-guide/lessons/l1', { cookie: client.cookie, body: { done: true } });
    await api(srv, 'POST', '/api/me/exercises/diary', { cookie: client.cookie, body: { answers: { a: 'СекретныйОтвет' } } });
    const detail = await api(srv, 'GET', `/api/admin/customers/${client.id}`, { cookie: admin.cookie });
    assert.equal(JSON.stringify(detail.body).includes('СекретныйОтвет'), false);
    assert.equal(Object.keys(detail.body).includes('progress'), false);
  } finally {
    await srv.close();
  }
});

test('удаление продукта: нельзя, если на него есть заказ или доступ; можно, если его нет', async () => {
  const srv = await startServer();
  try {
    const admin = await makeAdmin(srv, 'del-prod-admin@example.test');
    const client = await registerClient(srv, 'del-prod-c@example.test');
    await api(srv, 'POST', '/api/products/free-guide/claim-free', { cookie: client.cookie });
    const used = await api(srv, 'DELETE', '/api/admin/products/free-guide', { cookie: admin.cookie, body: { confirm: 'DELETE' } });
    assert.equal(used.body.error, 'product_in_use');
    await api(srv, 'POST', '/api/admin/products', { cookie: admin.cookie, body: { id: 'draft-one', type: 'video_lesson', title: 'Черновик' } });
    assert.equal((await api(srv, 'DELETE', '/api/admin/products/draft-one', { cookie: admin.cookie, body: {} })).body.error, 'confirmation_required');
    assert.equal((await api(srv, 'DELETE', '/api/admin/products/draft-one', { cookie: admin.cookie, body: { confirm: 'DELETE' } })).status, 200);
  } finally {
    await srv.close();
  }
});

test('удаление клиента удаляет его прогресс и упражнения', async () => {
  const srv = await startServer();
  try {
    const admin = await makeAdmin(srv, 'cascade-admin@example.test');
    const client = await registerClient(srv, 'cascade-c@example.test');
    await api(srv, 'POST', '/api/products/free-guide/claim-free', { cookie: client.cookie });
    await api(srv, 'POST', '/api/me/progress/free-guide/lessons/l1', { cookie: client.cookie, body: { done: true } });
    await api(srv, 'POST', '/api/me/exercises/diary', { cookie: client.cookie, body: { answers: { a: 'x' } } });
    await api(srv, 'DELETE', `/api/admin/customers/${client.id}`, { cookie: admin.cookie, body: { confirm: 'DELETE' } });
    assert.equal(srv.db.prepare('SELECT COUNT(*) AS n FROM lesson_progress').get().n, 0);
    assert.equal(srv.db.prepare('SELECT COUNT(*) AS n FROM exercise_results').get().n, 0);
  } finally {
    await srv.close();
  }
});
