// Админ-панель. Только DOM-API (createElement, textContent): пользовательские данные не попадают в HTML-строки.
// Вся авторизация — на сервере: клиентская проверка роли нужна только для показа интерфейса.

export const BOOKING_NEXT = {
  requested: ['confirmed', 'cancelled'],
  confirmed: ['completed', 'cancelled'],
  completed: [],
  cancelled: [],
};

// Русские подписи статусов. Коды статусов совпадают с сервером.
export const BOOKING_LABELS = { requested: 'ждёт подтверждения', confirmed: 'подтверждена', completed: 'проведена', cancelled: 'отменена' };
const BOOKING_ACTIONS = { confirmed: 'Подтвердить', completed: 'Провести', cancelled: 'Отменить' };
export const PAYMENT_LABELS = { not_paid: 'не оплачен', paid: 'оплачен', failed: 'ошибка оплаты', refunded: 'возвращён' };

export const ERRORS = {
  unauthenticated: 'Нужно войти.',
  forbidden: 'Недостаточно прав.',
  invalid_credentials: 'Неверный email или пароль.',
  too_many_attempts: 'Слишком много попыток. Подождите и попробуйте снова.',
  confirmation_required: 'Для удаления введите DELETE.',
  paid_access_requires_payment: 'Платный доступ появляется только после подтверждённой оплаты.',
  invalid_transition: 'Такой переход статуса недопустим.',
  id_taken: 'Продукт с таким идентификатором уже есть.',
  invalid_id: 'Идентификатор: латиница, цифры и дефис, от 3 до 60 символов.',
  invalid_type: 'Выберите тип продукта.',
  invalid_title: 'Укажите название (до 200 символов).',
  invalid_description: 'Описание слишком длинное (до 4000 символов).',
  invalid_price: 'Цена: целое число от 0 до 10 000 000 или пусто.',
  product_in_use: 'Продукт уже куплен или открыт клиентам. Его можно только снять с публикации.',
  not_found: 'Не найдено.',
  invalid_status: 'Недопустимый статус.',
  invalid_schedule: 'Некорректная дата.',
};

export function errorText(code) {
  return ERRORS[code] || `Ошибка: ${code || 'неизвестно'}`;
}

export function el(tag, props = {}, children = []) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (key === 'text') node.textContent = value;
    else if (key === 'on') for (const [ev, fn] of Object.entries(value)) node.addEventListener(ev, fn);
    else if (value !== undefined && value !== null && value !== false) node.setAttribute(key, value === true ? '' : String(value));
  }
  for (const child of [].concat(children)) if (child) node.append(child);
  return node;
}

async function api(method, path, body) {
  const init = { method, credentials: 'same-origin', headers: {} };
  if (body !== undefined) {
    init.headers['Content-Type'] = 'application/json';
    init.body = JSON.stringify(body);
  }
  const response = await fetch(path, init);
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw Object.assign(new Error(data.error || `http_${response.status}`), { code: data.error });
  return data;
}

// Заголовки дублируются в data-label: на телефоне строки таблицы показываются карточками.
function table(headers, rows) {
  const body = el('tbody', {}, rows);
  for (const row of body.rows) [...row.cells].forEach((td, i) => { td.dataset.label = headers[i] || ''; });
  return el('div', { class: 'scroll' }, [el('table', {}, [
    el('thead', {}, [el('tr', {}, headers.map((h) => el('th', { text: h })))]),
    body,
  ])]);
}

function cell(content) {
  return el('td', {}, [].concat(content));
}

function fmt(iso) {
  return iso ? new Date(iso).toLocaleString('ru-RU') : '—';
}

const views = {};

