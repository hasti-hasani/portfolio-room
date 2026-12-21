import './hollyhock.js';
import './puppet.js';
import { portfolio } from './content/portfolio.js';

import { examples } from './content/examples.js';

const { personal, education } = portfolio;
const localPreview = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);

function entries(key, section) {
  if (!localPreview || portfolio[key].length) return portfolio[key];
  append(document.querySelector(section), 'p', 'Preview · Fictional examples').className = 'preview-note';
  return examples[key];
}
const select = selector => document.querySelector(selector);
const researchObserver = new IntersectionObserver(([entry], observer) => {
  if (!entry.isIntersecting) return;
  observer.disconnect();
  const script = document.createElement('script');
  script.src = './research-horse.js';
  document.head.append(script);
}, { rootMargin: '500px 0px' });
researchObserver.observe(select('#Research'));
select('#name').textContent = personal.name.split(' ')[0];
select('#introduction').textContent = personal.introduction;
select('#tagline').textContent = personal.tagline;
document.title = [personal.name, personal.title].filter(Boolean).join(' | ');
if (personal.cv) {
  select('.cv').href = personal.cv;
  select('.cv').hidden = false;
}

function append(parent, tag, value) {
  if (!value) return;
  const element = document.createElement(tag);
  element.textContent = value;
  parent.append(element);
  return element;
}

function link(parent, label, url) {
  if (url) append(parent, 'a', label).href = url;
}

function record(section, title) {
  const article = document.createElement('article');
  article.className = 'record';
  select(section).append(article);
  const copy = document.createElement('div');
  article.append(copy);
  append(copy, 'h3', title);
  return { article, copy };
}

function details(parent, ...values) {
  append(parent, 'p', values.flat().filter(Boolean).join(' · '));
}

for (const item of education) {
  const { copy } = record('#Education', [item.degree, item.field].filter(Boolean).join(' in '));
  details(copy, item.university, item.location, [item.start, item.end].filter(Boolean).join(' – '), item.status);
  if (item.gpa) append(copy, 'p', 'GPA ' + item.gpa);
  append(copy, 'p', item.description);
  if (item.thesis) append(copy, 'p', 'Thesis — ' + item.thesis);
  link(copy, 'Details', item.link);
}

const projects = entries('projects', '#Projects');
const grid = document.createElement('div');
grid.className = 'project-grid';
if (projects.length) select('#Projects').append(grid);

const dialog = document.createElement('dialog');
dialog.className = 'project-dialog';
dialog.setAttribute('aria-labelledby', 'project-title');
document.body.append(dialog);
const close = append(dialog, 'button', '×');
close.setAttribute('aria-label', 'Close project');
close.addEventListener('click', () => dialog.close());
dialog.addEventListener('click', event => {
  if (event.target === dialog) dialog.close();
});

function projectImage(parent, image) {
  const img = document.createElement('img');
  img.alt = image.alt || '';
  img.loading = 'lazy';
  img.src = image.src || image;
  parent.append(img);
}

function showProject(item) {
  const copy = document.createElement('article');
  copy.className = 'record';
  dialog.replaceChildren(close, copy);
  append(copy, 'h3', item.title || item.category || 'Project').id = 'project-title';
  details(copy, item.category, item.year, item.status);
  if (item.thumbnail) projectImage(copy, item.thumbnail);
  append(copy, 'p', item.description);
  details(copy, item.role, item.tools);
  for (const image of item.images || []) {
    if (image) projectImage(copy, image);
  }
  link(copy, 'GitHub', item.github);
  link(copy, 'Live demo', item.demo);
  link(copy, 'Case study', item.caseStudy);
  dialog.showModal();
  dialog.scrollTop = 0;
}

for (const item of projects) {
  const upcoming = item.status === 'Coming Soon';
  const card = document.createElement(upcoming ? 'article' : item.detailPage ? 'a' : 'button');
  card.className = 'project-card';
  if (upcoming) {
    card.classList.add('upcoming');
  } else if (item.detailPage) {
    card.href = item.detailPage;
  } else {
    card.setAttribute('aria-haspopup', 'dialog');
    card.addEventListener('click', () => showProject(item));
  }
  const cover = document.createElement('span');
  cover.className = 'project-cover';
  card.append(cover);
  const image = item.thumbnail || item.images?.[0];
  if (image) projectImage(cover, image);
  else append(cover, 'strong', item.title || item.category || 'Project');
  if (item.category || upcoming) append(cover, 'span', upcoming ? item.status : item.category).className = 'project-label';
  if (item.year) append(card, 'small', item.year);
  if (image) append(card, 'strong', item.title);
  if (item.subtitle) append(card, 'em', item.subtitle).className = 'project-caption';
  if (item.summary || item.description) {
    append(card, 'span', item.summary || item.description).className = 'project-caption';
  }
  if (upcoming && item.category) append(card, 'span', item.category).className = 'project-tag';
  grid.append(card);
}

for (const item of entries('research', '#Research')) {
  const { copy } = record('#Research', item.title);
  if (item.detailPage) {
    const heading = copy.querySelector('h3');
    heading.replaceChildren();
    link(heading, item.title, item.detailPage);
    details(copy, item.status, item.year, item.authors, item.supervisor && 'Supervisor — ' + item.supervisor);
    continue;
  }
  if (item.status) append(copy, 'span', item.status).className = 'status';
  details(copy, item.authors, item.year, item.venue);
  if (item.supervisor) append(copy, 'p', 'Supervisor — ' + item.supervisor);
  append(copy, 'p', item.abstract);
  link(copy, 'DOI', item.doi && (item.doi.startsWith('https://') ? item.doi : 'https://doi.org/' + item.doi));
  link(copy, 'PDF', item.pdf);
  link(copy, 'Read more', item.link);
}

const contacts = select('.contact-links');

function contact(label, href, path) {
  if (!href) return;
  const anchor = append(contacts, 'a', label);
  anchor.href = href;
  const icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  icon.setAttribute('viewBox', '0 0 24 24');
  icon.setAttribute('aria-hidden', 'true');
  const outline = document.createElementNS(icon.namespaceURI, 'path');
  outline.setAttribute('d', path);
  icon.append(outline);
  anchor.prepend(icon);
}

contact('WhatsApp', personal.whatsapp && 'https://wa.me/' + personal.whatsapp.replace(/\D/g, ''),
  'M21.5 11.7A9.5 9.5 0 0 1 7.4 20L2 21.5l1.5-5.3A9.5 9.5 0 1 1 21.5 11.7Z M8 7l1.5-.2 1.3 3-1.1 1.3a7 7 0 0 0 3.4 3.2l1.2-1.4 3 1.4c0 1.7-1.3 2.8-3 2.4-3.8-.9-7.5-4.7-7.3-7.8Q7 7.8 8 7Z');
contact('GitHub', personal.github,
  'M9 22v-3c-3.5 1-3.5-1.7-5-2.2M15 22v-3.8c0-1-.3-1.6-.8-2.1 3-.3 6-1.5 6-6a4.7 4.7 0 0 0-1.3-3.3c.3-1 .4-2.3-.1-3.7-1.5-.1-3.2.9-4 1.4a14 14 0 0 0-5.6 0C8.4 4 6.7 3 5.2 3.1c-.5 1.4-.4 2.7-.1 3.7a4.7 4.7 0 0 0-1.3 3.3c0 4.5 3 5.7 6 6-.5.5-.8 1.1-.8 2.1V20');
contact('Email', personal.email && 'mailto:' + personal.email,
  'M4 5h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2ZM3 7l9 6 9-6');
