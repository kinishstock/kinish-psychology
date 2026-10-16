// ВСЕ данные в этом файле вымышленные и предназначены только для демонстрации.
// Реальных клиентов, курсов и платежей здесь нет.

export const TODAY = new Date('2026-10-15T12:00:00');

export const COURSES = [
  {
    id: 'calm-body',
    title: 'Спокойное тело: работа со стрессом',
    shortDescription: 'Шесть модулей о распознавании напряжения и простых практиках саморегуляции.',
    description:
      'Курс для тех, кто хочет лучше замечать признаки перегрузки и выстраивать собственные паузы в течение дня. Материалы носят образовательный характер и не заменяют консультацию специалиста.',
    level: 'Начальный',
    durationHours: 4,
    price: 4900,
    modules: [
      {
        id: 'm1',
        title: 'Как проявляется стресс',
        lessons: [
          { id: 'l1', title: 'Сигналы тела и мыслей', minutes: 12 },
          { id: 'l2', title: 'Дневник состояний', minutes: 10 },
        ],
      },
      {
        id: 'm2',
        title: 'Паузы и дыхание',
        lessons: [
          { id: 'l3', title: 'Дыхание с длинным выдохом', minutes: 8 },
          { id: 'l4', title: 'Короткие паузы в течение дня', minutes: 11 },
        ],
      },
      {
        id: 'm3',
        title: 'Границы и отдых',
        lessons: [
          { id: 'l5', title: 'Планирование восстановления', minutes: 14 },
          { id: 'l6', title: 'Итоги и личный план', minutes: 9 },
        ],
      },
    ],
  },
  {
    id: 'patterns',
    title: 'Повторяющиеся модели поведения',
    shortDescription: 'Четыре модуля о том, как замечать повторяющиеся сценарии и исследовать их.',
    description:
      'Курс помогает структурировать наблюдения за собственным поведением и выбирать небольшие эксперименты. Это самообразование, а не психотерапия.',
    level: 'Средний',
    durationHours: 3,
    price: 5900,
    modules: [
      {
        id: 'm1',
        title: 'Наблюдение без оценки',
        lessons: [
          { id: 'l1', title: 'Что такое повторяющийся сценарий', minutes: 10 },
          { id: 'l2', title: 'Журнал ситуаций', minutes: 12 },
        ],
      },
      {
        id: 'm2',
        title: 'Исследование',
        lessons: [
          { id: 'l3', title: 'Формулировка гипотез о себе', minutes: 13 },
          { id: 'l4', title: 'Маленький эксперимент', minutes: 15 },
        ],
      },
    ],
  },
];

export const EXERCISES = [
  {
    id: 'emotional-state',
    title: 'Исследование эмоционального состояния',
    description:
      'Короткое упражнение, чтобы заметить, что вы чувствуете сейчас, и назвать это своими словами. Результат виден только вам и не является психологической оценкой.',
    minutes: 5,
    steps: [
      {
        id: 'energy',
        type: 'scale',
        question: 'Насколько у вас сейчас много сил?',
        options: ['Очень мало', 'Мало', 'Средне', 'Достаточно', 'Много'],
      },
      {
        id: 'tension',
        type: 'scale',
        question: 'Насколько заметно напряжение в теле?',
        options: ['Почти нет', 'Слабо', 'Умеренно', 'Заметно', 'Сильно'],
      },
      {
        id: 'words',
        type: 'text',
        question: 'Какими словами вы бы назвали своё состояние?',
        placeholder: 'Например: «устал, но спокоен»',
      },
      {
        id: 'need',
        type: 'choice',
        question: 'Что сейчас нужнее всего?',
        options: ['Отдых', 'Общение', 'Движение', 'Ясность в задачах', 'Тишина'],
      },
    ],
  },
  {
    id: 'repeating-patterns',
    title: 'Рефлексия повторяющихся моделей поведения',
    description:
      'Упражнение помогает заметить, в каких ситуациях одно и то же поведение возвращается. Вы выбираете наблюдения сами; упражнение не ставит диагнозов.',
    minutes: 10,
    steps: [
      {
        id: 'situation',
        type: 'text',
        question: 'Опишите ситуацию, которая повторялась в последнее время.',
        placeholder: 'Где вы были, с кем, что произошло',
      },
      {
        id: 'reaction',
        type: 'text',
        question: 'Как вы обычно реагировали?',
        placeholder: 'Действия, мысли, чувства',
      },
      {
        id: 'frequency',
        type: 'scale',
        question: 'Как часто это повторяется?',
        options: ['Редко', 'Иногда', 'Часто', 'Почти всегда', 'Не знаю'],
      },
      {
        id: 'experiment',
        type: 'text',
        question: 'Какой один маленький эксперимент вы могли бы попробовать?',
        placeholder: 'Небольшой, выполнимый за неделю',
      },
    ],
  },
];

// Демо-данные страницы «О школе». Все цифры и имена вымышленные.
export const ABOUT_STATS = [
  { value: '1200+', label: 'демо-клиентов' },
  { value: '12', label: 'демо-курсов и семинаров' },
  { value: '8', label: 'демо-стран' },
];