views.requests = async (view) => {
  const { requests } = await api('GET', '/api/admin/contact-requests');
  if (!requests.length) return view.append(el('p', { class: 'muted', text: 'Заявок нет.' }));
  const rows = requests.map((r) => el('tr', {}, [
    cell(fmt(r.createdAt)), cell(r.name || '—'), cell(r.email || '—'), cell(r.phone || '—'),
    cell(r.channel), cell(r.preferredSlot || '—'), cell(r.status),
    cell(el('div', { class: 'row' }, [
      el('button', { type: 'button', text: 'Связались', on: { click: () => change('PATCH', `/api/admin/contact-requests/${r.id}`, { status: 'contacted' }) } }),
      el('button', { type: 'button', text: 'Закрыть', on: { click: () => change('PATCH', `/api/admin/contact-requests/${r.id}`, { status: 'closed' }) } }),
      el('button', { type: 'button', class: 'danger', text: 'Удалить', on: { click: () => removeWithConfirm(`/api/admin/contact-requests/${r.id}`, 'requests', undefined, 'Удалить заявку?') } }),
    ])),
  ]));
  view.append(table(['Дата', 'Имя', 'Email', 'Телефон', 'Канал', 'Слот', 'Статус', 'Действия'], rows));
};

views.customers = async (view) => {
  const search = el('input', { type: 'search', placeholder: 'Email или имя', 'aria-label': 'Поиск клиентов' });
  const results = el('div');
  const doSearch = async () => {
    const q = encodeURIComponent(search.value.trim());
    const { customers } = await api('GET', `/api/admin/customers?q=${q}`);
    results.replaceChildren(...(customers.length ? [table(['Email', 'Имя', 'Телефон', 'Создан', ''], customers.map((c) => el('tr', {}, [
      cell(c.email), cell(c.name || '—'), cell(c.phone || '—'), cell(fmt(c.createdAt)),
      cell(el('button', { type: 'button', text: 'Открыть', on: { click: () => openCustomer(c.id) } })),
    ])))] : [el('p', { class: 'muted', text: 'Не найдено.' })]));
  };
  search.addEventListener('input', () => doSearch().catch(showError));
  view.append(el('div', { class: 'row' }, [search]), results);
  await doSearch();
};

async function openCustomer(id) {
  const view = document.getElementById('view');
  const [{ customer, bookings, notes, access, consents }, catalog] = await Promise.all([
    api('GET', `/api/admin/customers/${id}`),
    api('GET', '/api/admin/catalog'),
  ]);
  const name = el('input', { value: customer.name || '', 'aria-label': 'Имя' });
  const phone = el('input', { value: customer.phone || '', 'aria-label': 'Телефон' });
  const freeProducts = catalog.products.filter((p) => p.price === 0);
  const productSelect = el('select', { 'aria-label': 'Материал' }, freeProducts.map((p) => el('option', { value: p.id, text: p.title })));
  const noteText = el('textarea', { rows: 3, 'aria-label': 'Новая заметка', maxlength: 5000 });
  view.replaceChildren(
    el('p', {}, [el('button', { type: 'button', text: '← К списку', on: { click: () => switchTab('customers') } })]),
    el('div', { class: 'card' }, [
      el('h2', { text: customer.email }),
      el('div', { class: 'row' }, [el('label', {}, ['Имя ', name]), el('label', {}, ['Телефон ', phone]),
        el('button', { type: 'button', class: 'primary', text: 'Сохранить', on: { click: () => change('PATCH', `/api/admin/customers/${id}`, { name: name.value, phone: phone.value }) } })]),
      el('div', { class: 'row' }, [el('button', { type: 'button', class: 'danger', text: 'Удалить клиента', on: { click: () => removeWithConfirm(`/api/admin/customers/${id}`, 'customers', () => switchTab('customers'), 'Удалить клиента и все его данные?') } })]),
    ]),
    el('div', { class: 'card' }, [el('h3', { text: 'Записи' }), bookings.length
      ? table(['Дата', 'Услуга', 'Статус', ''], bookings.map((b) => el('tr', {}, [cell(fmt(b.scheduledAt)), cell(b.serviceId), cell(BOOKING_LABELS[b.status] || b.status), cell(bookingButtons(b))])))
      : el('p', { class: 'muted', text: 'Записей нет.' })]),
    el('div', { class: 'card' }, [el('h3', { text: 'Доступ к бесплатным материалам' }),
      el('div', { class: 'row' }, [productSelect, el('button', { type: 'button', text: 'Выдать', on: { click: () => change('POST', '/api/admin/access', { userId: id, productId: productSelect.value }, () => openCustomer(id)) } })]),
      access.length ? table(['Материал', 'Источник', 'Выдан', 'Отозван', ''], access.map((a) => el('tr', {}, [
        cell(a.productId), cell(a.source), cell(fmt(a.grantedAt)), cell(fmt(a.revokedAt)),
        cell(a.revokedAt ? '—' : el('button', { type: 'button', class: 'danger', text: 'Отозвать', on: { click: () => change('DELETE', `/api/admin/access/${id}/${a.productId}`, undefined, () => openCustomer(id)) } })),
      ]))) : el('p', { class: 'muted', text: 'Доступов нет.' })]),
    el('div', { class: 'card' }, [el('h3', { text: 'Заметки (зашифрованы в базе)' }),
      ...notes.map((n) => el('p', {}, [el('span', { class: 'muted', text: `${fmt(n.createdAt)}: ` }), el('span', { text: n.body })])),
      noteText,
      el('div', { class: 'row' }, [el('button', { type: 'button', class: 'primary', text: 'Добавить заметку', on: { click: () => change('POST', `/api/admin/customers/${id}/notes`, { body: noteText.value }, () => openCustomer(id)) } })])]),
    el('div', { class: 'card' }, [el('h3', { text: 'Согласия' }), consents.length
      ? table(['Тип', 'Статус', 'Версия', 'Язык', 'Дата'], consents.map((c) => el('tr', {}, [cell(c.type), cell(c.status), cell(c.textVersion), cell(c.language), cell(fmt(c.recordedAt))])))
      : el('p', { class: 'muted', text: 'Согласий нет.' })]),
  );
}

