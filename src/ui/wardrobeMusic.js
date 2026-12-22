import { sound, startAudio } from '../systems/audio.js';
import { music } from '../systems/music.js';
import { h } from '../util.js';

// A slow electric-piano loop in D major. Zero marks a rest.
const bars = [
  [38, [54, 57, 61, 64], [69, 0, 0, 73, 71, 0, 0, 0]],
  [37, [52, 57, 59, 64], [66, 0, 69, 0, 0, 0, 64, 0]],
  [35, [54, 57, 62, 66], [0, 66, 0, 69, 71, 0, 0, 0]],
  [33, [52, 55, 59, 62], [69, 0, 0, 66, 0, 0, 64, 0]],
  [31, [50, 54, 57, 59], [67, 0, 0, 71, 69, 0, 0, 0]],
  [30, [50, 54, 57, 61], [66, 0, 0, 64, 0, 0, 0, 0]],
  [28, [50, 54, 55, 59], [62, 0, 66, 0, 67, 0, 0, 0]],
  [33, [49, 55, 59, 64], [64, 0, 0, 61, 0, 0, 0, 0]],
];
const eighth = 30 / 82;
let enabled = true;

function playLoop() {
  startAudio();
  const ctx = sound.ctx;
  const bus = ctx.createGain();
  bus.connect(sound.master);
  bus.gain.setValueAtTime(0, ctx.currentTime);
  bus.gain.linearRampToValueAtTime(.075, ctx.currentTime + .7);

  function note(time, midi, level, length) {
    const voice = ctx.createOscillator();
    const env = ctx.createGain();
    voice.frequency.value = 440 * 2 ** ((midi - 69) / 12);
    env.gain.setValueAtTime(0, time);
    env.gain.linearRampToValueAtTime(level, time + .012);
    env.gain.exponentialRampToValueAtTime(.0001, time + length);
    voice.connect(env).connect(bus);
    voice.start(time);
    voice.stop(time + length);
  }

  let slot = 0;
  let next = ctx.currentTime + .04;
  function schedule() {
    next = Math.max(next, ctx.currentTime);
    while (next < ctx.currentTime + .55) {
      const [bass, chord, melody] = bars[Math.floor(slot / 8)];
      const beat = slot % 8;
      const time = next;
      if (beat === 0) {
        note(time, bass, .32, 1.65);
        chord.forEach((pitch, i) => note(time + i * .045, pitch, .19, 1.9));
      }
      if (beat === 5) note(time, chord[1], .105, 1.05);
      if (melody[beat]) {
        note(time, melody[beat], .32, 1.04);
        note(time, melody[beat] + 12, .028, .32);
      }
      slot = (slot + 1) % (bars.length * 8);
      next += eighth;
    }
  }
  schedule();
  const timer = setInterval(schedule, 200);
  return () => {
    clearInterval(timer);
    bus.gain.cancelScheduledValues(ctx.currentTime);
    bus.gain.setTargetAtTime(0, ctx.currentTime, .07);
    setTimeout(() => bus.disconnect(), 450);
  };
}

export function addWardrobeMusic(stage, panel) {
  const button = h('button', { type: 'button', class: 'chip-btn wardrobe-music' });
  stage.append(button);
  let stop;
  let context;
  function updateButton() {
    const playing = Boolean(stop) && context?.state === 'running';
    button.textContent = playing ? '♫ Music on' : stop ? '♫ Start music' : '♫ Music off';
    button.setAttribute('aria-pressed', String(playing));
  }
  function resumeOnInteraction(event) {
    if (!stop || document.hidden || !sound.on || music.on || button.contains(event.target)) return;
    if (context.state !== 'running' && context.state !== 'closed') {
      void context.resume().catch(() => {});
    }
  }
  function sync() {
    const on = enabled && sound.on && !music.on;
    if (on && !document.hidden) {
      if (!stop) {
        stop = playLoop();
        context = sound.ctx;
        context.addEventListener('statechange', updateButton);
      }
    } else {
      stop?.();
      stop = undefined;
      context?.removeEventListener('statechange', updateButton);
    }
    updateButton();
  }
  const soundButton = document.querySelector('#sound-btn');
  button.onclick = () => {
    if (stop && context.state !== 'running') {
      void context.resume().catch(() => {});
      return;
    }
    enabled = !stop;
    if (enabled && !sound.on) soundButton.click();
    sync();
  };
  button.hidden = music.on;
  soundButton.addEventListener('click', sync);
  document.addEventListener('visibilitychange', sync);
  document.addEventListener('click', resumeOnInteraction, true);
  document.addEventListener('keydown', resumeOnInteraction, true);
  sync();
  panel.stopWardrobeMusic = () => {
    soundButton.removeEventListener('click', sync);
    document.removeEventListener('visibilitychange', sync);
    document.removeEventListener('click', resumeOnInteraction, true);
    document.removeEventListener('keydown', resumeOnInteraction, true);
    context?.removeEventListener('statechange', updateButton);
    stop?.();
    delete panel.stopWardrobeMusic;
  };
}
