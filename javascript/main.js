// Starts the page: the scene, the depth menu, the take-apart section and the pause button.

import { initRender } from './render.js';
import { Lenis } from './vendor/three.js';

const byId = (id) => document.getElementById(id);
const all = (selector) => [...document.querySelectorAll(selector)];
let on = !matchMedia('(prefers-reduced-motion: reduce)').matches;
const lenis = new Lenis({ autoRaf: true, lerp: .09, anchors: true });

const root = document.documentElement;
const links = all('.depth a');
const stages = all('.stage');
const leader = () => { const line = document.createElementNS('http://www.w3.org/2000/svg', 'path'); byId('lines').append(line); return line; };
const labels = all('[data-part]').map((box) => ({
  box, line: leader(), part: box.dataset.part, point: box.dataset.point.split(' ').map(Number), from: Number(box.dataset.from), to: Number(box.dataset.to ?? 9),
}));

// --- the scene and the depth menu ---------------------------------------------------------------------------
let scene = null;
try {
  scene = initRender({
    canvas: byId('scene'), stages, covers: [byId('specs')], labels,
    onFrame({ q, cut }) {
      root.style.setProperty('--cut', cut.toFixed(4));
      byId('scan').hidden = !cut;
      const i = Math.min(links.length - 2, Math.floor(q));
      const middle = (link) => link.offsetTop + link.offsetHeight / 2;
      root.style.setProperty('--depth', `${middle(links[i]) + (middle(links[i + 1]) - middle(links[i])) * (q - i)}px`);
    },
  });
} catch (error) {
  console.warn('3D is not available here, showing the page without it.', error);
  byId('scene').remove();
}
const current = new IntersectionObserver((entries) => {
  for (const { isIntersecting, target } of entries) if (isIntersecting) for (const link of links) {
    if (link.hash === `#${target.id}`) link.setAttribute('aria-current', 'step'); else link.removeAttribute('aria-current');
  }
}, { rootMargin: '-50% 0px -50% 0px' });
for (const part of all('main > section')) current.observe(part);
// The menu leaves and the header turns black once the gold sheet is under it.
new IntersectionObserver(([entry]) => document.body.classList.toggle('is-gold', entry.isIntersecting), { rootMargin: '-6% 0px -84% 0px' }).observe(byId('specs'));

// --- take it apart: pull the layers with the slider, turn the card with the pointer, pick a layer ----------------
const parts = all('#layers button');
function choose(button) {
  for (const other of parts) { other.setAttribute('aria-pressed', other === button); if (other === button) delete other.dataset.off; else other.dataset.off = 'yes'; }
  byId('layer-text').textContent = button.dataset.text;
}
for (const button of parts) button.addEventListener('click', () => choose(button));
choose(parts[0]);
byId('pull').addEventListener('input', (e) => { if (scene) scene.state.explode = e.target.value / 100; });
const grip = byId('grip');
let held = null;
grip.addEventListener('pointerdown', (e) => { held = e.clientX; grip.setPointerCapture(e.pointerId); });
grip.addEventListener('pointermove', (e) => { if (held === null || !scene) return; scene.state.turn -= (e.clientX - held) * .007; held = e.clientX; });
for (const name of ['pointerup', 'pointercancel']) grip.addEventListener(name, () => { held = null; });

// --- motion ---------------------------------------------------------------------------------------------------
const toggle = byId('motion-toggle');
function apply() {
  if (scene) scene.view.playing = on;
  lenis.options.smoothWheel = on;
  toggle.textContent = on ? 'Pause motion' : 'Resume motion';
}
toggle.addEventListener('click', () => { on = !on; apply(); });
apply();
