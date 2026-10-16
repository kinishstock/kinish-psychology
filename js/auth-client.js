// Клиент серверной авторизации. Браузер не хранит пароль и токен: сессия живёт в HttpOnly cookie на сервере.
// В памяти держится только профиль текущего пользователя (нужен для показа интерфейса; права проверяет сервер).
let current = null;

export function currentUser() {
  return current;
}

export function setCurrentUser(user) {
  current = user;
}

async function request(method, path, body) {
  const init = { method, credentials: 'same-origin', headers: {} };
  if (body !== undefined) {
    init.headers['Content-Type'] = 'application/json';
    init.body = JSON.stringify(body);
  }
  let response;
  try {
    response = await fetch(path, init);
  } catch {
    throw Object.assign(new Error('network'), { code: 'network' });
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw Object.assign(new Error(data.error || `http_${response.status}`), { code: data.error || `http_${response.status}` });
  return data;
}

// Вызывается при старте приложения до первой отрисовки.
export async function loadSession() {
  try {
    const { user } = await request('GET', '/api/auth/me');
    current = user;
  } catch {
    current = null;
  }
  return current;
}

export async function login(email, password) {
  const { user } = await request('POST', '/api/auth/login', { email, password });
  current = user;
  return user;
}

export async function register({ name, email, password }) {
  const { user } = await request('POST', '/api/auth/register', { name, email, password });
  current = user;
  return user;
}

export async function logout() {
  await request('POST', '/api/auth/logout').catch(() => {});
  current = null;
}

export async function updateProfile({ name }) {
  const { user } = await request('PATCH', '/api/me', { name });
  current = user;
  return user;
}

export function requestPasswordReset(email) {
  return request('POST', '/api/auth/password/request', { email });
}

export function confirmPasswordReset(token, password) {
  return request('POST', '/api/auth/password/reset', { token, password });
}
