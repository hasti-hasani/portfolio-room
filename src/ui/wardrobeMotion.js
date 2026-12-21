import { sleepBlink } from './sleepBlink.js';
import * as THREE from 'three';

// Pitch, tilt, presentation turn, sideways glance (degrees), duration (ms).
const poses = {
  'Sleep dress': [3, 0, 4, 2, 2100],
  'Short dress': [0, 3, -5, 4, 1550],
  MATRIX: [0, 0, 4, 5, 1900],
  'Long dress': [-2, 1, 7, 3, 2300],
  HOODY: [0, 0, -3, 6, 1250],
};
const rad = Math.PI / 180;

// CLO exports use different local bone axes. Convert a room-space rotation
// to the bone parent's rest frame so each gesture starts from the fitted pose.
function joint(bone) {
  if (!bone) return () => {};
  const rest = bone.quaternion.clone();
  const parent = bone.parent.getWorldQuaternion(new THREE.Quaternion());
  const inverse = parent.clone().invert();
  const angles = new THREE.Euler();
  const rotation = new THREE.Quaternion();
  return (pitch, yaw, tilt) => {
    rotation.setFromEuler(angles.set(pitch * rad, yaw * rad, tilt * rad));
    bone.quaternion.copy(inverse).multiply(rotation).multiply(parent).multiply(rest);
  };
}

export function wardrobeMotion(view, controls, title) {
  const [pitch, tilt, turn, glance, duration] = poses[title] ?? [0, 0, 3, 3, 1500];
  const model = view.model;
  const head = joint(model.getObjectByName('Head'));
  const eyes = ['Left_eye', 'Right_eye'].map(name => joint(model.getObjectByName(name)));
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let dragging = false, timer, gesture, idleCount = 0;
  const allowed = () => !dragging && !document.hidden && !reduced.matches && !view.pending;
  const blink = title === 'Sleep dress' ? sleepBlink(model) : null;
  let blinkTimer, blinkStart;
  function scheduleBlink() {
    clearTimeout(blinkTimer);
    if (!blink || dragging || document.hidden || reduced.matches) return;
    blinkTimer = setTimeout(() => {
      if (!allowed()) return;
      blinkStart = performance.now();
      view.redraw();
    }, 3000 + Math.random() * 4000);
  }
  function updateBlink() {
    if (blinkStart == null) return;
    const ms = performance.now() - blinkStart;
    if (ms >= 280) {
      blink(0);
      blinkStart = null;
      scheduleBlink();
      return;
    }
    const progress = Math.min(ms / 100, 1, (280 - ms) / 155);
    blink((1 - Math.cos(Math.PI * progress)) / 2);
    view.redraw();
  }
  scheduleBlink();
  function reset() {
    model.rotation.y = 0;
    head(0, 0, 0);
    for (const eye of eyes) eye(0, 0, 0);
  }
  function pause() {
    clearTimeout(blinkTimer);
    if (blinkStart != null) {
      blink(0);
      blinkStart = null;
      view.redraw();
    }
    clearTimeout(timer);
    if (gesture) {
      gesture = null;
      reset();
      view.redraw();
    }
  }
  function idle() {
    clearTimeout(timer);
    if (!allowed()) return;
    timer = setTimeout(() => {
      const side = Math.random() < .5 ? -1 : 1;
      const nod = ++idleCount % 3 === 0;
      play(nod ? 1650 : 950, nod ? pitch * .55 : 0, nod ? tilt * .6 : 0, 0, side * 4);
    }, 4200 + Math.random() * 3500);
  }
  function play(ms, down, lean, spin, look) {
    if (!allowed()) return;
    clearTimeout(timer);
    gesture = { start: performance.now(), ms, down, lean, spin, look };
    view.redraw();
  }
  function sync() { pause(); idle(); scheduleBlink(); }
  function start() { dragging = true; pause(); }
  function end() { dragging = false; idle(); scheduleBlink(); }
  controls.addEventListener('start', start);
  controls.addEventListener('end', end);
  document.addEventListener('visibilitychange', sync);
  reduced.addEventListener('change', sync);
  timer = setTimeout(() => play(duration, pitch, tilt, turn, glance), 270);

  return {
    pause, sync,
    react() {
      pause();
      scheduleBlink();
      play(1050, pitch * .55, tilt * .65, 0, Math.random() < .5 ? -4 : 4);
    },
    update() {
      updateBlink();
      if (!gesture) return;
      const { start, ms, down, lean, spin, look } = gesture;
      const t = (performance.now() - start) / ms;
      if (t >= 1) {
        gesture = null;
        reset();
        idle();
        return;
      }
      const amount = Math.sin(Math.PI * t) ** 2;
      const gaze = Math.sin(Math.PI * Math.min(1, t * 1.45)) ** 2;
      model.rotation.y = spin * rad * amount;
      head(down * amount, 0, lean * amount);
      for (const eye of eyes) eye(down * gaze, look * gaze, 0);
      view.redraw();
    },
    dispose() {
      pause();
      controls.removeEventListener('start', start);
      controls.removeEventListener('end', end);
      document.removeEventListener('visibilitychange', sync);
      reduced.removeEventListener('change', sync);
    },
  };
}