function bookingButtons(b) {
  return el('div', { class: 'row' }, (BOOKING_NEXT[b.status] || []).map((next) =>
    el('button', { type: 'button', text: BOOKING_ACTIONS[next] || next, on: { click: () => change('PATCH', `/api/admin/bookings/${b.id}`, { status: next }, () => openCustomer(b.customerId)) } })));
}

views.bookings = async (view) => {
  const { bookings } = await api('GET', '/api/admin/bookings');
  if (!bookings.length) return view.append(el('p', { class: 'muted', text: 'Записей нет.' }));
  view.append(table(['Дата', 'Клиент (id)', 'Услуга', 'Статус', 'Действия'], bookings.map((b) => el('tr', {}, [
    cell(fmt(b.scheduledAt)), cell(String(b.customerId)), cell(b.serviceId), cell(BOOKING_LABELS[b.status] || b.status), cell(bookingButtons(b)),
  ]))));
};

views.orders = async (view) => {
  const { orders } = await api('GET', '/api/admin/orders');
  if (!orders.length) return view.append(el('p', { class: 'muted', text: 'Заказов нет.' }));
  view.append(table(['Дата', 'Клиент', 'Товар', 'Сумма', 'Оплата'], orders.map((o) => el('tr', {}, [
    cell(fmt(o.createdAt)), cell(o.customerEmail), cell(o.productTitle), cell(`${o.amount} ${o.currency}`), cell(PAYMENT_LABELS[o.paymentStatus] || o.paymentStatus),
  ]))));
};

// Курсы и продукты: список, создание, правка, публикация. Удаление — только продукт без заказов и доступов.
export const PRODUCT_TYPES = ['video_lesson', 'consultation'];

// Пустая цена — «не продаётся»; 0 — бесплатно; целое число — платно. Совпадает с правилами сервера.
export function parsePrice(raw) {
  const text = String(raw ?? '').trim();
  if (text === '') return null;
  if (!/^\d+$/.test(text)) return undefined;
  return Number(text);
}

function priceLabel(price) {
  if (price === null) return 'не продаётся';
  if (price === 0) return 'бесплатно';
  return `${price} RUB`;
}

