// Роутер на History API: адреса вида /courses/inner-value. Без зависимостей.
// Старые адреса с фрагментом (#/courses) переводятся в обычные при первой загрузке: фрагмент с токеном сбрасывания пароля не уходит на сервер.
const routes = [];

export function route(pattern, handler) {
  const names = [];
  const regex = new RegExp(
    '^' +
      pattern.replace(/:([a-zA-Z]+)/g, (_, name) => {
        names.push(name);
        return '([^/]+)';
      }) +
      '$'
  );
  routes.push({ regex, names, handler });
}

// Переносим адрес из фрагмента в путь до первой отрисовки.
export function migrateHash() {
  if (window.location.hash.startsWith('#/')) {
    window.history.replaceState({}, '', window.location.hash.slice(1));
  }
}

export function currentHash() {
  return { path: window.location.pathname || '/', query: new URLSearchParams(window.location.search) };
}

export function resolve(path, query = new URLSearchParams()) {
  for (const entry of routes) {
    const match = path.match(entry.regex);
    if (match) {
      const params = { query };
      entry.names.forEach((name, i) => {
        params[name] = decodeURIComponent(match[i + 1]);
      });
      return { handler: entry.handler, params };
    }
  }
  return null;
}

// Переход по адресу без перезагрузки страницы.
export function go(path) {
  const target = path.replace(/^#/, '');
  if (target !== window.location.pathname + window.location.search) {
    window.history.pushState({}, '', target);
  }
  window.dispatchEvent(new Event('routechange'));
}

// Внутренние ссылки (href="/...") открываем без перезагрузки.
export function interceptLinks() {
  document.addEventListener('click', (event) => {
    const link = event.target.closest?.('a[href]');
    if (!link || link.target || event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey) return;
    const href = link.getAttribute('href');
    if (!href.startsWith('/') || href.startsWith('//')) return;
    event.preventDefault();
    go(href);
  });
}

export function onRouteChange(callback) {
  window.addEventListener('popstate', callback);
  window.addEventListener('routechange', callback);
}
