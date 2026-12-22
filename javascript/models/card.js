// The gold graphics card, modelled in millimetres from its real size (357.6 x 149.3 x 76) and scaled so its length is 1 unit.
// It stands upright: x across, y along, z towards you. Layers, front to back: shroud with fans, fins, vapor chamber, board, backplate.

import {
  BoxGeometry, CanvasTexture, CatmullRomCurve3, CylinderGeometry, DoubleSide, ExtrudeGeometry, Group, InstancedMesh,
  MeshBasicMaterial, MeshStandardMaterial, Object3D, Path, PlaneGeometry, RepeatWrapping, RoundedBoxGeometry, Shape,
  SphereGeometry, SRGBColorSpace, TorusGeometry, TubeGeometry, Vector3,
} from '../vendor/three.js';
import { lathe, mesh, metal, plastic } from '../kit.js';

const LENGTH = 357.6;
const [W, H] = [149.3, LENGTH];
const FAN_Y = [-115, 0, 115];

// --- materials ------------------------------------------------------------------

/** Gold plate. Pressed metal is never quite flat: bending the normal lets the studio lights sweep across it. */
const gold = new MeshStandardMaterial({ color: '#ffbf45', metalness: 1, roughness: .2, envMapIntensity: 2.5, side: DoubleSide });
gold.onBeforeCompile = (shader) => {
  shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vBulge;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvBulge = normalMatrix * vec3(position.x / 230. + .05 * sin(position.y * .045), position.y / 420., 0.);');
  shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vBulge;')
    .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize(normal + vBulge * .9);')
    .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.specularF90 = .2;'); // no white glare at the edges, gold stays gold
};
const steel = metal('#d5d9dc', .22);
const nickel = metal('#c7ccd0', .2);
const copper = metal('#c47a48', .25);
const black = plastic('#121416', .42);
const boardBlack = plastic('#14181c', .55);
const chip = plastic('#2a2d31', .3);
const glow = new MeshStandardMaterial({ color: '#0d5a66', emissive: '#22d3e6', emissiveIntensity: 1.5, roughness: .4 });

/** Turquoise mosaic: small triangles, a few of them lit. */
const mosaic = (() => {
  const canvas = Object.assign(document.createElement('canvas'), { width: 512, height: 512 });
  const ctx = canvas.getContext('2d');
  const shades = ['#0b4a55', '#10707d', '#1893a0', '#0a3b45', '#2fc0cb', '#0f5f6b'];
  const s = 64;
  let n = 0;
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) for (const half of [0, 1]) {
    ctx.fillStyle = shades[(n++ * 7 + x * 3 + y * 5) % shades.length];
    ctx.beginPath();
    if ((x + y) % 2) { ctx.moveTo(x * s, y * s); ctx.lineTo((x + 1) * s, (y + 1) * s); ctx.lineTo(half ? (x + 1) * s : x * s, half ? y * s : (y + 1) * s); }
    else { ctx.moveTo((x + 1) * s, y * s); ctx.lineTo(x * s, (y + 1) * s); ctx.lineTo(half ? x * s : (x + 1) * s, half ? y * s : (y + 1) * s); }
    ctx.fill();
    ctx.strokeStyle = '#d6a440'; ctx.lineWidth = 3; ctx.stroke();
  }
  const texture = new CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
})();
const tiles = (repeat) => { const map = mosaic.clone(); map.repeat.set(repeat, repeat); return plastic('#fff', .3, { map, metalness: .35 }); };
const tileFace = tiles(.016);

/** Lettering cut out of nothing: a see-through plane with dark or light text. */
function engraving(text, width, height, colour, font = 650) {
  const canvas = Object.assign(document.createElement('canvas'), { width: 1024, height: Math.round((1024 * height) / width) });
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = colour;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  let size = canvas.height * .8;
  do { ctx.font = `${font} ${size}px "Noto Serif Display", Georgia, serif`; size *= .95; } while (ctx.measureText(text).width > 980);
  ctx.fillText(text, 512, canvas.height / 2);
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 8;
  return mesh(new PlaneGeometry(width, height), new MeshBasicMaterial({ map, transparent: true, depthWrite: false }), { shadow: false });
}

