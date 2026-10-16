// Демо-хранилище. Только браузерный localStorage, без сервера и без реальных данных.
// Каждый ключ имеет префикс kp-demo:, чтобы демо-данные было легко отделить и очистить.
const PREFIX = 'kp-demo:';

export function readState(key, fallback) {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    return raw === null ? fallback : JSON.parse(raw);
  } catch (error) {
    console.warn('Не удалось прочитать демо-данные:', key, error);
    return fallback;
  }
}

export function writeState(key, value) {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value));
    return true;
  } catch (error) {
    console.warn('Не удалось сохранить демо-данные:', key, error);
    return false;
  }
}

export function clearDemoState() {
  try {
    Object.keys(localStorage)
      .filter((key) => key.startsWith(PREFIX))
      .forEach((key) => localStorage.removeItem(key));
  } catch (error) {
    console.warn('Не удалось очистить демо-данные:', error);
  }
}
