// Тексты данных на текущем языке. Сначала берём перевод из content, затем из labels (по русскому тексту), иначе оставляем как есть.
import { content, tl } from './index.js';

export const courseTitle = (c) => content('courses', c.id)?.title ?? tl(c.title);
export const courseShort = (c) => content('courses', c.id)?.shortDescription ?? tl(c.shortDescription);
export const courseDescription = (c) => content('courses', c.id)?.description ?? tl(c.description);
export const courseLevel = (c) => content('levels', c.level) ?? tl(c.level);
export const exerciseTitle = (e) => content('exercises', e.id)?.title ?? tl(e.title);
export const exerciseDescription = (e) => content('exercises', e.id)?.description ?? tl(e.description);
export const serviceTitle = (s) => content('services', s.id)?.title ?? tl(s.title);
export const serviceFormat = (s) => content('services', s.id)?.format ?? tl(s.format);
export const articleTitle = (a) => content('articles', a.id) ?? tl(a.title);
export const moduleTitle = (m) => tl(m.title);
export const lessonTitle = (l) => tl(l.title);