// --- pieces ---------------------------------------------------------------------
const circle = (x, y, r) => new Path().absarc(x, y, r, 0, Math.PI * 2);
const extrude = (shape, depth, bevel = 1.2) => new ExtrudeGeometry(shape, { depth, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3, curveSegments: 48 });
const polygon = (points) => { const s = new Shape(); points.forEach(([x, y], i) => s[i ? 'lineTo' : 'moveTo'](x, y)); s.closePath(); return s; };

/** Rectangle with cut corners. */
function plate(w, h, cut) {
  const [x, y] = [w / 2, h / 2];
  return polygon([[-x + cut, -y], [x - cut, -y], [x, -y + cut], [x, y - cut], [x - cut, y], [-x + cut, y], [-x, y - cut], [-x, -y + cut]]);
}

const blade = (() => {
  const s = new Shape();
  s.moveTo(-7, 15);
  s.bezierCurveTo(-20, 24, -27, 36, -24, 49);
  s.bezierCurveTo(-14, 52.5, -2, 52, 8, 49);
  s.bezierCurveTo(-1, 40, 1, 26, 9, 14);
  s.closePath();
  const geometry = extrude(s, 1.4, .5);
  const p = geometry.attributes.position;
  for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) + p.getX(i) * -.42 + (p.getY(i) - 30) * .06);
  geometry.computeVertexNormals();
  return geometry;
})();

/** A black fan with a gold hub, facing +z. spin(angle). */
function createFan(hubGold = gold) {
  const fan = new Group();
  const rotor = new Group();
  for (let i = 0; i < 7; i++) rotor.add(mesh(blade, black, { rz: (i / 7) * Math.PI * 2 }));
  rotor.add(mesh(new TorusGeometry(50.8, 1.1, 10, 96), black));
  rotor.add(mesh(lathe([[17.5, -6], [18, 3], [17, 5.4], [15.5, 6], [0, 6]], 56), black, { rx: Math.PI / 2 }));
  rotor.add(mesh(lathe([[15.4, 5.8], [15.4, 6.8], [14.4, 7.2], [0, 7.2]], 56), hubGold, { rx: Math.PI / 2 }));
  for (let i = 0; i < 8; i++) rotor.add(mesh(new BoxGeometry(6.4, 6.4, .5), tileFace, { z: 7.2, x: Math.cos((i / 8) * Math.PI * 2) * 8.6, y: Math.sin((i / 8) * Math.PI * 2) * 8.6, rz: (i / 8) * Math.PI * 2 }));
  rotor.add(mesh(new CylinderGeometry(4, 4, 1.4, 6), hubGold, { z: 7.4, rx: Math.PI / 2 }));
  fan.add(rotor);
  fan.spin = (angle) => { rotor.rotation.z = -angle; };
  return fan;
}

function shroud(metalGold) {
  const group = new Group();
  const face = plate(W, H, 9);
  for (const y of FAN_Y) face.holes.push(circle(0, y, 54));
  group.add(mesh(extrude(face, 9), metalGold, { z: 27 }));
  // raised facets between the fans
  for (const [y, flip] of [[-57.5, 1], [57.5, -1]]) for (const side of [-1, 1]) {
    group.add(mesh(extrude(polygon([[side * 71, y - 19], [side * 71, y + 19], [side * 38, y + 5 * flip], [side * 38, y - 5 * flip]]), 2.4, .8), metalGold, { z: 36.5 }));
  }
  // side rails with a dark slot, so the fins breathe
  for (const side of [-1, 1]) {
    group.add(mesh(new RoundedBoxGeometry(5, H - 8, 13, 2, 1.4), metalGold, { x: side * 71.6, z: 21 }));
    group.add(mesh(new BoxGeometry(1.6, 190, 3), glow, { x: side * 74.5, y: -40, z: 22 }));
  }
  for (const y of FAN_Y) group.add(mesh(new TorusGeometry(54, 1.8, 12, 110), metalGold, { y, z: 37.5 }));
  // the lit fan and its mosaic corner
  group.add(mesh(new TorusGeometry(57.2, 1.5, 12, 110), glow, { y: 115, z: 37.8 }));
  const corner = (points) => group.add(mesh(extrude(polygon(points), 1.8, .5), tileFace, { z: 37 }));
  corner([[71, 173], [71, 140], [62, 151], [44, 168], [38, 173]]);
  corner([[-71, 173], [-71, 140], [-62, 151], [-44, 168], [-38, 173]]);
  corner([[71, 88], [71, 58], [40, 62], [52, 74]]);
  corner([[-71, 88], [-71, 58], [-40, 62], [-52, 74]]);
  const fans = FAN_Y.map((y) => { const f = createFan(metalGold); f.position.set(0, y, 24); group.add(f); return f; });
  group.spin = (a) => fans.forEach((f, i) => f.spin(a * (i === 1 ? -1 : 1))); // the middle fan turns the other way
  return group;
}

