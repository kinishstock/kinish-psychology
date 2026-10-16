// Вспомогательная функция прогресса. Данные прогресса и упражнений хранятся на сервере (см. js/progress-client.js).

export function courseProgressPercent(course, progress) {
  const lessons = course.modules.flatMap((m) => m.lessons);
  if (!lessons.length) return 0;
  const done = lessons.filter((l) => progress?.lessons?.[l.id]).length;
  return (done / lessons.length) * 100;
}
