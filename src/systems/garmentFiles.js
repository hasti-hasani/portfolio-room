import portfolio from '../content.js';

// Keep only the compressed GLBs here. The viewer owns decoded scenes and GPU resources.
const files = new Map();

function download(url, priority) {
  if (!files.has(url)) {
    const request = fetch(url, { priority }).then(async response => {
      if (!response.ok) throw new Error(`Garment request failed: ${response.status}`);
      const data = await response.arrayBuffer();
      const header = new DataView(data);
      if (data.byteLength < 12 || header.getUint32(0, true) !== 0x46546c67 ||
          header.getUint32(8, true) !== data.byteLength) throw new Error('Invalid garment file');
      return data;
    }).catch(error => {
      files.delete(url);
      throw error;
    });
    files.set(url, request);
  }
  return files.get(url);
}

export async function garmentFile(url) {
  // A selection can join a preload. Retry immediately if that speculative request failed.
  if (files.has(url)) {
    try { return await files.get(url); } catch { /* retry below */ }
  }
  return download(url, 'high');
}

function idle() {
  return new Promise(resolve => {
    if (window.requestIdleCallback) window.requestIdleCallback(resolve, { timeout: 2000 });
    else setTimeout(resolve, 250);
  });
}

export async function preloadGarments() {
  for (const { model } of portfolio.garments) {
    if (!model || files.has(model)) continue;
    await idle();
    while (document.hidden) {
      await new Promise(resolve => document.addEventListener('visibilitychange', resolve, { once: true }));
    }
    const network = navigator.connection;
    if (network?.saveData || ['slow-2g', '2g'].includes(network?.effectiveType)) return;
    try { await download(model, 'low'); } catch { /* optional; the viewer can retry */ }
  }
}
