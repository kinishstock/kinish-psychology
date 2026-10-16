// Разбор RSS-лент, отбор психологических новостей за последние сутки. Без сети: только чистые функции.
// Отбор по ключевым словам темы и по времени публикации. Оценки качества или «позитивности» здесь нет.
// Заголовок хранится на языке источника; перевода нет.

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

// Ключевые слова психологической тематики: поведение, эмоции, психика, отношения, семья.
// Совпадение только с начала слова: иначе «независимости» ловит «зависимост», а «горе» — слонов.
// Ключевые слова неточны: поведение животных тоже попадёт. Проверяйте ленту глазами.
const PSYCH_WORDS = {
  en: /\b(psycholog|mental|depress|anxi|stress|emotion|behavio|therap|ptsd|well-?being|loneliness|self-esteem|mood|couple|parent|addict|suicid|grief|empath|motivat|habit|cognit)/i,
  ru: /(?<!\p{L})(психолог|психическ|депресс|тревожн|стресс|эмоци|поведени|терап|психотравм|одиночеств|самооценк|взаимоотношени|семь[яиеё]|семейн|родител|зависимост|мотивац|привычк|самоубийств|эмпати|когнитивн)/iu,
  uk: /(?<!\p{L})(психолог|психічн|депрес|тривожн|стрес|емоці|поведін|терап|психотравм|самотн|самооцін|стосунк|сім[ʼ’'][яї]|сімей|сімейн|залежн|мотивац|звичк|самогубств|емпати|когнітивн)/iu,
};

export function decodeText(raw) {
  return String(raw ?? '')
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, code) => {
      if (code[0] === '#') {
        const n = code[1].toLowerCase() === 'x' ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
        return Number.isFinite(n) ? String.fromCodePoint(n) : match;
      }
      return ENTITIES[code.toLowerCase()] ?? match;
    })
    .replace(/\s+/g, ' ')
    .trim();
}

// Тема новости: ключевое слово в заголовке или описании на языке источника.
export function isPsychology(title, description, lang) {
  const words = PSYCH_WORDS[lang];
  return Boolean(words) && words.test(`${title} ${description}`);
}

function tagValue(block, tag) {
  const m = new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`, 'i').exec(block);
  return m ? decodeText(m[1]) : '';
}

// Возвращает [{ titles: { [lang]: title }, link, source, published }] для психологических <item>.
// Записи без заголовка, https-ссылки или даты пропускаются.
export function parseFeed(xml, { name, lang }) {
  const items = [];
  for (const m of String(xml ?? '').matchAll(/<item[\s>][\s\S]*?<\/item>/gi)) {
    const block = m[0];
    const title = tagValue(block, 'title');
    const link = tagValue(block, 'link');
    const published = Date.parse(tagValue(block, 'pubDate'));
    if (!title || !/^https:\/\//.test(link) || Number.isNaN(published)) continue;
    if (!isPsychology(title, tagValue(block, 'description'), lang)) continue;
    items.push({ titles: { [lang]: title }, link, source: name, published });
  }
  return items;
}

// Новости не старше windowHours от now, без дублей по ссылке, самые свежие первыми, не больше count.
export function pickTop(items, { now = Date.now(), windowHours = 24, count = 20 } = {}) {
  const since = now - windowHours * 3600 * 1000;
  const seen = new Set();
  return items
    .filter((item) => item.published >= since && item.published <= now + 3600 * 1000)
    .sort((a, b) => b.published - a.published)
    .filter((item) => (seen.has(item.link) ? false : seen.add(item.link)))
    .slice(0, count)
    .map((item) => ({ ...item, published: new Date(item.published).toISOString() }));
}