function finStack() {
  const group = new Group();
  const count = 118;
  const fins = new InstancedMesh(new BoxGeometry(138, .7, 34), nickel, count);
  const dummy = new Object3D();
  for (let i = 0; i < count; i++) {
    dummy.position.set(0, -168 + i * 2.87, 0);
    dummy.updateMatrix();
    fins.setMatrixAt(i, dummy.matrix);
  }
  fins.castShadow = fins.receiveShadow = true;
  group.add(fins);
  for (let i = 0; i < 6; i++) {
    const x = -50 + i * 20;
    const points = [[x * .55, -60, -14], [x * .8, -20, -13], [x, 40, -6], [x, 150, -4], [x * .96, 172, -4]].map((p) => new Vector3(...p));
    group.add(mesh(new TubeGeometry(new CatmullRomCurve3(points), 60, 3.4, 12), copper));
  }
  group.position.z = -2;
  return group;
}

function vaporChamber() {
  const group = new Group();
  const shape = plate(112, 128, 10);
  group.add(mesh(extrude(shape, 3.2, .8), nickel));
  for (let i = 0; i < 6; i++) group.add(mesh(new RoundedBoxGeometry(6.5, 122, 1.6, 2, .7), copper, { x: -40 + i * 16, z: 4.4 }));
  for (const [x, y] of [[-49, -57], [49, -57], [-49, 57], [49, 57]]) group.add(mesh(new CylinderGeometry(3, 3, 7, 20), steel, { x, y, z: 2, rx: Math.PI / 2 }));
  group.position.set(0, -48, -23);
  return group;
}

const chipLabel = (() => {
  const canvas = Object.assign(document.createElement('canvas'), { width: 256, height: 256 });
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#17191c'; ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = '#9aa1a8'; ctx.font = '600 44px sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('GDDR7', 128, 118); ctx.font = '400 30px sans-serif'; ctx.fillText('16 Gb', 128, 164);
  ctx.beginPath(); ctx.arc(30, 30, 8, 0, 7); ctx.fill();
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
})();
const memoryFace = plastic('#fff', .4, { map: chipLabel });
const memoryGeometry = new RoundedBoxGeometry(12, 14, 1.3, 2, .4);
const dieMirror = metal('#cfd9ea', .16, { emissive: '#26415e', emissiveIntensity: .5 });

/** The GPU itself: a mirror-like piece of silicon on its carrier. */
function gpu() {
  const group = new Group();
  group.add(mesh(new RoundedBoxGeometry(48, 48, 1.8, 2, .5), plastic('#1f3a2c', .5)));
  group.add(mesh(new BoxGeometry(44, 44, .2), gold, { z: .95 }));
  group.add(mesh(new RoundedBoxGeometry(41, 41, .6, 2, .3), plastic('#22302a', .5), { z: .9 }));
  group.add(mesh(new BoxGeometry(24, 31, 1), dieMirror, { z: 1.5 }));
  return group;
}

