// Entry point: builds the studio in a fixed order, then starts the loop.
import P from './content.js';
import { HQ } from './config.js';
import { $ } from './util.js';
import { state } from './core/state.js';
import { frame, invalidate, shadows } from './core/frame.js';
import { renderer, scene, camera, createRenderer } from './core/renderer.js';
import { manager, lateManager } from './core/loaders.js';
import { textTextures } from './core/build.js';

import { buildLights } from './world/lights.js';
import { buildRoom } from './world/room.js';
import { buildWindow } from './world/window.js';
import { buildDoor, door } from './world/door.js';
import { buildRug } from './world/rug.js';
import { buildPlants } from './world/plants.js';
import { buildDesk } from './world/desk.js';
import { buildComputer } from './world/computer.js';
import { buildCertificates } from './world/certificates.js';
import { buildBookshelf } from './world/bookshelf.js';
import { buildRack, hangers } from './world/rack.js';
import { buildWhiteboard } from './world/whiteboard.js';
import { buildSpeaker, speakerIt, woofer, tweeter, led } from './world/speaker.js';
import { buildLounge } from './world/lounge.js';
import { buildPaintings } from './world/paintings.js';
import { buildCat } from './world/cat.js';

import { makeInteractive } from './systems/interactives.js';
import { buildMarker, marker } from './systems/player.js';
import { initInput } from './systems/interaction.js';
import { initMood, warmMoods } from './systems/mood.js';
import { toggleMusic } from './systems/music.js';
import { sound, startAudio, playClick, preloadSounds, initSoundButton } from './systems/audio.js';
import { mergeStatic, addContactShadows, MAP_KEYS } from './systems/optimize.js';
import { initQuality } from './systems/quality.js';
import { initPicking } from './systems/picking.js';
import { startLoop } from './systems/loop.js';
import { mark } from './systems/stats.js';
import { openPanel, closePanel } from './ui/panels.js';
import { openSimple } from './ui/simple.js';

document.title = P.owner && P.owner !== 'Your Name' ? `${P.owner} — Studio` : 'My Studio';
$('#panel-close').addEventListener('click', closePanel);

try {
  createRenderer($('#scene'));
} catch (err) {
  // No WebGL: show everything as a plain page instead
  $('#intro').classList.add('hidden');
  openSimple(false);
  throw err;
}

// ---------- build the room ----------
// The order matters: pieces that use the shared random sequence (floor, curtains, plants, books, garments)
// must take their numbers in the same order every time, or they would look different.
preloadSounds();
mark('start');
buildLights();
buildRoom();
buildWindow();
buildDoor();
buildRug();
buildPlants();
buildDesk();
buildComputer();
buildCertificates();
buildBookshelf();
buildRack();
buildWhiteboard();
const exit = makeInteractive(door, 'exit', 'Exit', [0.8, 2.26, 2.45], [0.8, 1.15, 0.8, 1.25, 2.5]);
exit.action = () => openPanel('exit');
buildSpeaker();
speakerIt.action = toggleMusic;   // the speaker plays in place, no walking
buildLounge();
buildPaintings();
buildCat();      // after all the furniture: the cat walks round every collider added so far
buildMarker();
mark('build');

// Redraw the painted textures with text once the web fonts arrive
Promise.all([
  document.fonts.load('46px "DM Serif Display"'),
  document.fonts.load('22px "DM Sans"'),
]).catch(() => {}).finally(() => { textTextures.forEach(t => t.redraw()); invalidate(); });

// ---------- make it cheap to draw ----------
// Things that move cast no shadow (they would force the shadow map to be redrawn) and are never merged
const KEEP_APART = new Set([door, ...hangers, woofer, tweeter, led, marker]);
for (const o of KEEP_APART) o.traverse(m => { m.castShadow = false; });
addContactShadows();
scene.updateMatrixWorld(true);
mergeStatic(scene, KEEP_APART);
mark('merge');
initPicking();

initMood();
initQuality();
initInput();
initSoundButton($('#sound-btn'));
startLoop();

// Temporary fitting room preview on local refresh.

// ---------- intro: "Step inside", then walk in through the door ----------
const enter = $('#enter');
enter.addEventListener('click', () => {
  $('#intro').classList.add('hidden');
  if (sound.on) startAudio();   // this click is the user gesture browsers require before playing sound
  playClick();
  state.mode = 'intro';
  state.introT = state.introWait = 0;
});

// Before the visitor steps in, every shader is built and every texture is sent to the graphics card — otherwise
// each happens the first time a thing comes into view, and the first turns of the head stutter.
function ready() {
  mark('textures');
  enter.textContent = 'Almost ready…';

  scene.traverse(o => [o.material].flat().forEach(m => m && MAP_KEYS.concat('envMap').forEach(k => m[k]?.isTexture && renderer.initTexture(m[k]))));
  renderer.compileAsync(scene, camera).catch(() => {}).finally(() => {
    enter.disabled = false; enter.textContent = 'Step inside';
    mark('shaders');
    frame.hold = false; invalidate();   // first frame: the room appears behind the card
    if (import.meta.env.DEV && ['#wardrobe', '#memories'].includes(location.hash)) {
      $('#intro').classList.add('hidden');
      state.mode = 'play';
      openPanel(location.hash === '#memories' ? 'memories' : 'garments');
    }
    // then, without holding up the visitor, the shaders for the other mood (see systems/mood.js)
    (window.requestIdleCallback || setTimeout)(() => warmMoods(camera));
    registerOffline();
  });
}

// Production only (in development it would serve stale modules): see public/sw.js. Once registered, the worker is
// told which files this visit already loaded, and again a little later for the paintings and the plant model.
function registerOffline() {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator) || !location.protocol.startsWith('http')) return;
  const loaded = () => performance.getEntriesByType('resource').map(r => r.name).filter(u => /\/(static|assets)\//.test(u));
  navigator.serviceWorker.register('../sw.js').then(() => navigator.serviceWorker.ready).then(reg => {
    reg.active?.postMessage({ cache: loaded() });
    setTimeout(() => reg.active?.postMessage({ cache: loaded() }), 20000);
  }).catch(() => {});
}

lateManager.onProgress = invalidate;   // a painting came in
if (HQ) {
  manager.onProgress = (url, done, total) => {
    shadows.dirty = true;
    invalidate();
    if (enter.disabled) enter.textContent = `Preparing the studio… ${Math.round(done / total * 100)}%`;
  };
  manager.onLoad = ready;
} else ready();

