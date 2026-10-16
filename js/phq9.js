// PHQ-9: скрининг симптомов депрессии (Kroenke, Spitzer, Williams, 2001). Не диагноз.
// Баллы: 0–27 (сумма 9 пунктов, каждый 0–3). Результат не сохраняется и никуда не отправляется.
export const PHQ9_SOURCE = {
  citation: 'Kroenke K, Spitzer RL, Williams JB. The PHQ-9: validity of a brief depression severity measure. J Gen Intern Med. 2001;16(9):606–613.',
  doi: 'https://doi.org/10.1046/j.1525-1497.2001.016009606.x',
  official: 'https://www.phqscreeners.com/select-screener',
};

// Полоски баллов (стандартные границы PHQ-9).
export const PHQ9_BANDS = [
  { max: 4, key: 'tests.band0' },
  { max: 9, key: 'tests.band1' },
  { max: 14, key: 'tests.band2' },
  { max: 19, key: 'tests.band3' },
  { max: 27, key: 'tests.band4' },
];

export const PHQ9_ITEM_COUNT = 9;

// answers: массив из 9 чисел 0–3. Возвращает null, если ответы неполные или некорректные.
export function scorePhq9(answers) {
  if (!Array.isArray(answers) || answers.length !== PHQ9_ITEM_COUNT) return null;
  if (!answers.every((v) => Number.isInteger(v) && v >= 0 && v <= 3)) return null;
  const total = answers.reduce((sum, v) => sum + v, 0);
  const band = PHQ9_BANDS.find((b) => total <= b.max);
  // Пункт 9 — мысли о смерти или самоповреждении: при любом ответе выше 0 показываем срочную помощь.
  return { total, bandKey: band.key, item9: answers[8] > 0 };
}
