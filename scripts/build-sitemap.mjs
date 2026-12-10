// Карта сайта для поисковиков: node scripts/build-sitemap.mjs https://домен > sitemap.xml
import { COURSES, EXERCISES, PROGRAMS } from '../js/data.js';
import { DIRECTION_IDS } from '../js/directions.js';

const origin = (process.argv[2] || '').replace(/\/$/, '');
if (!/^https:\/\//.test(origin)) { console.error('Укажите адрес сайта с https://'); process.exit(1); }
const LEGAL = ['privacy', 'offer', 'consent', 'refund'];
const paths = [
  '/', '/about', '/services', '/courses', '/exercises', '/articles', '/contacts', '/practice', '/tests', '/help', '/directions',
  ...LEGAL.map((d) => `/legal/${d}`),
  ...PROGRAMS.map((p) => `/programs/${p.id}`),
  ...COURSES.map((c) => `/courses/${c.id}`),
  ...EXERCISES.map((e) => `/exercises/${e.id}`),
  ...DIRECTION_IDS.map((id) => `/directions/${id}`),
];
const urls = paths.map((p) => `  <url><loc>${origin}${p}</loc></url>`).join('\n');
console.log(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>`);
