// Render on demand, with a lower update rate for ambient motion at rest.
// Nothing is drawn at all while nobody can see the studio: a background tab, or — embedded in another page —
// scrolled out of view. The loop stops completely and starts again when it comes back.
import * as THREE from 'three';
import { state } from '../core/state.js';
import { frame, invalidate, shadows } from '../core/frame.js';
import { renderer, scene, camera, canvas, updateRoomProjection } from '../core/renderer.js';
import { updatePlayer, marker } from './player.js';
import { updateHover } from './interaction.js';
import { updateHotspots } from './interactives.js';
import { updateMood, moodChanging } from './mood.js';
import { updateMusic } from './music.js';
import { updateFloatingLights } from '../world/floatingLights.js';
import { updateSteam } from '../world/coffee.js';
import { updateLeaves } from '../world/leaves.js';
import { updateRack, rackMoving } from '../world/rack.js';
import { updateCat, catWantsFrame } from '../world/cat.js';
import { checkPerf } from './quality.js';
import { statsOn, trackStats } from './stats.js';

const clock = new THREE.Clock();
const lastCam = new THREE.Matrix4(), lastProj = new THREE.Matrix4();

let ambientTime = 0;
let covered = false;
let refreshBackground = true;

function needsRender(moved, ambientStep) {
  const busy = state.mode === 'intro' || moodChanging() || rackMoving()
    || marker.material.opacity > 0 || frame.marker > 0   // incl. the frame the marker fades out
    || (ambientStep && catWantsFrame());
  frame.marker = marker.material.opacity;
  if (!(moved || busy || frame.dirty)) return false;
  frame.dirty = false;
  lastCam.copy(camera.matrixWorld); lastProj.copy(camera.projectionMatrix);
  return true;
}

function loop() {
  if (!visible()) { view.running = false; return; }
  requestAnimationFrame(loop);
  // capped at 0.1 s: a lower cap made walking and turning slow down on devices drawing under 20 frames a second
  const raw = clock.getDelta(), dt = Math.min(raw, 0.1);
  const t0 = performance.now(), shadowRedraw = shadows.dirty;

  // Keep audio fades running even while the studio canvas is covered.
  updateMusic(dt, clock.elapsedTime);
  const hiddenRoom = state.panel === 'garments' || state.panel === 'memories' || state.simple;
  if (covered !== hiddenRoom) {
    covered = hiddenRoom;
    updateHotspots();
    invalidate();
  }
  if (covered && !refreshBackground) return;
  if (frame.hold) return;

  updatePlayer(dt);
  camera.updateMatrixWorld();
  updateMood(dt);
  const moved = !lastCam.equals(camera.matrixWorld) || !lastProj.equals(camera.projectionMatrix);
  ambientTime += dt;
  const ambientStep = moved || ambientTime >= 1 / 24;
  if (ambientStep) {
    const step = Math.min(ambientTime, 0.1);
    ambientTime = 0;
    if (state.mode === 'play') updateFloatingLights(step);
    if (updateSteam(camera, clock.elapsedTime) && state.mode === 'play' && !state.panel) invalidate();
    updateLeaves(step);
    updateCat(step);
  }
  updateRack(dt);
  updateHover();
  updateHotspots();

  const drawn = needsRender(moved, ambientStep);
  // Intentional idle pacing is not evidence that the GPU needs lower resolution.
  checkPerf(raw, drawn && moved && !covered);
  if (drawn) {
    if (shadows.dirty) { shadows.dirty = false; renderer.shadowMap.needsUpdate = true; }
    renderer.render(scene, camera);
    refreshBackground = false;
  }
  if (statsOn) trackStats(raw, drawn, performance.now() - t0, drawn && shadowRedraw);
}

const view = { onScreen: true, running: false };
const visible = () => !document.hidden && view.onScreen;
function resume() {
  if (view.running || !visible()) return;
  view.running = true;
  clock.getDelta();   // don't count the paused time as one long frame
  invalidate();
  requestAnimationFrame(loop);
}

export function startLoop() {
  document.addEventListener('visibilitychange', resume);
  new IntersectionObserver(([e]) => { view.onScreen = e.isIntersecting; resume(); }).observe(canvas);
  addEventListener('resize', () => {
    refreshBackground = true;
    updateRoomProjection();
    renderer.setSize(innerWidth, innerHeight);
    invalidate();
  });
  resume();
}
