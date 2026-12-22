import { playSfx } from './audio.js';
import { h } from '../util.js';
import { state } from '../core/state.js';
import { goTo, resolve } from './player.js';
import { greetPuchoo } from '../world/cat.js';
import { interactives, viewFrom } from './interactives.js';
import { showHint, hideHint } from './hint.js';

const stops = [
  ['garments', 'My wardrobe', 'Try on my CLO3D designs and change the styling.'],
  ['articles', 'On the bookshelf', 'Open the books to read my articles.'],
  ['puchoo', 'Meet Puchoo', 'This is my cat, Puchoo. Tap her to say hello after the tour.'],
  ['projects', 'At my desk', 'Select the computer to explore my projects.'],
  ['memories', 'My story', 'Open the little camera to flip through my memories.'],
];

let replay;
export function startTour(restarting = false) {
  if (state.mode !== 'play' || state.panel || state.simple) return;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!replay) {
    replay = h('button', {class:'chip-btn', id:'replay-tour', onclick:()=>startTour(true)}, 'Replay tour');
    document.querySelector('#hud').append(replay);
  }
  hideHint();
  replay.hidden = true;
  state.walk = state.tween = null;
  state.mode = 'tour';
  let index = -1, timer;
  const count = h('small'), title = h('strong'), text = h('span');
  const next = h('button', { onclick: advance });
  count.textContent = 'Studio tour';
  title.textContent = 'Hi, I\u2019m Hasti!';
  text.textContent = 'Welcome to my studio. Let me show you around.';
  next.textContent = 'Start';
  const skip = h('button', { onclick: finish }, 'Skip tour');
  const card = h('section', { id:'room-tour', 'aria-label':'Studio tour' },
    h('div', {'aria-live':'polite'}, count, title, text), h('footer', {}, skip, next));
  function escape(event) {
    if (event.key === 'Escape') finish();
  }
  function finish() {
    clearTimeout(timer);
    state.tween = null;
    state.mode = 'play';
    window.removeEventListener('keydown', escape);
    card.remove();
    replay.hidden = false;
    showHint();
  }
  function advance() {
    clearTimeout(timer);
    if (++index === stops.length) return finish();
    const [key, name, description] = stops[index];
    let view;
    if (key === 'puchoo') {
      const cat = greetPuchoo();
      if (!cat) return advance();
      // Stand toward the open centre of the room and leave space below for the card.
      const angle = Math.atan2(-cat.x, -cat.z);
      const spot = { x: cat.x + Math.sin(angle), z: cat.z + Math.cos(angle) };
      resolve(spot);
      view = viewFrom(spot.x, spot.z, cat.x, -.14, cat.z);
    } else {
      view = interactives.find(item => item.key === key).view;
    }
    count.textContent = 'Studio tour  ·  0' + (index + 1) + ' / 0' + stops.length;
    title.textContent = name;
    text.textContent = description;
    next.textContent = index === stops.length - 1 ? 'Explore' : 'Next →';
    goTo(view, () => {
      if (key === 'puchoo') {
        greetPuchoo();
        playSfx('meow', { gain: 0.65 });
      }
      if (!reduced) timer = setTimeout(advance, 3500);
    });
    if (reduced) state.tween.t = 1;
  }
  document.body.append(card);
  window.addEventListener('keydown', escape);
  if (restarting) advance();
  next.focus({preventScroll:true});
}
