// The pour, from top to bottom: the card opens and its parts fall into a glass tank and melt to gold, the gold runs over the
// cooler into a mould, then a crucible tips and the plating lands on the finished card. Scrolling drives all of it.

import { createCard, createCooler, createCrucible, createFan, createMould, LOOSE_PARTS, mosaic } from './models/card.js';
import { clamp, createFall, createRibbon, createStage, createStream, createVessel, ease, lerp, liquid, plastic, progress } from './stage.js';
import { Group, SphereGeometry } from './vendor/three.js';

const slot = (name) => document.querySelector(`[data-model="${name}"]`);

export function initPour(canvas, cards) {
  const stage = createStage(canvas, { wall: '#93805c', floor: '#7a5a2a', key: 13, strips: 12, sunColour: '#fff1d6', environment: 1 });
  const { scene, size, where, pointer } = stage;
  const molten = liquid('#ffcb52', { metalness: .9, roughness: .14, emissive: '#7d5200', emissiveIntensity: .4 });
  const ribbonGold = plastic('#ffffff', .22, { map: (() => { const m = mosaic.clone(); m.repeat.set(.5, 1); return m; })(), metalness: .55, side: 2 });

  const hero = createCard();
  stage.place(hero, slot('engine'));
  const tank = createVessel(molten, { band: '#127783', handle: '#e2ac44', tint: '#f3fbfa' });
  tank.rotation.x = .1;
  stage.place(tank, slot('tank'));
  const cooler = createCooler();
  stage.place(cooler, slot('cylinder'));
  const fan = createFan();
  const fanSize = new Group();
  fanSize.scale.setScalar(1 / 104);
  fanSize.add(fan);
  stage.place(fanSize, slot('fan'));
  const mould = createMould(molten);
  stage.place(mould, slot('jug'));
  const crucible = createCrucible(molten);
  stage.place(crucible, slot('can'));
  const ribbon = createRibbon(ribbonGold, { radius: .19, width: .09, turns: 2.7 });
  stage.place(ribbon, slot('ribbon'));
  const card = createCard();
  stage.place(card, slot('card'));

  const parts = createFall(scene, LOOSE_PARTS);
  const drops = createFall(scene, [{ geometry: new SphereGeometry(.5, 20, 14), material: molten, count: 30, size: .042 }]);
  const stream = createStream(scene, molten);
  const thread = createStream(scene, molten);
  const pourStream = createStream(scene, molten);

  const [opener, band, last] = ['.opener', '.paint', '.cars'].map((s) => document.querySelector(s));
  let pose = { yaw: -.45, pitch: .28, explode: 0 };
  const now = { ...pose };
  let flick = 0; // 1 just after a chapter change, so the cards dip and come back

  stage.onFrame((time, dt) => {
    const phone = size.width < 760;
    const p = progress(opener);
    const open = ease(p, .04, .62);

    // 1. card and tank
    slot('engine').style.transform = `translateY(${-open * (phone ? 1 : 5)}svh)`;
    slot('tank').style.transform = `translateY(${-ease(p, .15, .7) * (phone ? 6 : 13)}svh)`;
    hero.open(open);
    hero.spin(time * 4);
    hero.rotation.set(.04 + pointer.sy * .14, .42 * (1 - open) + pointer.sx * .4 + Math.sin(time * .5) * .07, 0);
    const e = where(slot('engine'));
    const t = where(slot('tank'));
    const level = ease(p, .32, .95) * .62;
    tank.fill(level);
    tank.swing(ease(p, .3, .62));
    parts({
      from: { x: e.x, y: e.y - e.height * (.46 - open * .2) }, to: { x: t.x, y: t.y - t.height * (.5 - level * .8) }, unit: e.height, time,
      amount: (.16 + .84 * ease(p, .04, .4)) * (1 - .8 * ease(p, .8, 1)), spread: .1 + open * .12, squeeze: .3, visible: t.seen,
    });

    // 2. gold over the cooler, a thread into the mould
    const c = where(slot('cylinder'));
    const j = where(slot('jug'));
    cooler.rotation.set(.24 + pointer.sy * .1, .35 + pointer.sx * .4, 0);
    cooler.heat(time);
    fan.spin(time * 6);
    fanSize.rotation.y = -.5 + pointer.sx * .2;
    stream({ from: { x: t.x, y: t.y - t.height * .49 }, to: { x: c.x, y: c.y + c.height * .43 }, grow: ease(p, .5, 1), mouth: t.height * .345, width: t.height * .036, neck: t.height * .95, sway: 5, time, visible: t.seen || c.seen });
    const reached = clamp((c.y + size.height * .62) / (size.height * .85));
    const through = ease(reached, .42, .8);
    mould.rotation.set(.62, .16 + pointer.sx * .2, 0);
    thread({ from: { x: c.x, y: c.y - c.height * .47 }, to: { x: j.x, y: j.y - j.height * .1 }, grow: through, mouth: c.height * .035, width: c.height * .015, neck: 60, sway: 2, time, visible: c.seen || j.seen });
    mould.fill(.05 + .95 * ease(through, .45, 1));
    mould.cool(ease(reached, .86, 1));

    // 3. the crucible tips over
    const arrived = 1 - clamp((band.getBoundingClientRect().top + size.height * .05) / (size.height * .75));
    const landed = clamp(1 - (last.getBoundingClientRect().top - size.height * .02) / (size.height * .62));
    crucible.rotation.set(.16, pointer.sx * .2, -.12 - ease(arrived, 0, .5) * 1.62);
    const k = where(slot('can'));
    const a = crucible.rotation.z;
    const lip = { x: k.x + (Math.cos(a) * .33 - Math.sin(a) * .46) * k.height, y: k.y + (Math.sin(a) * .33 + Math.cos(a) * .46) * k.height };
    const q = where(slot('card'));
    const r = where(slot('ribbon'));
    const pouring = ease(arrived, .38, 1);
    const drained = ease(landed, .5, .86);
    const deck = q.y + q.height * .16;
    pourStream({
      from: { x: lerp(lip.x, q.x, drained), y: lerp(lip.y, deck, drained) }, to: { x: q.x, y: deck }, grow: pouring,
      mouth: k.height * .12 * (1 - drained), width: k.height * .05, neck: 120, sway: 7, time, visible: (k.seen || q.seen) && pouring > 0 && drained < .995,
    });
    ribbon.grow(ease(arrived, .48, 1) * (1 - drained));
    ribbon.rotation.y = -time * .55;
    drops({ from: { x: r.x, y: r.y + r.height * .42 }, to: { x: q.x, y: deck }, unit: k.height, time: time * .8, amount: pouring * (1 - drained), spread: .45, squeeze: .5, visible: r.seen });

    // 4. the finished card, lying on its long side
    flick = Math.max(0, flick - dt * 1.7);
    for (const key of ['yaw', 'pitch', 'explode']) now[key] += (pose[key] - now[key]) * (stage.playing ? 1 - Math.exp(-dt * 3.2) : 1);
    card.rotation.set(now.pitch + pointer.sy * .16, now.yaw + pointer.sx * .7 + Math.sin(time * .4) * .07, 0);
    card.scale.setScalar(1 - .22 * now.explode);
    card.explode(now.explode);
    card.spin(time * 5);
    card.coat(q.y + q.height * lerp(.34, -.5, ease(landed, .2, .85)));
    cards.forEach((item, i) => item.style.setProperty('--open', (ease(landed, .74 + i * .06, .88 + i * .06) * (1 - .75 * Math.sin(flick * Math.PI))).toFixed(3)));
  });

  // The model stands upright; the finished one lies down, fans to the front.
  card.children[0].rotation.z = -Math.PI / 2;

  return {
    stage,
    /** Turn the card to another view, or pull its layers apart. */
    pose(next) { pose = next; flick = 1; },
  };
}