/** The board with its GPU, 16 memory chips, chokes, power stages and connectors. */
function board() {
  const group = new Group();
  const shape = polygon([[-66, -172], [62, -172], [68, -166], [68, 62], [60, 70], [-60, 70], [-66, 64]]);
  group.add(mesh(extrude(shape, 1.6, .3), boardBlack));
  const processor = gpu();
  processor.position.set(0, -48, 2.8);
  group.add(processor);
  const put = (geometry, material, x, y, z, rz = 0) => group.add(mesh(geometry, material, { x, y, z, rz }));
  for (let i = 0; i < 4; i++) {
    const d = -24 + i * 16;
    put(memoryGeometry, memoryFace, -37, -48 + d, 2.6, Math.PI / 2);
    put(memoryGeometry, memoryFace, 37, -48 + d, 2.6, Math.PI / 2);
    put(memoryGeometry, memoryFace, d, -86, 2.6);
    put(memoryGeometry, memoryFace, d, -10, 2.6);
  }
  const choke = new RoundedBoxGeometry(8, 8, 5, 2, .8);
  const stage = new RoundedBoxGeometry(5, 6, 1, 1, .2);
  for (let i = 0; i < 12; i++) {
    const y = -132 + i * 14.5;
    put(choke, metal('#5c5f63', .5), 55, y, 4.2);
    put(stage, chip, 47.5, y, 2.4);
    put(choke, metal('#5c5f63', .5), -56, y, 4.2);
    put(stage, chip, -48.500, y, 2.4);
  }
  const can = new CylinderGeometry(3.6, 3.6, 7, 24);
  for (let i = 0; i < 18; i++) {
    const c = mesh(can, i % 3 ? metal('#2b2d30', .4) : gold, { x: -42 + (i % 9) * 10.5, y: i < 9 ? 22 : 34, z: 5, rx: Math.PI / 2 });
    group.add(c);
  }
  const speck = new BoxGeometry(1.8, 1, .8);
  const specks = new InstancedMesh(speck, metal('#b9a27a', .5), 220);
  const dummy = new Object3D();
  for (let i = 0; i < 220; i++) {
    const [a, b] = [(i * .61803) % 1, (i * .41421) % 1];
    dummy.position.set(-60 + a * 120, -166 + b * 230, 2.2);
    dummy.rotation.z = i % 2 ? 0 : Math.PI / 2;
    dummy.updateMatrix();
    specks.setMatrixAt(i, dummy.matrix);
  }
  group.add(specks);
  // PCI Express contacts along one edge, the 16-pin power socket on the other
  put(new BoxGeometry(9, 84, 1.7), boardBlack, -70, -110, .8);
  for (let i = 0; i < 40; i++) put(new BoxGeometry(6.500, 1.3, 2), gold, -71, -149 + i * 2.05 + (i > 6 ? 3 : 0), .8);
  put(new RoundedBoxGeometry(12, 26, 9, 2, 1), black, 66, 30, 5);
  for (let i = 0; i < 12; i++) put(new BoxGeometry(1, 2.4, 2.4), gold, 72.300, 21 + (i % 6) * 3.7, i < 6 ? 3.2 : 7);
  group.position.z = -29;
  return group;
}

function bracket() {
  const group = new Group();
  group.add(mesh(new RoundedBoxGeometry(122, 1.6, 74, 2, .5), steel, { y: -178, x: -6, z: 0 }));
  const port = (x, w) => { group.add(mesh(new RoundedBoxGeometry(w, 3, 7, 2, 1), steel, { x, y: -179.500, z: -24 })); group.add(mesh(new RoundedBoxGeometry(w - 2.500, 3.4, 4.6, 2, .8), black, { x, y: -179.600, z: -24 })); };
  port(-52, 16); port(-32, 16); port(-10, 18); port(12, 18); port(34, 18);
  return group;
}

