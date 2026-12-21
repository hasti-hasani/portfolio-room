import { h } from '../util.js';
import './wardrobeSpeech.css';

const greetings = ['Hi! Help me pick an outfit!', 'What are we wearing today?', 'Let’s play dress-up!', 'I’ve been waiting for you!'];
const changes = ['Ooh, I like this one!', 'Does this suit me?', 'Where are we going?', 'This might be my favorite.', 'Okay, fashion designer!', 'Should we try something else?'];
const outfits = {
  'Sleep dress': 'Five more minutes…',
  'Short dress': 'It’s giving summer!',
  MATRIX: 'Entering the simulation…',
  'Long dress': 'An invitation to the ball?',
  HOODY: 'Catch me if you can!',
};
const appearance = ['New look, new me!', 'You have good taste.', 'Wait… that’s actually cute!', 'Is that really me?'];
const idle = ['Still deciding?', 'Take your time, darling.', 'I’m not going anywhere.', 'Psst… try another one!'];
const recent = new Set();

export function wardrobeSpeech(stage, panel) {
  const bubble = h('div', { class: 'look-speech', hidden: true, 'aria-hidden': 'true' });
  stage.append(bubble);
  let hideTimer, idleTimer, delay, greeted = false, loading = true, disposed = false;
  let switches = [], lastRush = -Infinity;
  const hide = () => {
    clearTimeout(delay);
    clearTimeout(hideTimer);
    bubble.hidden = true;
  };
  function say(lines, wait = 0) {
    hide();
    delay = setTimeout(() => {
      if (disposed || loading || document.hidden || !stage.isConnected) return;
      const choices = lines.filter(line => !recent.has(line));
      if (!choices.length) return;
      const line = choices[Math.floor(Math.random() * choices.length)];
      recent.add(line);
      if (recent.size > 3) recent.delete(recent.values().next().value);
      bubble.textContent = line;
      bubble.hidden = false;
      hideTimer = setTimeout(hide, 3600);
    }, wait);
  }
  function activity() {
    clearTimeout(idleTimer);
    if (greeted && !loading && !disposed && !document.hidden) {
      idleTimer = setTimeout(() => say(idle), 30000 + Math.random() * 15000);
    }
  }
  function visibility() {
    if (document.hidden) hide();
    activity();
  }
  const events = new AbortController();
  const options = { signal: events.signal, passive: true };
  for (const name of ['pointerdown', 'pointerup', 'keydown', 'wheel', 'click']) {
    panel.addEventListener(name, activity, options);
  }
  for (const name of ['pointerdown', 'wheel']) stage.addEventListener(name, hide, options);
  document.addEventListener('visibilitychange', visibility, options);
  panel.stopSpeech = () => {
    disposed = true;
    events.abort();
    clearTimeout(idleTimer);
    hide();
    bubble.remove();
    delete panel.stopSpeech;
  };
  return {
    changing() {
      loading = true;
      hide();
      clearTimeout(idleTimer);
      const now = performance.now();
      if (greeted) switches = [...switches.filter(t => now - t < 4000), now];
    },
    shown(title, wait) {
      if (disposed) return;
      loading = false;
      const now = performance.now();
      if (!greeted) {
        greeted = true;
        say(greetings, wait);
      } else if (switches.length >= 3 && now - lastRush > 20000) {
        lastRush = now;
        switches = [];
        say(['Girl, let me breathe!'], wait);
      } else if (Math.random() < 0.3) {
        const specific = outfits[title];
        say(specific && !recent.has(specific) && Math.random() < 0.5 ? [specific] : changes, wait);
      }
      activity();
    },
    focus(closeUp) {
      stage.classList.toggle('look-closeup', closeUp);
      hide();
    },
    recolor() {
      if (greeted && !loading && Math.random() < 0.3) say(appearance);
    },
  };
}
