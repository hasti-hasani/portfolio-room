import { sound } from '../systems/audio.js';
import { playAlbumMusic } from './albumMusic.js';
import { lights, samples, lightPhase, orbitSpeed, trailStrength } from '../lightSettings.js';
import { h } from '../util.js';
import './album.css';

const frames = [
  [
    "Hasti as a baby",
    "It all started here. Say hello to little me!"
  ],
  [
    "Hasti as a little girl",
    "I wasn’t a very happy kid. My mind never stopped racing, always worrying about what came next."
  ],
  [
    "A childhood drawing",
    "I loved drawing and figuring out how things worked. I had so many questions!"
  ],
  [
    "Walking toward the mountains",
    "As a teenager, I kept wondering what I’d be. I thought I’d figure it out sooner."
  ],
  [
    "Painting a landscape",
    "After years of preparing for Iran’s science entrance exam, I chose art in my final year of school, which surprised everyone considering how much I love studying and science."
  ],
  [
    "Fashion illustrations",
    "I studied fashion design and worked as a designer at several companies and fashion houses."
  ],
  [
    "Pages of fashion sketches",
    "Looking back, fashion taught me both the elements of design and how to work with people."
  ],
  [
    "Hasti beside a dress form",
    "Reading AI papers for my thesis, I realized I wanted more. I still loved design, but I wanted to study technology and do research, too."
  ],
  [
    "Enjoying a meal",
    "So, here I am today.\nI love food…"
  ],
  [
    "A group hug in a field",
    "My friends and family…"
  ],
  [
    "Holding a cat",
    "Animals…"
  ],
  [
    "Taking a break on a hike",
    "And adventure, because that’s what life is to me."
  ],
  [
    "Hasti smiling in the dark",
    "My story may be unconventional, but I’ll find my way."
  ],
  [
    "To be continued…",
    "If you think we could be part of each other’s story, I’d love to hear from you."
  ]
].map(([alt,story],i) => ({alt,story,image:'assets/memories/'+(i+1)+'.webp'}));

