// The scene behind the page. Scrolling moves the camera into the card: mesh, fans, cooler, memory, chip, cores,
// and back out through the picture those cores have drawn.

import { createCores, GROUPS, PER_GROUP } from './cores.js';
import { createAir, createBus } from './flow.js';
import { clamp, createView, damp, ease, lerp, orbit, pointer } from './kit.js';
import { createCard } from './models/card.js';
import { AdditiveBlending, BufferAttribute, BufferGeometry, CanvasTexture, LineBasicMaterial, LineSegments, Matrix4, Mesh, MeshBasicMaterial, PlaneGeometry, Vector3 } from './vendor/three.js';

const FOV = 26;
const TAN = Math.tan((FOV * Math.PI) / 360);
// w and h say how much of the scene has to fit into the free part of the screen. The card is one unit long.
const SHOTS = [
  { az: -.5, el: .2, w: 1.12, h: .58, chip: 0 },
  { az: .74, el: .12, w: 1.1, h: .74, chip: 0 },
  { az: 1.02, el: .24, w: 1.36, h: .8, chip: 0 },
  { az: .34, el: .32, w: .3, h: .3, chip: 1 },
  { az: -.4, el: .34, w: .15, h: .13, chip: 1 },
  { az: 0, el: 0, w: .092, h: .074, chip: 1 },
  { az: -.5, el: .2, w: 1.2, h: .7, chip: 0 },
  { az: .95, el: .24, w: 1.3, h: .8, chip: 0 },
];

function gridFloor() {
  const lines = [];
  for (let i = -20; i <= 20; i++) lines.push(i * .2, 0, -4, i * .2, 0, 4, -4, 0, i * .2, 4, 0, i * .2);
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(lines), 3));
  const grid = new LineSegments(geometry, new LineBasicMaterial({ color: '#1c7c85', toneMapped: false }));
  grid.position.y = -.24;
  return grid;
}

function heatGlow() {
  const canvas = Object.assign(document.createElement('canvas'), { width: 128, height: 128 });
  const ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,170,70,1)'); g.addColorStop(.3, 'rgba(255,90,20,.55)'); g.addColorStop(1, 'rgba(255,40,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return new Mesh(new PlaneGeometry(.62, .62), new MeshBasicMaterial({ map: new CanvasTexture(canvas), transparent: true, blending: AdditiveBlending, depthWrite: false, depthTest: false }));
}

/**
 * stages   the sections that belong to a shot, in order
 * covers   sections that hide the scene
 * labels   [{ box, line, part, point, from, to }] boxes that point at a layer of the card
 */