function backplate(metalGold) {
  const group = new Group();
  const shape = plate(W, H - 4, 9);
  shape.holes.push(circle(0, 115, 54));
  shape.holes.push(new Path().setFromPoints([[-13, -61], [13, -61], [13, -35], [-13, -35]].map(([x, y]) => new Vector3(x, y, 0))));
  group.add(mesh(extrude(shape, 1.8, .6), metalGold, { z: -37 }));
  group.add(mesh(new TorusGeometry(54, 1.8, 12, 110), metalGold, { y: 115, z: -38 }));
  group.add(mesh(new TorusGeometry(57.400, 1.4, 12, 110), glow, { y: 115, z: -38 }));
  // the spring bracket behind the GPU
  for (const a of [Math.PI / 4, -Math.PI / 4]) group.add(mesh(new RoundedBoxGeometry(76, 9, 2.6, 2, .8), black, { y: -48, z: -39.500, rz: a }));
  group.add(mesh(new RoundedBoxGeometry(30, 30, 3, 3, 1), black, { y: -48, z: -39.500 }));
  for (const [x, y] of [[-26, -74], [26, -74], [-26, -22], [26, -22]]) group.add(mesh(new CylinderGeometry(3.4, 3.4, 4, 24), steel, { x, y, z: -40, rx: Math.PI / 2 }));
  // engraved lines and mosaic
  for (const [x, y, l, r] of [[-44, -112, 50, .9], [42, -118, 46, -.8], [-50, 0, 40, .5], [50, -4, 36, -.62]]) group.add(mesh(new BoxGeometry(l, .8, .4), metal('#8a6420', .4), { x, y, z: -38.200, rz: r }));
  const corner = (points) => group.add(mesh(extrude(polygon(points), 1.4, .4), tileFace, { z: -39.600 }));
  corner([[71, 172], [71, 140], [62, 151], [44, 168], [38, 172]]);
  corner([[-71, 172], [-71, 140], [-62, 151], [-44, 168], [-38, 172]]);
  corner([[71, 88], [71, 50], [34, 55], [52, 74]]);
  const name = engraving('RTX 5090', 96, 25, '#5a3c08');
  name.position.set(6, 24, -39.1);
  name.rotation.set(0, Math.PI, 0);
  const maker = engraving('Mohamed Emara', 84, 13, '#5a3c08');
  maker.position.set(4, -146, -39.1);
  maker.rotation.set(0, Math.PI, 0);
  group.add(name, maker);
  const fan = createFan(metalGold);
  fan.position.set(0, 115, -30);
  fan.rotation.y = Math.PI;
  group.add(fan);
  group.spin = (a) => fan.spin(a);
  return group;
}

/** The whole card. explode(0..1) pulls the layers apart from front to back, uncover(0..1) takes the cooler off, spin(angle) turns the fans. */
export function createCard() {
  const card = new Group();
  const body = new Group();
  body.scale.setScalar(1 / LENGTH);
  card.add(body);
  const [front, fins, chamber, pcb, back, io] = [shroud(gold), finStack(), vaporChamber(), board(), backplate(gold), bracket()];
  body.add(front, fins, chamber, pcb, back, io);
  body.rotation.z = -Math.PI / 2; // lies on its long side, as it does in a case
  const rest = { fins: fins.position.z, chamber: chamber.position.z, pcb: pcb.position.z };

  /** Lift the shroud, the fins and the vapor chamber up and away, one after the other. */
  card.uncover = (t) => {
    [front, fins, chamber].forEach((part, i) => {
      const up = Math.min(1, Math.max(0, t * 1.5 - i * .25));
      part.position.x = -up * up * 460;
      part.visible = up < 1;
    });
  };
  card.explode = (t) => {
    front.position.z = t * 118;
    fins.position.z = rest.fins + t * 62;
    chamber.position.z = rest.chamber + t * 26;
    pcb.position.z = rest.pcb - t * 26;
    io.position.z = -t * 26;
    back.position.z = -t * 92;
  };
  card.spin = (a) => { front.spin(a); back.spin(a); };
  /** The layers, for lines that point at them. Their units are millimetres; x runs down, y along the card. */
  card.parts = { front, fins, chamber, pcb, back };
  return card;
}
