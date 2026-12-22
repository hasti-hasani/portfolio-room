// The side panel that opens for each object, filled from content.js
import { addWardrobeMusic } from './wardrobeMusic.js';
import { wardrobeSpeech } from './wardrobeSpeech.js';
import P from '../content.js';
import { renderMemories } from './memories.js';
import { $, h } from '../util.js';
import { state } from '../core/state.js';
import { closeUp } from '../systems/player.js';
import { openViewer, disposeViewer, setViewerColors, setViewerFaceFocus } from './viewer.js';

const meta = item => [item.venue || item.issuer, item.year].filter(Boolean).join(' · ');
const thumb = (item, fallback) => item.image
  ? h('div', { class: 'thumb' }, h('img', { src: item.image, alt: item.title || '', loading: 'lazy' }))
  : h('div', { class: 'thumb', style: item.color ? `background: linear-gradient(135deg, ${item.color}, #fbf1ea)` : '' }, fallback);

function card(item, { image = true, linkText = 'Open' } = {}) {
  return h('article', { class: 'card' },
    image ? thumb(item, 'Add an image in content.js') : null,
    h('div', { class: 'body' },
      h('h3', {}, item.title || 'Untitled'),
      meta(item) ? h('div', { class: 'meta' }, meta(item)) : null,
      item.summary ? h('p', {}, item.summary) : null,
      item.tags?.length ? h('div', { class: 'tags' }, item.tags.map(t => h('span', { class: 'tag' }, t))) : null,
      h('div', { class: 'actions' }, item.link ? h('a', { class: 'small-btn', href: item.link, target: '_blank', rel: 'noopener' }, `${linkText} →`) : null)));
}

