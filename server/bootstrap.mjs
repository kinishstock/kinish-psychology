// Создание первого администратора. Пароль берётся из окружения и не записывается в журнал.
import { hashPassword, passwordProblem } from './auth.mjs';

export async function createAdmin(db, { email, password, now = new Date() }) {
  const address = String(email || '').trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(address)) throw new Error('invalid_email');
  const problem = passwordProblem(password);
  if (problem) throw new Error(problem);
  if (db.prepare('SELECT 1 FROM users WHERE email = ?').get(address)) throw new Error('email_taken');
  const timestamp = now.toISOString();
  const hash = await hashPassword(password);
  const info = db.prepare(`INSERT INTO users (email, password_hash, role, name, created_at, updated_at) VALUES (?, ?, 'admin', 'Администратор', ?, ?)`)
    .run(address, hash, timestamp, timestamp);
  return { id: Number(info.lastInsertRowid), email: address };
}
