// Минимальный hash-роутер: #/path/:param. Без зависимостей.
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

export function currentHash() {
  const [path, search = ''] = (window.location.hash.replace(/^#/, '') || '/').split('?');
  return { path: path || '/', query: new URLSearchParams(search) };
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

// Переход на тот же адрес не вызывает hashchange, поэтому перерисовываем вручную.
export function go(path) {
  if (window.location.hash === path) {
    window.dispatchEvent(new Event('hashchange'));
  } else {
    window.location.hash = path;
  }
}

export function onRouteChange(callback) {
  window.addEventListener('hashchange', callback);
}