views.products = async (view) => {
  const { products } = await api('GET', '/api/admin/catalog');
  const idInput = el('input', { 'aria-label': 'Идентификатор (латиница, цифры, дефис)', placeholder: 'например, new-course-1', maxlength: 60 });
  const typeSelect = el('select', { 'aria-label': 'Тип' }, PRODUCT_TYPES.map((v) => el('option', { value: v, text: v === 'video_lesson' ? 'Видеоурок' : 'Консультация' })));
  const titleInput = el('input', { 'aria-label': 'Название', maxlength: 200 });
  const priceInput = el('input', { 'aria-label': 'Цена в RUB (пусто — не продаётся, 0 — бесплатно)', inputmode: 'numeric' });
  const publishedInput = el('input', { type: 'checkbox', 'aria-label': 'Опубликовать' });
  const createStatus = el('p', { class: 'error', role: 'alert' });
  const create = el('div', { class: 'card' }, [
    el('h3', { text: 'Новый продукт' }),
    el('div', { class: 'row' }, [
      el('label', {}, ['Идентификатор ', idInput]), el('label', {}, ['Тип ', typeSelect]),
      el('label', {}, ['Название ', titleInput]), el('label', {}, ['Цена RUB ', priceInput]),
      el('label', {}, [publishedInput, ' опубликовать']),
    ]),
    el('div', { class: 'row' }, [el('button', { type: 'button', class: 'primary', text: 'Создать', on: { click: async () => {
      const price = parsePrice(priceInput.value);
      if (price === undefined) return createStatus.textContent = 'Цена: только целое число, 0 или пусто.';
      try {
        await api('POST', '/api/admin/products', { id: idInput.value.trim(), type: typeSelect.value, title: titleInput.value.trim(), price, published: publishedInput.checked });
        setStatus('Продукт создан.');
        await switchTab('products');
      } catch (error) {
        createStatus.textContent = errorText(error.code);
      }
    } } })]),
    createStatus,
  ]);
  const rows = products.map((p) => el('tr', {}, [
    cell(p.id), cell(p.type === 'video_lesson' ? 'Видеоурок' : 'Консультация'), cell(p.title), cell(priceLabel(p.price)),
    cell(p.published ? 'опубликован' : 'скрыт'),
    cell(el('div', { class: 'row' }, [
      el('button', { type: 'button', text: p.published ? 'Снять с публикации' : 'Опубликовать', on: { click: () => change('PATCH', `/api/admin/products/${p.id}`, { published: !p.published }, () => switchTab('products')) } }),
      el('button', { type: 'button', text: 'Изменить', on: { click: () => editProduct(p) } }),
      el('button', { type: 'button', class: 'danger', text: 'Удалить', on: { click: () => removeWithConfirm(`/api/admin/products/${p.id}`, 'products', undefined, `Удалить продукт «${p.title}»?`) } }),
    ])),
  ]));
  view.append(create, table(['Id', 'Тип', 'Название', 'Цена', 'Статус', 'Действия'], rows));
};

function editProduct(p) {
  const view = document.getElementById('view');
  const title = el('input', { value: p.title, 'aria-label': 'Название', maxlength: 200 });
  const description = el('textarea', { rows: 4, 'aria-label': 'Описание', maxlength: 4000 });
  description.value = p.description || '';
  const price = el('input', { value: p.price === null ? '' : String(p.price), 'aria-label': 'Цена в RUB' });
  const status = el('p', { class: 'error', role: 'alert' });
  view.replaceChildren(
    el('p', {}, [el('button', { type: 'button', text: '← К продуктам', on: { click: () => switchTab('products') } })]),
    el('div', { class: 'card' }, [
      el('h2', { text: p.id }),
      el('p', { class: 'muted', text: 'Смена цены не меняет уже созданные заказы.' }),
      el('div', { class: 'row' }, [el('label', {}, ['Название ', title]), el('label', {}, ['Цена RUB ', price])]),
      el('div', { class: 'row' }, [el('label', {}, ['Описание ', description])]),
      el('div', { class: 'row' }, [el('button', { type: 'button', class: 'primary', text: 'Сохранить', on: { click: async () => {
        const parsed = parsePrice(price.value);
        if (parsed === undefined) return status.textContent = 'Цена: только целое число, 0 или пусто.';
        try {
          await api('PATCH', `/api/admin/products/${p.id}`, { title: title.value.trim(), description: description.value, price: parsed });
          setStatus('Сохранено.');
          await switchTab('products');
        } catch (error) {
          status.textContent = errorText(error.code);
        }
      } } })]),
      status,
    ]),
  );
}

views.audit = async (view) => {
  const { entries } = await api('GET', '/api/admin/audit');
  view.append(table(['Время', 'Действие', 'Объект'], entries.map((e) => el('tr', {}, [cell(fmt(e.createdAt)), cell(e.action), cell(e.target)]))));
};