export function renderMemories(el) {
  let index = 0, start, autoplayTimer, lastPhoto;
  const strip = h('div', { class: 'prints' });
  const count = h('span', { 'aria-live': 'polite' });
  const sparks = h('div', { class:'print-sparks', 'aria-hidden':'true' },
    Array.from({length:lights}, (_,i) => h('span', {
      style: '--period:' + (2*Math.PI/orbitSpeed(i)) + 's;--phase:' + lightPhase(i) + 'rad',
    }, Array.from({length:samples}, (_,j) => {
      const glow = trailStrength(j) ** 2;
      return h('i', {style:'opacity:' + glow + ';--size:' + (2+12*glow) + 'px;--tail:' + (-j*.026) + 'rad'});
    }))));
  function move(delta) {
    if(delta && (index+delta<0 || index+delta>=frames.length))return;
    stopClip();
    resetLights();
    el.scrollTop = 0;
    index = Math.max(0, Math.min(index + delta, frames.length - 1));
    dots.forEach((dot,i)=>dot.setAttribute('aria-current',i===index?'step':'false'));
    contact.tabIndex=index===frames.length-1?0:-1;

    if(index===frames.length-1 && !reduced) heartTimer=setTimeout(heart,800);
    const focused = document.activeElement;
    previous.disabled = index === 0;
    next.disabled = index === frames.length - 1;
    if (focused === next && next.disabled) previous.focus({preventScroll:true});
    if (focused === previous && previous.disabled) next.focus({preventScroll:true});
    count.textContent = String(index + 1).padStart(2,'0') + ' / ' + String(frames.length).padStart(2,'0');
    prints.forEach((print,i) => {
      const side = i - index;
      print.hidden = Math.abs(side) > 1;
      print.dataset.side = side;
      if (side === 0) print.append(sparks);
      print.setAttribute('aria-hidden', side !== 0);
      if (!print.hidden && !print.firstChild.hasAttribute('src')) print.firstChild.src = frames[i].image;
    });
    if (lastPhoto !== index) {
      lastPhoto = index;
      clearTimeout(autoplayTimer);
      const clip = clipControls.get(index);
      if (clip && !reduced) {
        autoplayTimer = setTimeout(() => {
          if (document.hidden || !panel.classList.contains('open') || activeClip) return;
          if (clip.video.hasAttribute('src')) clip.video.currentTime = 0;
          clip.button.click();
        }, 2000);
      }
    }
  }
  const prints = frames.map(({alt,story}) => h('figure', {
    onclick: e => move(Number(e.currentTarget.dataset.side)),
  }, h('img',{alt, decoding:'async'}),h('figcaption',{},h('p',{},story))));
  strip.append(...prints);
  strip.addEventListener('pointerdown', e => { start = e.clientX; });
  strip.addEventListener('pointercancel', () => { start = undefined; });
  strip.addEventListener('pointerup', e => {
    if (start !== undefined && Math.abs(start-e.clientX)>40) {
      move(Math.sign(start-e.clientX));
      start = null;
    } else start = undefined;
  });
  strip.addEventListener('click',e => { if(start === null) e.stopPropagation(); },true);
  const panel = el.closest('#panel');
  function navigateAlbum(e) {
    if (!panel.classList.contains('memory-panel') || !panel.classList.contains('open')) return;
    if (['ArrowLeft','ArrowRight'].includes(e.key)) {
      e.stopPropagation();
      e.preventDefault();
      move(e.key === 'ArrowRight' ? 1 : -1);
    }
  }
  window.addEventListener('keydown', navigateAlbum, true);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const dots = frames.map(({alt},i)=>h('button',{
    type:'button','aria-label':(i+1)+' · '+alt,onclick:()=>move(i-index)
  }));
  const timeline = h('nav',{class:'album-line','aria-label':'Jump to a memory'},dots);
  const clips = new Map([
    [0, ['childhood', 'childhood video']],
    [8, ['food', 'food video']],
    [9, ['hug', 'group hug']],
    [10, ['cat', 'cat video']],
  ]);
  const clipObservers = [];
  const clipControls = new Map();
  let activeClip;
  function stopClip() {
    if (!activeClip) return;
    const { video, button, label } = activeClip;
    activeClip = undefined;
    video.pause();
    video.classList.remove('playing');
    button.textContent = '▶';
    button.setAttribute('aria-label', 'Play ' + label);
  }
  for (const [frame, [file, label]] of clips) {
    const video = h('video', { muted:'', playsinline:'', preload:'none', 'aria-label':label });
    video.muted = true;
    const button = h('button', { type:'button', class:'hug-play', 'aria-label':'Play ' + label }, '▶');
    clipControls.set(frame, { video, button });
    video.addEventListener('playing', () => {
      if (activeClip?.video !== video || index !== frame) return video.pause();
      video.classList.add('playing');
    });
    video.addEventListener('ended', () => {
      if (activeClip?.video === video) stopClip();
    });
    button.onclick = event => {
      event.stopPropagation();
      if (index !== frame) return;
      clearTimeout(autoplayTimer);
      const playing = activeClip?.video === video;
      stopClip();
      if (playing) return;
      const selection = { video, button, label };
      activeClip = selection;
      if (!video.hasAttribute('src')) video.src = 'assets/memories/' + file + '.mp4';
      if (video.ended) video.currentTime = 0;
      button.textContent = 'Ⅱ';
      button.setAttribute('aria-label', 'Pause ' + label);
      video.play().catch(() => {
        if (activeClip === selection) stopClip();
      });
    };
    const print = prints[frame];
    const photo = print.firstElementChild;
    photo.addEventListener('click', event => {
      if (index !== frame) return;
      event.stopPropagation();
      button.click();
    });
    video.addEventListener('click', event => {
      event.stopPropagation();
      button.click();
    });
    const fitVideo = () => { video.style.height = photo.offsetHeight + 'px'; };
    const observer = new ResizeObserver(fitVideo);
    observer.observe(photo);
    clipObservers.push(observer);
    print.append(video, button);
  }
  prints[10].append(h('span',{class:'paw','aria-hidden':'true'},'🐾'));
  const contact = h('a',{href:'../#Contact',class:'album-contact',onclick:e=>e.stopPropagation()},'Get in touch ↗');
  prints.at(-1).querySelector('figcaption').append(contact);
  let stopMusic = playAlbumMusic();
  const soundButton = h('button',{class:'album-audio chip-btn',onclick:()=>{
    document.querySelector('#sound-btn').click();
    stopMusic();
    stopMusic = playAlbumMusic();
    syncSound();
  }});
  function syncSound(){
    soundButton.textContent = sound.on ? 'Sound on' : 'Sound off';
    soundButton.setAttribute('aria-pressed',sound.on);
  }
  syncSound();
  let animations = [], heartTimer;
  function resetLights(){
    clearTimeout(heartTimer);
    animations.forEach(a=>a.cancel());
    animations = [];
    sparks.style.translate='0px 0px';
    sparks.classList.remove('gather');
  }
  function heart(){
    sparks.classList.add('gather');
    const box = sparks.getBoundingClientRect();
    const points = [...sparks.querySelectorAll('i')];
    const radius = Math.min(42,box.width*.09);
    animations = points.map((dot,i)=>{
      const t = 2*Math.PI*i/points.length;
      const x = radius*Math.sin(t)**3;
      const y = -radius*(13*Math.cos(t)-5*Math.cos(2*t)-2*Math.cos(3*t)-Math.cos(4*t))/16;
      const parent = getComputedStyle(dot.parentElement).transform;
      const end = new DOMMatrix(parent).inverse().translate(x-box.width/2,y).toString();
      const start = getComputedStyle(dot).transform;
      return dot.animate([{transform:start},{transform:end,opacity:1,offset:.36},
        {transform:end,opacity:1,offset:.65},{transform:start}],{duration:4200,easing:'ease-in-out'});
    });
    heartTimer=setTimeout(resetLights,4200);
  }
  strip.onpointermove = e=>{
    if(reduced || e.pointerType!=='mouse' || sparks.classList.contains('gather'))return;
    const rect=prints[index].getBoundingClientRect();
    const x=e.clientX-rect.left-rect.width/2, y=e.clientY-rect.top-rect.height/2;
    const near=Math.max(0,1-Math.hypot(Math.max(0,Math.abs(x)-rect.width/2),Math.max(0,Math.abs(y)-rect.height/2))/100);
    sparks.style.translate=(x*.14*near)+'px '+(y*.14*near)+'px';
  };
  strip.onpointerleave=()=>{sparks.style.translate='0px 0px';};
  panel.albumCleanup=()=>{
    clearTimeout(autoplayTimer);
    stopClip();
    stopMusic();
    for (const observer of clipObservers) observer.disconnect();
    resetLights();
    window.removeEventListener('keydown', navigateAlbum, true);
    panel.albumCleanup=null;
    el.replaceChildren();
  };

  const arrow = (n,label) => h('button',{'aria-label':label,onclick:()=>move(n)},n<0?'←':'→');
  const previous = arrow(-1,'Previous memory'), next = arrow(1,'Next memory');
  el.append(soundButton,strip,timeline,h('div',{class:'print-controls'},previous,count,next));
  move(0);
}