export const ADVANTAGES = [
  { title: 'Авторский подход', text: 'Методики собраны в понятные шаги, без обещаний быстрого результата.' },
  { title: 'Поддержка', text: 'Вопросы по материалам можно задать куратору в демо-чате.' },
  { title: 'Доступ к записям', text: 'Записи уроков остаются в кабинете, чтобы вернуться к ним позже.' },
  { title: 'Инструменты', text: 'Упражнения и трекеры помогают применять материал в повседневной жизни.' },
];

export const SPEAKER = {
  name: 'ИЛЬЯ КИНИЩУК (демо)',
  role: 'Психолог-консультант и автор курсов (вымышленный персонаж)',
  facts: [
    { value: '10+', label: 'лет демо-практики' },
    { value: '900+', label: 'демо-консультаций' },
    { value: '40+', label: 'демо-выступлений' },
  ],
};

export const FAQ = [
  { q: 'Сколько времени у меня есть доступ к курсу?', a: 'В демо-версии доступ описан как бессрочный. Окончательные условия будут в оферте.' },
  { q: 'Нужно ли присутствовать на уроках онлайн?', a: 'Нет. Уроки доступны в записи в удобное время.' },
  { q: 'Можно ли задать вопрос специалисту?', a: 'В демо-версии вопросы принимаются через форму в разделе «Контакты». Реальной отправки нет.' },
  { q: 'Что если курс не подойдёт?', a: 'Демо-пример: возврат возможен в течение 14 дней, если материал просмотрен не более чем на 20%. Юридические условия будут подготовлены отдельно.' },
];

export const ARTICLES = [
  { id: 'a1', title: 'Как вести дневник состояний без самокритики', readMinutes: 6 },
  { id: 'a2', title: 'Что такое границы и почему их трудно назвать', readMinutes: 8 },
  { id: 'a3', title: 'Памятка: когда стоит обратиться к специалисту', readMinutes: 4 },
];

export const SERVICES = [
  { id: 'individual', title: 'Индивидуальная консультация', format: 'Онлайн или офлайн, 50 минут' },
  { id: 'couple', title: 'Консультация для пар', format: 'Онлайн, 60 минут' },
  { id: 'career', title: 'Работа с выгоранием и карьерными переходами', format: 'Онлайн, 50 минут' },
];

export const STAFF = [
  { id: 'u-owner', name: 'Елена Соколова (демо)', role: 'owner' },
  { id: 'u-admin', name: 'Игорь Левин (демо)', role: 'admin' },
  { id: 'u-psych', name: 'Мария Орлова (демо)', role: 'psychologist' },
  { id: 'u-course', name: 'Павел Громов (демо)', role: 'course-manager' },
  { id: 'u-support', name: 'Анна Кузьмина (демо)', role: 'support' },
  { id: 'u-analyst', name: 'Дмитрий Фёдоров (демо)', role: 'analyst' },
  { id: 'u-observer', name: 'Ольга Белова (демо)', role: 'observer' },
];

export const ROLES = {
  owner: { label: 'Владелец', sections: ['overview', 'staff', 'courses', 'lessons', 'content', 'tasks', 'crm', 'psych', 'analytics', 'settings'] },
  admin: { label: 'Администратор', sections: ['overview', 'staff', 'courses', 'lessons', 'content', 'tasks', 'crm', 'analytics', 'settings'] },
  psychologist: { label: 'Психолог', sections: ['overview', 'crm', 'psych', 'tasks'] },
  'course-manager': { label: 'Менеджер курсов', sections: ['overview', 'courses', 'lessons', 'content', 'tasks'] },
  support: { label: 'Поддержка', sections: ['overview', 'crm', 'tasks'] },
  analyst: { label: 'Аналитик', sections: ['overview', 'analytics'] },
  observer: { label: 'Наблюдатель', sections: ['overview'] },
};

export const CONTACT_STATUSES = ['Новое обращение', 'Ответили', 'Записан', 'Консультация проведена', 'Не актуально'];
export const CONTACT_SOURCES = ['Сайт', 'Рекомендация', 'Соцсети', 'Курс', 'Мессенджер'];
export const CHANNELS = ['Email', 'Телефон', 'Мессенджер', 'Соцсеть'];

export const SEED_CONTACTS = [
  { id: 'c-001', name: 'Анна Петрова', email: 'anna.petrova@example.test', phone: '+7 900 000-01-01', channel: 'Email', social: 'Telegram @anna_demo', source: 'Сайт', services: ['individual'], status: 'Ответили', owner: 'u-support', createdAt: '2026-10-01', notes: 'Просила писать по email в первой половине дня.', interactions: [{ date: '2026-10-02', text: 'Ответили на форму, назначен звонок.' }], tasks: [{ id: 't1', text: 'Напомнить о записи', due: '2026-10-16', done: false }] },
  { id: 'c-002', name: 'Борис Миронов', email: 'boris.demo@example.test', phone: '+7 900 000-02-02', channel: 'Телефон', social: '', source: 'Рекомендация', services: ['career'], status: 'Записан', owner: 'u-admin', createdAt: '2026-10-04', notes: 'Предпочитает звонки после 18:00.', interactions: [], tasks: [] },
  { id: 'c-003', name: 'Светлана Ковалёва (демо)', email: 'svetlana.demo@example.test', phone: '+7 900 000-03-03', channel: 'Мессенджер', social: 'WhatsApp', source: 'Курс', services: ['individual', 'couple'], status: 'Новое обращение', owner: 'u-support', createdAt: '2026-10-10', notes: '', interactions: [], tasks: [{ id: 't2', text: 'Ответить на вопрос о курсе', due: '2026-10-15', done: false }] },
];

