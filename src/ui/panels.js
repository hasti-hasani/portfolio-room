// The side panel that opens for each object, filled from content.js
import P from '../content.js';
import { $, h } from '../util.js';
import { state } from '../core/state.js';
import { closeUp } from '../systems/player.js';
import { openViewer, disposeViewer, wearGarment, twirlViewer } from './viewer.js';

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
  projects: { title: 'Projects', render: el => (P.projects || []).forEach(p => el.append(card(p, { linkText: 'View case study' }))) },
  articles: { title: 'Articles', render: el => (P.articles || []).forEach(a => el.append(card(a, { image: false, linkText: 'Read' }))) },
  certificates: { title: 'Certificates', render: el => el.append(h('div', { class: 'grid' }, (P.certificates || []).map(c => card(c)))) },
  garments: {
    title: 'Studio Fitting Room',
    render: el => {
      const garments = P.garments || [];
      if (el.id !== 'panel-body') {
        el.append(h('div', { class: 'grid' }, garments.map(garment => card(garment, { image: false }))));
        return;
      }
      const character = h('div', { class: 'wardrobe-character' });
      const look = h('strong', { class: 'wardrobe-look', 'aria-live': 'polite' });
      const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
      const spin = h('button', { type: 'button', class: 'wardrobe-spin', onclick: () => {
        twirlViewer(character, motion.matches);
      } }, h('span', { 'aria-hidden': 'true' }, '↻'), 'Twirl');
      const curtains = [h('span'), h('span')];
      const stage = h('div', { class: 'wardrobe-stage' }, character,
        h('div', { class: 'wardrobe-curtains', 'aria-hidden': 'true' }, curtains),
        h('div', { class: 'wardrobe-caption' }, look, h('span', {}, 'Drag left or right to rotate')),
        spin);
      const menu = h('div', { class: 'wardrobe-menu', role: 'group', 'aria-label': 'Choose a garment' });
      let curtainAnimations = [];
      const sweep = (closing, duration) => curtains.map((curtain, index) => {
        const hidden = `translateX(${index === 0 ? -101 : 101}%)`;
        const shown = 'translateX(0)';
        const frames = closing ? [getComputedStyle(curtain).transform, shown] : [shown, hidden];
        return curtain.animate(frames.map(transform => ({ transform })), {
          duration, easing: 'ease-in-out', fill: 'both',
        });
      });
      const select = async (garment, selected, initial = false) => {
        if (selected.getAttribute('aria-pressed') === 'true') return;
        for (const button of menu.children) button.setAttribute('aria-pressed', String(button === selected));
        if (!initial && !motion.matches) {
          const previous = curtainAnimations;
          curtainAnimations = sweep(true, 220);
          previous.forEach(animation => animation.cancel());
          selected.firstElementChild.animate(
            [{ rotate: '0deg' }, { rotate: '-9deg' }, { rotate: '5deg' }, { rotate: '0deg' }],
            { duration: 460, easing: 'ease-out' },
          );
          const result = await Promise.allSettled(curtainAnimations.map(animation => animation.finished));
          if (result.some(animation => animation.status === 'rejected') || !stage.isConnected) return;
          const closed = curtainAnimations;
          curtainAnimations = sweep(false, 340);
          closed.forEach(animation => animation.cancel());
        } else {
          curtainAnimations.forEach(animation => animation.cancel());
          curtainAnimations = [];
        }
        stage.style.setProperty('--stage-light', garment.color);
        look.textContent = garment.title;
        wearGarment(character, garment);
      };
      for (const garment of garments) {
        const button = h('button', { type: 'button', 'aria-pressed': 'false', onclick: () => select(garment, button) },
          h('span', { class: 'wardrobe-thumbnail', 'aria-hidden': 'true', style: `--fabric: ${garment.color}; --dress-length: ${garment.length}; --flare: ${garment.flare}` },
            h('span', { class: 'wardrobe-hanger' }),
            garment.image ? h('img', { src: garment.image, alt: '', loading: 'lazy' }) : h('span', { class: 'wardrobe-silhouette' })),
          h('span', {}, garment.title),
          h('span', { class: 'wardrobe-selection', 'aria-hidden': 'true' }, '✓'));
        menu.append(button);
      }
      el.append(h('div', { class: 'wardrobe' }, stage,
        h('div', { class: 'wardrobe-options' }, h('h3', {}, 'On the rack'), menu)));
      openViewer(P.wardrobeCharacter, character, { character: true, rotating: false });
      if (garments.length) select(garments[0], menu.firstElementChild, true);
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
  exit: {
    title: 'Leave the studio?',
    render: el => el.append(
      h('p', { style: 'line-height:1.6; margin-top:0' }, 'The door leads back to my main site. Thanks for visiting!'),
      h('div', { class: 'actions' },
        h('a', { class: 'btn', href: P.homeUrl || '#' }, 'Back to my site'),
        h('button', { class: 'btn ghost', onclick: () => closePanel() }, 'Stay a little longer'))),
  },
};

export function openPanel(key) {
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
  panel.classList.add('open');
  panel.setAttribute('aria-hidden', 'false');
  $('#panel-close').focus({ preventScroll: true });
}
export function closePanel() {
  disposeViewer();
  state.panel = null;
  closeUp.tk = 1; closeUp.tox = 0;
  const panel = $('#panel');
  panel.classList.remove('open');
  panel.setAttribute('aria-hidden', 'true');
}