export const PANELS = {
  exit: {
    title: 'Leave the studio?',
    render: el => el.append(
      h('p', { style: 'line-height:1.6; margin-top:0' }, 'The door leads back to my main site. Thanks for visiting!'),
      h('div', { class: 'actions' },
        h('a', { class: 'btn', href: '../#About' }, 'Back to my site'),
        h('button', { class: 'btn ghost', onclick: closePanel }, 'Stay a little longer'))),
  },
  projects: { title: 'Projects', render: el => (P.projects || []).forEach(p => el.append(card(p, { linkText: p.linkText || 'View case study' }))) },
  articles: { title: 'Articles', render: el => (P.articles || []).forEach(a => el.append(card(a, { image: false, linkText: 'Read' }))) },
  certificates: { title: 'Certificates', render: el => el.append(h('div', { class: 'grid' }, (P.certificates || []).map(c => card(c, { linkText: 'View certificate' })))) },
  memories: { title: 'Through my lens', render: renderMemories },
  garments: {
    title: 'Digital Atelier',
    render: el => {
      const garments = P.garments || [];
      if (el.id !== 'panel-body') {
        el.append(h('div', { class: 'grid' }, garments.map(garment => card(garment, { image: false }))));
        return;
      }
      const character = h('div', { class: 'wardrobe-character' });
      const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
      const curtains = [h('span'), h('span')];
      const lights = h('div', { class: 'wardrobe-lights', 'aria-hidden': 'true', hidden: true },
        Array.from({ length: 3 }, (_, i) => h('div', { style: `--start: ${-i * 1.4}s` },
          Array.from({ length: 5 }, (_, j) => h('span', {
            style: `--lag: ${j * 0.05}s; --phase: ${(i * 33 + 100 - j * 3) % 100}%`,
          })))));
      const stage = h('div', { class: 'wardrobe-stage' }, character, lights,
        h('div', { class: 'wardrobe-curtains', 'aria-hidden': 'true' }, curtains));
      addWardrobeMusic(stage, $('#panel'));
      const speech = wardrobeSpeech(stage, $('#panel'));
      const status = h('p', { class: 'wardrobe-status', role: 'status', hidden: true });
      const clothing = h('div', { class: 'wardrobe-menu', role: 'group', 'aria-label': 'Clothing' });
      const colors = { skin: '#ffffff', eyes: null, hair: null };
      const swatches = (label, key, options) => {
        const group = h('div', { class: 'wardrobe-swatches', role: 'group', 'aria-label': label });
        const selectedName = h('span', { class: 'wardrobe-color-name' }, options[0][0]);
        for (const [name, preview, color] of options) {
          group.append(h('button', {
            type: 'button', 'aria-label': name, title: name, style: `--swatch: ${preview}`,
            'aria-pressed': String(colors[key] === color),
            onclick: event => {
              for (const button of group.children) button.setAttribute('aria-pressed', String(button === event.currentTarget));
              if (colors[key] !== color) speech.recolor();
              colors[key] = color;
              selectedName.textContent = name;
              setViewerColors(character, colors);
            },
          }));
        }
        return h('div', { class: 'wardrobe-color' }, h('div', { class: 'wardrobe-color-heading' },
          h('strong', {}, label), selectedName), group);
      };
      const skinSection = h('div', { class: 'wardrobe-appearance-section', hidden: true },
        swatches('Skin color', 'skin', [
          ['Original skin', '#e7c7b9', '#ffffff'],
          ['Warm beige', '#d2a183', '#ecc6a6'],
          ['Tan', '#b37c5f', '#d2a184'],
          ['Brown', '#875542', '#ac7964'],
          ['Deep brown', '#623e34', '#875b4e'],
        ]));
      const hairSection = h('div', { class: 'wardrobe-appearance-section' },
        swatches('Hair color', 'hair', [
          ['Original hair', '#38241f', null],
          ['Soft black', '#241e23', '#282129'],
          ['Chestnut', '#6c4131', '#743f2b'],
          ['Copper', '#a76240', '#b95e32'],
          ['Honey blonde', '#cda36c', '#e7b77c'],
          ['Silver', '#b5b2bb', '#c5c2cc'],
        ]));
      const eyesSection = h('div', { class: 'wardrobe-appearance-section', hidden: true },
        swatches('Eye color', 'eyes', [
          ['Original eyes', '#767663', null],
          ['Brown eyes', '#734932', '#9d6343'],
          ['Green eyes', '#587456', '#6b9d65'],
          ['Blue eyes', '#557c9c', '#689dc9'],
          ['Gray eyes', '#82878d', '#a8afb7'],
        ]));
      const categories = h('div', { class: 'wardrobe-categories', role: 'group', 'aria-label': 'Appearance category' });
      const sections = [['Hair', hairSection], ['Eyes', eyesSection], ['Skin', skinSection]];
      for (const [label, section] of sections) {
        categories.append(h('button', {
          type: 'button', 'aria-pressed': String(!section.hidden),
          onclick: event => {
            for (const [, panel] of sections) panel.hidden = panel !== section;
            for (const button of categories.children) button.setAttribute('aria-pressed', String(button === event.currentTarget));
          },
        }, label));
      }
      const appearanceOptions = h('div', { hidden: true }, categories, sections.map(([, section]) => section));
      const clothingTab = h('button', { type: 'button', 'aria-pressed': 'true', onclick: () => showOptions(false) }, 'Clothing');
      const appearanceTab = h('button', { type: 'button', 'aria-pressed': 'false', onclick: () => showOptions(true) }, 'Appearance');
      const showOptions = appearance => {
        speech.focus(appearance);
        setViewerFaceFocus(character, appearance);
        clothing.hidden = appearance;
        appearanceOptions.hidden = !appearance;
        clothingTab.setAttribute('aria-pressed', String(!appearance));
        appearanceTab.setAttribute('aria-pressed', String(appearance));
      };
      let curtainAnimations = [];
      const sweep = (closing, duration) => curtains.map((curtain, index) => {
        const hidden = `translateX(${index === 0 ? -101 : 101}%)`;
        const shown = 'translateX(0)';
        const frames = closing ? [getComputedStyle(curtain).transform, shown] : [shown, hidden];
        return curtain.animate(frames.map(transform => ({ transform })), {
          duration, easing: 'ease-in-out', fill: 'both',
        });
      });
      let latest = 0;
      let outfitIndex = -1;
      const select = async nextOutfit => {
        if (nextOutfit === outfitIndex && status.hidden) return;
        speech.changing();
        const initial = outfitIndex < 0;
        lights.hidden = !initial;
        const request = ++latest;
        curtainAnimations.forEach(animation => animation.cancel());
        curtainAnimations = [];
        status.textContent = 'Loading look…';
        status.hidden = false;
        const shown = await openViewer(garments[nextOutfit], character, {
          beforeShow: async () => {
            if (request !== latest || !stage.isConnected) return false;
            if (initial || motion.matches) return true;
            curtainAnimations = sweep(true, 180);
            const results = await Promise.allSettled(curtainAnimations.map(animation => animation.finished));
            return stage.isConnected && results.every(result => result.status === 'fulfilled');
          },
        });
        if (request !== latest || !stage.isConnected) return;
        if (curtainAnimations.length) {
          const closed = curtainAnimations;
          curtainAnimations = sweep(false, 240);
          closed.forEach(animation => animation.cancel());
        }
        lights.hidden = true;
        status.hidden = shown;
        if (shown) {
          outfitIndex = nextOutfit;
          speech.shown(garments[nextOutfit].title, initial || motion.matches ? 0 : 250);
          for (const [index, button] of Array.from(clothing.children).entries()) button.setAttribute('aria-pressed', String(index === outfitIndex));
        } else {
          status.textContent = 'Could not load the look. Select it to retry.';
        }
      };
      if (garments.length) {
        garments.forEach((garment, index) => clothing.append(h('button', {
          type: 'button', 'aria-pressed': 'false', onclick: () => select(index),
        }, h('img', { class: 'wardrobe-thumbnail', src: garment.image, alt: '', width: 300, height: 360 }),
        h('span', {}, garment.title), h('span', { class: 'wardrobe-selection', 'aria-hidden': 'true' }, '✓'))));
      }
      el.append(h('div', { class: 'wardrobe' }, stage,
        h('p', { class: 'wardrobe-intro' }, 'Explore my 3D fashion designs through an interactive styling experience.'),
        h('div', { class: 'wardrobe-options' },
          h('div', { class: 'wardrobe-tabs', role: 'group', 'aria-label': 'Styling options' }, clothingTab, appearanceTab),
          clothing, appearanceOptions, status)));
      if (clothing.children.length) select(0);
    },
  },
  // the paintings and the rug: picture, artist / origin line and a short text
  ...Object.fromEntries(Object.entries(P.artworks || {}).map(([k, a]) => [`art-${k}`, {
    title: a.title,
    render: el => el.append(
      a.image ? h('img', { class: 'art-img', src: a.image, alt: a.title }) : null,
      a.meta ? h('p', { class: 'art-meta' }, a.meta) : null,
      h('p', { class: 'art-text' }, a.text || '')),
  }])),
};

export function openPanel(key) {
  $('#panel').stopWardrobeMusic?.();
  $('#panel').stopSpeech?.();
  $('#panel').albumCleanup?.();
  disposeViewer();
  const def = PANELS[key];
  $('#panel-title').textContent = def.title;
  const body = $('#panel-body');
  body.replaceChildren();
  body.scrollTop = 0;
  def.render(body);
  state.panel = key;
  const panel = $('#panel');
  panel.classList.toggle('wardrobe-panel', key === 'garments');
  panel.classList.toggle('memory-panel', key === 'memories');
  panel.classList.add('open');
  panel.setAttribute('aria-hidden', 'false');
  $('#panel-close').focus({ preventScroll: true });
}
export function closePanel() {
  $('#panel').stopWardrobeMusic?.();
  $('#panel').stopSpeech?.();
  $('#panel').albumCleanup?.();
  $('#panel-body .wardrobe-lights')?.remove();
  disposeViewer();
  state.panel = null;
  closeUp.tk = 1; closeUp.tox = 0;
  const panel = $('#panel');
  panel.classList.remove('open');
  panel.setAttribute('aria-hidden', 'true');
}
