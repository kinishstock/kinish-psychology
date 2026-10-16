// Общие защиты HTTP: заголовки, проверка Origin, ограничение размера тела, журнал без содержимого.

export const SECURITY_HEADERS = {
  'Content-Security-Policy': [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data:",
    "font-src 'self'",
    "connect-src 'self'",
    "media-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join('; '),
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), geolocation=(), microphone=(self), payment=()',
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Resource-Policy': 'same-origin',
};

// Для небезопасных методов Origin обязателен и должен совпадать с публичным адресом сайта.
export function originAllowed(req, publicOrigin) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return true;
  return req.headers.origin === publicOrigin;
}

export class HttpError extends Error {
  constructor(status, code, details = {}) {
    super(code);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export function readJsonBody(req, limitBytes) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    let tooLarge = false;
    // Лишние данные не копим, но дочитываем: тогда клиент получает ответ 413, а не обрыв соединения.
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > limitBytes) {
        tooLarge = true;
        chunks.length = 0;
        return;
      }
      if (!tooLarge) chunks.push(chunk);
    });
    req.on('end', () => {
      if (tooLarge) return reject(new HttpError(413, 'payload_too_large'));
      if (!chunks.length) return resolve({});
      const type = req.headers['content-type'] || '';
      if (!type.startsWith('application/json')) return reject(new HttpError(415, 'unsupported_media_type'));
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch {
        reject(new HttpError(400, 'invalid_json'));
      }
    });
    req.on('error', reject);
  });
}

// Журнал: метод, путь без строки запроса, статус, время. Тело, заголовки и cookies не пишутся.
export function logRequest(entry, out = process.stdout) {
  out.write(`${JSON.stringify({ ts: new Date().toISOString(), ...entry })}\n`);
}

// Ограничение частоты попыток входа: окно 15 минут, после 5 неудач блокировка на это окно.
export function createAttemptLimiter({ max = 5, windowMs = 15 * 60 * 1000, now = () => Date.now() } = {}) {
  const attempts = new Map();
  return {
    blocked(key) {
      const entry = attempts.get(key);
      if (!entry) return false;
      if (now() - entry.first > windowMs) {
        attempts.delete(key);
        return false;
      }
      return entry.count >= max;
    },
    fail(key) {
      const entry = attempts.get(key);
      if (!entry || now() - entry.first > windowMs) {
        attempts.set(key, { count: 1, first: now() });
      } else {
        attempts.set(key, { ...entry, count: entry.count + 1 });
      }
    },
    reset(key) {
      attempts.delete(key);
    },
  };
}
