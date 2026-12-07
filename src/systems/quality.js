// Automatic quality: reduce the number of pixels drawn when sustained motion runs slowly.
import { HQ } from '../config.js';
import { $ } from '../util.js';
import { state } from '../core/state.js';
import { invalidate } from '../core/frame.js';
import { renderer, START_DPR, setPixelRatio } from '../core/renderer.js';

const perf = { t: 0, frames: 0, manual: false, drew: false };
const resolutions = [1.25, 1, 0.85, 0.7];

function showQuality() {
  const el = $('#quality');
  const lowered = renderer.getPixelRatio() < START_DPR;
  el.textContent = `Quality: ${HQ ? (lowered ? 'Medium' : 'High') : 'Basic'}`;
  el.title = !HQ ? 'Plain colours: open the page from a server to see the full textures'
    : `Rendering at ${Math.round(renderer.getPixelRatio() * 100)}% resolution`
      + (lowered ? ' · Click to restore full resolution' : '');
}

export function initQuality() {
  showQuality();
  // Lowered and the visitor disagrees: back to the starting quality, and no more automatic changes
  $('#quality').addEventListener('click', () => {
    if (renderer.getPixelRatio() >= START_DPR) return;
    perf.manual = true;
    setPixelRatio(START_DPR);
    invalidate();
    showQuality();
  });
}

export function checkPerf(raw, drawn) {
  const steady = drawn && perf.drew;   // only back-to-back drawn frames say how fast the device draws
  perf.drew = drawn;
  if (!steady || perf.manual || state.mode !== 'play' || document.hidden) return;
  const next = resolutions.find(r => r < renderer.getPixelRatio());
  if (next === undefined) return;
  perf.t += raw; perf.frames++;
  if (perf.t < 2) return;
  const fps = perf.frames / perf.t;
  perf.t = perf.frames = 0;
  if (fps < 52) {
    setPixelRatio(next);
    invalidate();
    showQuality();
  }
}
