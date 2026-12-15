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

async function showHero() {
  const hero = portrait.closest('.hero');
  const garden = hero.querySelector('.garden');
  const layers = [...portrait.querySelectorAll('img')];
  const gardenReady = garden.decode().catch(() => {});
  try {
    await Promise.all(layers.map(image => image.decode()));
  } catch {
    const fallback = new Image();
    fallback.src = './illustrations/portrait.webp';
    fallback.className = 'body';
    fallback.alt = '';
    await fallback.decode().catch(() => {});
    portrait.replaceChildren(fallback);
    return;
  } finally {
    await gardenReady;
    await new Promise(resolve => requestAnimationFrame(resolve));
    await document.fonts.ready;
    hero.classList.add('ready');
    document.documentElement.classList.remove('loading');
  }

  new IntersectionObserver(([entry]) => {
    visible = entry.intersectionRatio >= 0.5;
    sync();
  }, { threshold: 0.5 }).observe(portrait);
  reduced.addEventListener('change', sync);
  document.addEventListener('visibilitychange', sync);
}

showHero();