export function initRender({ canvas, stages, covers, labels, onFrame }) {
  const view = createView(canvas, { fov: FOV, near: .01, far: 40, alpha: false, look: { wall: '#8b8984', floor: '#5c4c33', key: 13, strips: 12 }, environment: 1, sun: .9, reach: 1.6, exposure: 1 });
  const { scene, camera, renderer, size, light } = view;
  const card = createCard();
  const [air, bus, cores, grid, heat] = [createAir(), createBus(), createCores(), gridFloor(), heatGlow()];
  card.children[0].add(air);
  card.parts.pcb.add(bus);
  scene.add(card, grid, heat);
  const mesh = new MeshBasicMaterial({ color: '#58e6ea', wireframe: true, toneMapped: false, transparent: true, opacity: .085, depthWrite: false, blending: AdditiveBlending });

  const chip = new Vector3();
  const spot = new Vector3();
  const target = new Vector3();
  const matrix = new Matrix4();
  const state = { split: .5, explode: .85, turn: 0, q: 0, scan: null };
  addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') state.scan = e.clientX / innerWidth; });

  /** Which stage is in the middle of the screen. Fractions lie between two stages. */
  function position() {
    const middle = innerHeight / 2;
    const centres = stages.map((el) => { const r = el.getBoundingClientRect(); return r.top + r.height / 2; });
    let i = 0;
    while (i < centres.length - 2 && middle > centres[i + 1]) i++;
    return i + clamp((middle - centres[i]) / (centres[i + 1] - centres[i]));
  }

  const notes = stages.map((el) => el.querySelector('.note'));
  /** The part of the screen that text leaves free: left, top, right and bottom, from -1 to 1. */
  function room(i) {
    const { width: w, height: h, phone } = size;
    const px = phone
      ? [14, i === 0 ? 90 : Math.min(h * .72, notes[i].offsetHeight + 96), w - 14, i === 0 ? h * .56 : h - 76]
      : [i === 0 ? w * .16 : Math.min(500, w * .37), 84, w - 200, i === 0 ? h * .68 : h - 36];
    return { l: (px[0] / w) * 2 - 1, r: (px[2] / w) * 2 - 1, t: 1 - (px[1] / h) * 2, b: 1 - (px[3] / h) * 2 };
  }
  const keys = ['az', 'el', 'w', 'h', 'chip', 'l', 'r', 't', 'b'];

  view.onFrame((time, dt) => {
    const q = state.q = position();
    const moving = view.playing ? 1 : 0;

    // the flight of the dots, from the chip to the picture and into the finished card
    const fly = ease(q, 5.12, 5.72);
    const grow = ease(q, 5.72, 5.9);
    const done = ease(q, 5.98, 6.3);
    const drawn = q > 5.4;            // behind the dark the camera has already gone back to the whole card

    const i = drawn ? 6 : Math.min(4, Math.floor(q));
    const t = drawn ? ease(q - 6, .3, .92) : ease(q - i, .14, .86);
    const [a, b] = [{ ...SHOTS[i], ...room(i) }, { ...SHOTS[i + 1], ...room(i + 1) }];
    const s = Object.fromEntries(keys.map((key) => [key, lerp(a[key], b[key], t)]));
    if (!drawn) for (const key of ['w', 'h']) s[key] = a[key] * (b[key] / a[key]) ** t; // a zoom feels even when it multiplies

    const pulled = drawn ? ease(q, 6.45, 6.95) * state.explode : ease(q, 1.12, 1.88);
    card.explode(pulled);
    card.uncover(drawn ? 0 : ease(q, 2.2, 2.75));
    card.spin(time * 9);
    card.updateMatrixWorld();
    card.parts.pcb.localToWorld(chip.set(0, -48, 5));
    target.copy(chip).multiplyScalar(s.chip);
    if (!drawn) target.z += (1 - s.chip) * pulled * .04;

    const calm = 1 - s.chip * .75;
    orbit(camera, target, {
      az: s.az + (pointer.x * .12 * calm + Math.sin(time * .35) * .05 * calm) * moving + state.turn * ease(q, 6.5, 7),
      el: s.el + pointer.y * .06 * calm * moving,
      dist: 1,
    });
    // stand as far back as the free space needs, then move the subject into its middle
    const aspect = size.width / size.height;
    const dist = Math.max(s.w / ((s.r - s.l) * TAN * aspect), s.h / ((s.t - s.b) * TAN));
    camera.position.sub(target).multiplyScalar(dist).add(target);
    camera.translateX(-((s.l + s.r) / 2) * TAN * aspect * dist);
    camera.translateY(-((s.t + s.b) / 2) * TAN * dist);
    camera.updateMatrixWorld();
    light.position.set(target.x - 1.4, 2.4, 2.2);

    // air, heat, data
    air.uniforms.time.value = bus.uniforms.time.value = cores.uniforms.time.value = time;
    air.uniforms.strength.value = ease(q, .3, .8) * (1 - ease(q, 1.7, 2.3)) + ease(q, 6.7, 7) * .55;
    air.uniforms.dot.value = renderer.getPixelRatio() * size.height * .0075;
    air.visible = air.uniforms.strength.value > .01;
    bus.uniforms.strength.value = drawn ? 0 : ease(q, 2.45, 2.85) * (1 - ease(q, 4.1, 4.5));
    bus.visible = bus.uniforms.strength.value > .01;
    heat.material.opacity = drawn ? 0 : ease(q, 1.4, 1.9) * (1 - ease(q, 2.15, 2.5)) * (.8 + .2 * Math.sin(time * 3));
    heat.visible = heat.material.opacity > .01;
    heat.position.copy(chip);
    heat.quaternion.copy(camera.quaternion);

    // the dots
    const u = cores.uniforms;
    if (!drawn) u.chip.value.multiplyMatrices(camera.projectionMatrix, matrix.multiplyMatrices(camera.matrixWorldInverse, card.parts.pcb.matrixWorld));
    const frame = room(6);
    const wide = Math.min(((frame.r - frame.l) / 2) * size.width, ((frame.t - frame.b) / 2) * size.height * (GROUPS / PER_GROUP));
    u.place.value.set((frame.l + frame.r) / 2, (frame.t + frame.b) / 2, (wide / size.width) * 2, ((wide * PER_GROUP) / GROUPS / size.height) * 2);
    u.pixel.value = (wide / GROUPS) * renderer.getPixelRatio();
    u.dot.value = Math.max(1, (.00031 * size.height * renderer.getPixelRatio()) / (2 * TAN * dist)); // two thirds of the space between two cores
    u.fly.value = fly;
    u.grow.value = grow;
    u.strength.value = ease(q, 4.3, 4.75) * (1 - done);
    cores.dots.visible = u.strength.value > .01;
    cores.veil.opacity = drawn ? 1 - done : ease(q, 4.95, 5.35);
    state.dark = cores.veil.opacity > .995;

    // the scan line of the first screen
    const sweep = .5 + .2 * Math.sin(time * .55);
    state.split = damp(state.split, state.scan ?? sweep, 7, dt);
    const cut = state.split * (1 - ease(q, .06, .5));
    state.cut = cut > .004 ? cut : 0;

    for (const { box, line, part, point, from, to } of labels) {
      const show = box.dataset.off ? 0 : ease(q, from - .25, from) * (1 - ease(q, to, to + .2));
      if (!box.dataset.keep) { box.style.opacity = show.toFixed(3); box.style.visibility = show > .02 ? 'visible' : 'hidden'; }
      line.style.opacity = show.toFixed(3);
      if (show <= .02) continue;
      const r = box.getBoundingClientRect();
      line.style.display = r.width ? '' : 'none';
      card.parts[part].localToWorld(spot.set(...point)).project(camera);
      const [x, y] = [(spot.x * .5 + .5) * size.width, (.5 - spot.y * .5) * size.height];
      const inside = x > r.left && x < r.right;
      const [ex, ey] = inside ? [x, y < r.top ? r.top : r.bottom] : [x < r.left ? r.left : r.right, r.top + Math.min(r.height / 2, 22)];
      line.setAttribute('d', `M${x.toFixed(1)} ${y.toFixed(1)}L${(inside ? x : ex + (x - ex) * .35).toFixed(1)} ${ey.toFixed(1)}L${ex.toFixed(1)} ${ey.toFixed(1)}M${(x - 3).toFixed(1)} ${y.toFixed(1)}h6`);
    }
    onFrame(state);
  });

  view.render = () => {
    if (covers.some((el) => { const r = el.getBoundingClientRect(); return r.top <= 0 && r.bottom >= innerHeight; })) return;
    const { width: w, height: h } = size;
    renderer.autoClear = true;
    grid.visible = false;
    if (cores.dots.visible && cores.uniforms.fly.value > .3 && state.q > 5.4) { // the picture the dots are drawing
      if (cores.picture.width !== Math.round(w / 3)) cores.picture.setSize(Math.round(w / 3), Math.round(h / 3));
      renderer.setRenderTarget(cores.picture);
      renderer.setClearColor('#000000', 1);
      renderer.render(scene, camera);
      renderer.setRenderTarget(null);
    }
    if (state.cut) {
      renderer.setScissorTest(true);
      renderer.setScissor(0, 0, w * state.cut, h);
      renderer.setClearColor('#063238', 1);
      grid.visible = true;
      scene.overrideMaterial = mesh;
      renderer.render(scene, camera);
      scene.overrideMaterial = null;
      grid.visible = false;
      renderer.setScissor(w * state.cut, 0, w, h);
    }
    renderer.setClearColor('#000000', 1);
    if (state.dark) renderer.clear(); else renderer.render(scene, camera);
    renderer.setScissorTest(false);
    if (cores.dots.visible || cores.veil.opacity > .01) {
      renderer.autoClear = false;
      renderer.render(cores.layer, cores.eye);
    }
  };
  return { view, state };
}
