const portrait = document.querySelector('.hiker');
const arm = portrait.querySelector('.arm');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
let visible = false;
let timer;
let gesture;

function wave() {
  const raised = 'rotate(-45deg)';
  const easing = 'ease-in-out';
  gesture = arm.animate([
    { transform: 'rotate(0deg)', easing },
    { transform: raised, offset: 2 / 7 },
    { transform: raised, offset: 5 / 7, easing },
    { transform: 'rotate(0deg)' },
  ], 7000);
  gesture.onfinish = () => {
    timer = setTimeout(wave, 24000 + Math.random() * 18000);
  };
}

function sync() {
  const active = visible && !document.hidden && !reduced.matches;
  if (active === portrait.classList.contains('active')) return;
  portrait.classList.toggle('active', active);
  if (active) {
    timer = setTimeout(wave, 700);
  } else {
    clearTimeout(timer);
    gesture?.cancel();
  }
}

Promise.all([...portrait.querySelectorAll('img')].map(img => img.decode())).then(() => {
  new IntersectionObserver(([entry]) => {
    visible = entry.intersectionRatio >= 0.5;
    sync();
  }, { threshold: 0.5 }).observe(portrait);
  reduced.addEventListener('change', sync);
  document.addEventListener('visibilitychange', sync);
}).catch(() => {
  const fallback = new Image();
  fallback.src = './illustrations/portrait.webp';
  fallback.className = 'body';
  fallback.alt = '';
  portrait.replaceChildren(fallback);
});
