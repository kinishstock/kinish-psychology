// Лёгкая анимация без библиотек: появление блоков при прокрутке, счётчики, переходы между страницами.
// Уважает prefers-reduced-motion: в этом случае всё сразу видно и без анимации.
const reduceQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
const reduced = () => reduceQuery.matches;

export function motionAllowed() {
  return !reduced() && 'IntersectionObserver' in window;
}

// Вызывается после каждой отрисовки страницы.
export function initMotion(root = document) {
  if (!motionAllowed()) return;
  document.documentElement.classList.add('js-motion');

  const targets = root.querySelectorAll('[data-reveal]:not(.is-visible)');
  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-visible');
        entry.target.querySelectorAll('.stat__value').forEach(countUp);
        observer.unobserve(entry.target);
      });
    },
    { rootMargin: '0px 0px -8% 0px', threshold: 0.12 }
  );
  targets.forEach((el) => observer.observe(el));
}

// Число из текста «1200+» анимируется от нуля до конечного значения; финальный текст не меняется.
function countUp(el) {
  if (el.dataset.counted) return;
  el.dataset.counted = '1';
  const text = el.textContent.trim();
  const match = text.match(/^(\d+)(.*)$/);
  if (!match) return;
  const target = Number(match[1]);
  const suffix = match[2];
  const duration = 1100;
  const start = performance.now();
  const step = (now) => {
    const t = Math.min(1, (now - start) / duration);
    const eased = 1 - Math.pow(1 - t, 3);
    el.textContent = Math.round(target * eased) + (t < 1 ? '' : suffix);
    if (t < 1) requestAnimationFrame(step);
  };
  el.textContent = '0';
  requestAnimationFrame(step);
}

// Плавная смена страниц через View Transitions API, если браузер поддерживает.
export function withPageTransition(update) {
  if (reduced() || !document.startViewTransition) {
    update();
    return;
  }
  const transition = document.startViewTransition(update);
  // Переход может быть прерван следующей навигацией: это штатно, отказ промиса не должен попадать в консоль как ошибка.
  // updateCallbackDone не трогаем: ошибка самой отрисовки должна быть видна.
  for (const promise of [transition.ready, transition.finished]) promise?.catch(() => {});
}