async function change(method, path, body, after) {
  try {
    await api(method, path, body);
    setStatus('Сохранено.');
    await (after ? after() : switchTab(currentTab));
  } catch (error) {
    showError(error);
  }
}

// Удаление только через диалог с вводом DELETE. Окно не закрывается, пока сервер не ответил, а ошибка выводится внутри него.
export function deleteConfirmReady(text) {
  return text === 'DELETE';
}

let pendingDelete = null;

function openDeleteDialog({ title, path, tab, after }) {
  const dialog = document.getElementById('confirm-dialog');
  pendingDelete = { path, tab, after };
  document.getElementById('confirm-title').textContent = title;
  document.getElementById('confirm-error').textContent = '';
  const input = document.getElementById('confirm-input');
  input.value = '';
  document.getElementById('confirm-submit').disabled = true;
  dialog.showModal();
  input.focus();
}

async function submitDelete() {
  if (!pendingDelete) return;
  const { path, tab, after } = pendingDelete;
  const submit = document.getElementById('confirm-submit');
  submit.disabled = true;
  try {
    await api('DELETE', path, { confirm: 'DELETE' });
    pendingDelete = null;
    document.getElementById('confirm-dialog').close();
    setStatus('Удалено.');
    if (after) await after();
    else await switchTab(tab);
  } catch (error) {
    document.getElementById('confirm-error').textContent = errorText(error.code);
    submit.disabled = !deleteConfirmReady(document.getElementById('confirm-input').value);
  }
}

function initDeleteDialog() {
  const dialog = document.getElementById('confirm-dialog');
  const input = document.getElementById('confirm-input');
  input.addEventListener('input', () => {
    document.getElementById('confirm-submit').disabled = !deleteConfirmReady(input.value);
  });
  document.getElementById('confirm-submit').addEventListener('click', () => submitDelete());
  document.getElementById('confirm-cancel').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => { pendingDelete = null; });
}

function removeWithConfirm(path, tab, after, title = 'Удалить запись?') {
  openDeleteDialog({ title, path, tab, after });
}

function setStatus(text) {
  document.getElementById('status').textContent = text;
}

function showError(error) {
  setStatus('');
  const view = document.getElementById('view');
  view.prepend(el('p', { class: 'error', role: 'alert', text: errorText(error.code || error.message) }));
}

let currentTab = 'requests';
async function switchTab(name) {
  currentTab = name;
  document.querySelectorAll('#tabs button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.tab === name)));
  const view = document.getElementById('view');
  view.replaceChildren();
  setStatus('Загрузка…');
  try {
    await views[name](view);
    setStatus('');
  } catch (error) {
    showError(error);
  }
}

async function showPanel(user) {
  document.getElementById('login').hidden = true;
  document.getElementById('panel').hidden = false;
  document.getElementById('who').textContent = user.email;
  await switchTab(currentTab);
}

function showLogin(message = '') {
  document.getElementById('panel').hidden = true;
  document.getElementById('login').hidden = false;
  document.getElementById('login-error').textContent = message;
}

async function init() {
  initDeleteDialog();
  document.getElementById('tabs').addEventListener('click', (event) => {
    const tab = event.target.closest('[data-tab]')?.dataset.tab;
    if (tab) switchTab(tab);
  });
  document.getElementById('logout').addEventListener('click', async () => {
    await api('POST', '/api/auth/logout').catch(() => {});
    showLogin();
  });
  document.getElementById('login-form').addEventListener('submit', async (event) => {
    event.preventDefault();
    const form = event.target;
    try {
      await api('POST', '/api/auth/login', { email: form.email.value, password: form.password.value });
      const { user } = await api('GET', '/api/auth/me');
      if (user.role !== 'admin') {
        await api('POST', '/api/auth/logout').catch(() => {});
        return showLogin(errorText('forbidden'));
      }
      form.password.value = '';
      await showPanel(user);
    } catch (error) {
      showLogin(errorText(error.code));
    }
  });
  try {
    const { user } = await api('GET', '/api/auth/me');
    if (user.role === 'admin') return showPanel(user);
  } catch {
    // Не вошли: показываем форму.
  }
  showLogin();
}

if (typeof document !== 'undefined' && document.getElementById('login')) init();