export const CONSULTATION_STATUSES = ['Запланирована', 'Проведена', 'Перенесена'];

export const SEED_CLIENTS = [
  { id: 'cl-01', displayName: 'Клиент 01 (демо)', requestSummary: 'Трудности с откладыванием задач' },
  { id: 'cl-02', displayName: 'Клиент 02 (демо)', requestSummary: 'Напряжение в отношениях на работе' },
  { id: 'cl-03', displayName: 'Клиент 03 (демо)', requestSummary: 'Выгорание после смены работы' },
];

// Профессиональные записи отделены от контактов CRM: здесь нет телефонов и email.
export const SEED_CONSULTATIONS = [
  {
    id: 'k-101',
    clientId: 'cl-01',
    date: '2026-10-08',
    status: 'Проведена',
    clientRequest: 'Хочет понять, почему задачи откладываются до последнего момента.',
    summary: 'Обсуждали повторяющийся цикл: большой объём задач, избегание, вина, поздняя работа ночью. Демонстрационная запись.',
    quotes: ['«Я знаю, что надо начать, но не могу сесть»'],
    facts: ['Клиент отметил три дедлайна за месяц', 'Сон около шести часов'],
    hypotheses: ['Возможно, перфекционизм повышает порог начала задачи (гипотеза, требует проверки)'],
    workDone: 'Разобрали один эпизод по схеме ситуация — мысль — действие.',
    agreedActions: ['Вести журнал ситуаций 5 дней'],
    homework: 'Журнал из трёх строк после каждого отложенного дела.',
    nextQuestions: ['Что помогает начать, даже если сложно?'],
  },
  {
    id: 'k-102',
    clientId: 'cl-02',
    date: '2026-10-12',
    status: 'Запланирована',
    clientRequest: 'Сложный разговор с руководителем, который повторяется.',
    summary: 'Предварительно: клиент хочет подготовиться к следующему разговору.',
    quotes: [],
    facts: ['Разговоры происходят раз в две недели'],
    hypotheses: [],
    workDone: '',
    agreedActions: [],
    homework: '',
    nextQuestions: ['Как клиент обычно завершает такие разговоры?'],
  },
  {
    id: 'k-103',
    clientId: 'cl-03',
    date: '2026-09-28',
    status: 'Проведена',
    clientRequest: 'Снижение энергии после перехода на новую роль.',
    summary: 'Демонстрационная запись: обсуждали нагрузку и границы рабочего времени.',
    quotes: ['«Раньше я отдыхал, теперь это просто пауза между задачами»'],
    facts: ['Рабочий день длится около 11 часов'],
    hypotheses: ['Возможна связь с отсутствием границ после работы (гипотеза)'],
    workDone: 'Составили список источников восстановления.',
    agreedActions: ['Одна вечерняя пауза без экранов'],
    homework: 'Отметить три момента дня, когда было спокойно.',
    nextQuestions: ['Что изменилось за неделю?'],
  },
];

// Аналитика: 400 демонстрационных консультаций (только тестовые числа).
// Проблемы: A — 200, B — 200. Подходы: A — 50, B — 10, C — 100, остальные — 240.
// Клиентов 140 уникальных; рекомендации и повторные визиты одного клиента не считаются новыми клиентами.
function seeded(seed) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

function buildAnalyticsSeed() {
  const rand = seeded(20261015);
  const approaches = [
    ...Array(50).fill('Подход A'),
    ...Array(10).fill('Подход B'),
    ...Array(100).fill('Подход C'),
    ...Array(240).fill('Прочие / не классифицированы'),
  ];
  for (let i = approaches.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    [approaches[i], approaches[j]] = [approaches[j], approaches[i]];
  }
  const start = new Date('2026-01-01T00:00:00').getTime();
  const end = TODAY.getTime();
  return Array.from({ length: 400 }, (_, index) => {
    const date = new Date(start + rand() * (end - start));
    return {
      id: `s-${index + 1}`,
      clientId: `cl-${String((index % 140) + 1).padStart(3, '0')}`,
      date: date.toISOString().slice(0, 10),
      problem: index < 200 ? 'Проблема A' : 'Проблема B',
      approach: approaches[index],
    };
  });
}

export const ANALYTICS_CONSULTATIONS = buildAnalyticsSeed();

export const ANALYTICS_EXTRA = {
  assignedTasks: 520,
  completedTasks: 388,
  completedCourses: 96,
  averageCourseProgress: 47,
  purchases: 132,
  revenue: 612400,
  refunds: 9,
  refundAmount: 43500,
};
