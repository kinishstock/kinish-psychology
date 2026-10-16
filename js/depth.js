// Эффект глубины: стены и фон реагируют на положение указателя мыши. Камера не используется.
const root = document.documentElement;
const SMOOTH = 0.08; // чем меньше, тем плавнее и «тяжелее» движение

let target = { x: 0, y: 0 };
let current = { x: 0, y: 0 };

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
// Эффект только на устройствах с точным указателем (ноутбуки и десктопы) и без запроса на уменьшение движения.
const canUse = () => window.matchMedia('(pointer: fine)').matches && !reduceMotion.matches;

function paint() {
  current = {
    x: current.x + (target.x - current.x) * SMOOTH,
    y: current.y + (target.y - current.y) * SMOOTH,
  };
  const { x, y } = current;
  root.style.setProperty('--gx', x.toFixed(4));
  root.style.setProperty('--gy', y.toFixed(4));
  // Поверхность видна с той стороны, куда смотрит указатель: влево — левая стена, вниз — пол.
  root.style.setProperty('--wall-l', Math.max(0, -x).toFixed(3));
  root.style.setProperty('--wall-r', Math.max(0, x).toFixed(3));
  root.style.setProperty('--wall-t', Math.max(0, -y).toFixed(3));
  root.style.setProperty('--wall-b', Math.max(0, y).toFixed(3));
  requestAnimationFrame(paint);
}

function onPointer(event) {
  target = {
    x: (event.clientX / window.innerWidth) * 2 - 1,
    y: (event.clientY / window.innerHeight) * 2 - 1,
  };
}

// Вызывается один раз при старте приложения.
export function initDepth() {
  if (!canUse()) return;
  root.dataset.depth = 'pointer';
  window.addEventListener('pointermove', onPointer, { passive: true });
  requestAnimationFrame(paint);
}
