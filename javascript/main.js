// Starts the page: the chapters beside the finished card, the header and the pause button.

import { initPour } from './pour.js';

const byId = (id) => document.getElementById(id);

// Each chapter: button, title, text, three cards of [label, figure, unit], and how the card turns.
// Yaw is in radians (3.6 shows the back), explode pulls the layers apart.
const CHAPTERS = [
  ['Gold', '6.5 grams of real gold', 'Dhahab is Arabic for gold. ASUS plated this edition with 6.5 grams of it, 999 fine, and set turquoise mosaic into the corners. It was made for the Middle East.',
    [['Plating', '6.5', 'grams'], ['Fineness', '999', 'parts in 1,000'], ['Length', '357.6', 'millimetres']], { yaw: -.45, pitch: .28, explode: 0 }],
  ['Fans', 'Three in front, one behind', 'The fourth fan sits in the backplate and pulls air straight through the fins. ASUS measured up to 20 percent more air flow and pressure.',
    [['Fans', '4', 'one at the back'], ['Air flow', '+20%', 'at most'], ['Thickness', '3.8', 'slots']], { yaw: 3.62, pitch: .22, explode: 0 }],
  ['Layers', 'Everything under the shroud', 'From front to back: fans, fins with heat pipes, a vapor chamber, the board with its GPU and memory, and the backplate with the fourth fan.',
    [['GPU', '92.2', 'billion transistors'], ['Memory', '32', 'GB of GDDR7'], ['Cooling', '+10%', 'vapor chamber']], { yaw: -.82, pitch: .34, explode: 1 }],
  ['Power', '575 watts through one plug', 'One 16-pin connector carries it all. The card watches six of the pins and warns you when the cable is not seated properly.',
    [['Power', '575', 'watts'], ['Boost', '2,610', 'MHz, OC mode'], ['Supply', '1,000', 'watts advised']], { yaw: .5, pitch: -.2, explode: 0 }],
];

const cards = [...byId('cards').children];
let pour = null;

function open(index) {
  const [, title, text, figures, pose] = CHAPTERS[index];
  byId('chapter-title').textContent = title;
  byId('chapter-text').textContent = text;
  figures.forEach(([label, figure, unit], i) => {
    const [a, b, c] = cards[i].children;
    a.textContent = label; b.textContent = figure; c.textContent = unit;
  });
  [...byId('chapters').children].forEach((button, i) => { if (i === index) button.setAttribute('aria-current', 'true'); else button.removeAttribute('aria-current'); });
  pour?.pose(pose);
}
CHAPTERS.forEach(([name], i) => {
  const button = Object.assign(document.createElement('button'), { type: 'button', textContent: name });
  button.addEventListener('click', () => open(i));
  byId('chapters').append(button);
});
open(0);

await document.fonts.load('650 100px "Noto Serif Display"').catch(() => {}); // the engraving is drawn with it
try {
  pour = initPour(byId('stage'), cards);
} catch (error) {
  console.warn('3D is not available here, showing the page without it.', error);
  byId('stage').remove();
  cards.forEach((card) => card.style.setProperty('--open', 1));
}

const toggle = byId('motion-toggle');
let on = !matchMedia('(prefers-reduced-motion: reduce)').matches;
function apply() {
  if (pour) { pour.stage.playing = on; pour.stage.lenis.options.smoothWheel = on; }
  toggle.textContent = on ? 'Pause motion' : 'Resume motion';
}
toggle.addEventListener('click', () => { on = !on; apply(); });
apply();

const links = [...document.querySelectorAll('.top__nav a')];
const watcher = new IntersectionObserver((entries) => {
  for (const { isIntersecting, target } of entries) if (isIntersecting) for (const link of links) {
    if (link.hash === `#${target.id}`) link.setAttribute('aria-current', 'true');
    else link.removeAttribute('aria-current');
  }
}, { rootMargin: '-50% 0px -50% 0px' });
for (const section of document.querySelectorAll('main section')) watcher.observe(section);
