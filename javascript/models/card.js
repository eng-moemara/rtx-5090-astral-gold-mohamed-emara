// The gold graphics card, modelled in millimetres from its real size (357.6 x 149.3 x 76) and scaled so its length is 1 unit.
// It stands upright: x across, y along, z towards you. Layers, front to back: shroud with fans, fins, vapor chamber, board, backplate.

import {
  BoxGeometry, CanvasTexture, CatmullRomCurve3, CylinderGeometry, DoubleSide, ExtrudeGeometry, Group, InstancedMesh,
  MeshBasicMaterial, MeshStandardMaterial, Object3D, Path, PlaneGeometry, RepeatWrapping, RoundedBoxGeometry, Shape,
  SphereGeometry, SRGBColorSpace, TorusGeometry, TubeGeometry, Vector3,
} from '../vendor/three.js';
import { lathe, mesh, metal, plastic } from '../stage.js';

const LENGTH = 357.6;
const [W, H] = [149.3, LENGTH];
const FAN_Y = [-115, 0, 115];

// --- materials ------------------------------------------------------------------

/** Gold that can still be wet: above `wet.value` (a height in the scene) it is plated, below it is bare metal. */
export function goldMaterial(wet, roughness = .24) {
  const material = new MeshStandardMaterial({ color: '#ffc658', metalness: 1, roughness, envMapIntensity: 1.5, side: DoubleSide });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.wet = wet;
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vPlace; varying vec3 vBulge;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPlace = (modelMatrix * vec4(position, 1.)).xyz; vBulge = normalMatrix * vec3(position.x / 230. + .05 * sin(position.y * .045), position.y / 420., 0.);');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vPlace; varying vec3 vBulge; uniform float wet;')
      // Pressed metal is never quite flat: bending the normal lets the studio lights sweep across it.
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize(normal + vBulge * .6);').replace('#include <color_fragment>', `
      float run = 9. * sin(vPlace.x * .06 + sin(vPlace.x * .021) * 2.) + 5. * sin(vPlace.x * .14);
      float plated = smoothstep(wet - 3., wet + 3., vPlace.y + run);
      diffuseColor.rgb = mix(vec3(.34, .36, .38), diffuseColor.rgb, plated);`);
  };
  return material;
}
const always = { value: -1e6 };
export const gold = goldMaterial(always);
const steel = metal('#d5d9dc', .22);
const nickel = metal('#c7ccd0', .2);
const copper = metal('#c47a48', .25);
const black = plastic('#121416', .42);
const boardBlack = plastic('#14181c', .55);
const chip = plastic('#2a2d31', .3);
const glow = new MeshStandardMaterial({ color: '#0d5a66', emissive: '#22d3e6', emissiveIntensity: 1.5, roughness: .4 });

/** Turquoise mosaic: small triangles, a few of them lit. */
export const mosaic = (() => {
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
export function createFan(hubGold = gold) {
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

/**
 * The whole card.
 *   open(0..1)     shroud and backplate swing apart around the bottom edge
 *   explode(0..1)  the layers pull apart, front to back
 *   coat(height)   gold above this height in the scene, bare metal below
 */
export function createCard() {
  const card = new Group();
  const body = new Group();
  body.scale.setScalar(1 / LENGTH);
  card.add(body);
  const wet = { value: -1e6 };
  const plated = goldMaterial(wet);
  const [front, fins, chamber, pcb, back, io] = [shroud(plated), finStack(), vaporChamber(), board(), backplate(plated), bracket()];
  const swing = (part) => { const hinge = new Group(); hinge.position.y = -H / 2; part.position.y += H / 2; hinge.add(part); body.add(hinge); return hinge; };
  const cooler = new Group();
  cooler.add(front, fins);
  const left = swing(cooler);
  const right = swing(back);
  body.add(chamber, pcb, io);
  const rest = { fins: fins.position.z, chamber: chamber.position.z, pcb: pcb.position.z };
  let opened = 0;

  card.open = (t) => {
    opened = t;
    left.rotation.set(0, t * .3, t * .44);
    left.position.set(-t * 92, -H / 2 + t * 26, t * 20);
    right.rotation.set(0, t * (Math.PI - .3), -t * .44, 'ZYX');
    right.position.set(t * 92, -H / 2 + t * 26, -t * 10);
    pcb.position.y = t * 34;
    chamber.visible = t < .02;
  };
  card.explode = (t) => {
    front.position.z = t * 118;
    fins.position.z = rest.fins + t * 62;
    chamber.position.z = rest.chamber + t * 26;
    chamber.visible = opened < .02 || t > 0;
    pcb.position.z = rest.pcb - t * 26;
    io.position.z = -t * 26;
    back.position.z = -t * 92;
  };
  card.spin = (a) => { front.spin(a); back.spin(a); };
  card.coat = (height) => { wet.value = height; };
  return card;
}

// --- what falls out ----------------------------------------------------------------
const unit = (geometry, size) => geometry.clone().scale(1 / size, 1 / size, 1 / size);
const nugget = (() => {
  const geometry = new SphereGeometry(.5, 9, 7).toNonIndexed();
  const p = geometry.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    const k = 1 + .26 * Math.sin(x * 9 + y * 5) * Math.cos(z * 8 + x * 3);
    p.setXYZ(i, x * k * 1.2, y * k * .85, z * k);
  }
  geometry.computeVertexNormals();
  return geometry;
})();
const screw = lathe([[0, .42], [.3, .4], [.34, .3], [.34, .16], [.15, .12], [.14, -.6], [0, -.7]], 20);
const goldPart = metal('#e8b040', .2, { envMapIntensity: 1.3 });
export const LOOSE_PARTS = [
  { geometry: unit(memoryGeometry, 14), material: memoryFace, count: 16, size: .062 },
  { geometry: new BoxGeometry(.78, 1, .07), material: metal('#9fb0c8', .07), count: 6, size: .085 },
  { geometry: new RoundedBoxGeometry(1, 1, .7, 2, .1), material: metal('#6b6e72', .45), count: 14, size: .036 },
  { geometry: new CylinderGeometry(.5, .5, 1.1, 24), material: metal('#2f3134', .35), count: 14, size: .034 },
  { geometry: nugget, material: goldPart, count: 44, size: .036 },
  { geometry: screw, material: steel, count: 18, size: .034 },
];

// --- the rest of the pour ------------------------------------------------------------
/** The cooler standing up: hot chip and vapor chamber below, heat pipes, fins above. heat(time) sends warmth up the pipes. */
export function createCooler() {
  const cooler = new Group();
  cooler.add(mesh(lathe([[0, .42], [.2, .42], [.31, .47], [.33, .5], [.31, .5], [.19, .44], [0, .44]], 64), gold));
  for (let i = 0; i < 17; i++) cooler.add(mesh(new RoundedBoxGeometry(.92, .008, .5, 1, .003), i % 16 ? nickel : gold, { y: -.12 + i * .032 }));
  const time = { value: 0 };
  const pipe = metal('#c98a5e', .22);
  pipe.onBeforeCompile = (shader) => {
    shader.uniforms.time = time;
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying float vUp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvUp = position.y;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vUp; uniform float time;').replace('#include <emissivemap_fragment>', `
      float cool = 1. - smoothstep(-.34, .3, vUp);
      totalEmissiveRadiance += vec3(1., .22, .03) * cool * (.35 + .65 * smoothstep(.55, 1., sin(vUp * 26. - time * 5.)));`);
  };
  for (let i = 0; i < 5; i++) for (const z of [-.1, .1]) {
    const x = -.36 + i * .18;
    const points = [[x * .3, -.33, z * .6], [x * .75, -.3, z], [x, -.2, z], [x, 0, z], [x, .42, z]].map((p) => new Vector3(...p));
    cooler.add(mesh(new TubeGeometry(new CatmullRomCurve3(points), 50, .021, 14), pipe));
  }
  cooler.add(mesh(new RoundedBoxGeometry(.62, .05, .42, 3, .015), nickel, { y: -.36 }));
  cooler.add(mesh(new RoundedBoxGeometry(.5, .02, .36, 2, .006), copper, { y: -.395 }));
  const hot = new MeshStandardMaterial({ color: '#4a1a08', emissive: '#ff5a14', emissiveIntensity: 1.4 });
  cooler.add(mesh(new BoxGeometry(.24, .022, .2), hot, { y: -.418 }));
  cooler.add(mesh(new RoundedBoxGeometry(.44, .02, .38, 2, .006), plastic('#1f3a2c', .5), { y: -.44 }));
  cooler.add(mesh(new RoundedBoxGeometry(.9, .018, .5, 2, .006), boardBlack, { y: -.462 }));
  cooler.heat = (t) => { time.value = t; hot.emissiveIntensity = 1.1 + .5 * Math.sin(t * 5); };
  return cooler;
}

/** A graphite mould. fill(0..1) raises the gold; cool(0..1) lets it set and shows the stamp. */
export function createMould(liquidGold) {
  const mould = new Group();
  const graphite = plastic('#2a2b2d', .7, { metalness: .3 });
  const wall = (x, z, w, d) => mould.add(mesh(new RoundedBoxGeometry(w, .8, d, 2, .03), graphite, { x, z, y: -.1 }));
  wall(-1.14, 0, .14, 1.12); wall(1.14, 0, .14, 1.12); wall(0, -.5, 2.4, .14); wall(0, .5, 2.4, .14);
  mould.add(mesh(new BoxGeometry(2.3, .1, 1), graphite, { y: -.45 }));
  const bar = mesh(new BoxGeometry(2.16, 1, .88), liquidGold);
  mould.add(bar);
  const stamp = engraving('999', 1.1, .5, '#6b4708', 760);
  stamp.rotation.x = -Math.PI / 2;
  mould.add(stamp);
  mould.fill = (t) => {
    const h = Math.max(.001, t * .62);
    bar.scale.y = h;
    bar.position.y = -.4 + h / 2;
    stamp.position.y = -.4 + h + .006;
  };
  mould.cool = (t) => { stamp.material.opacity = t; stamp.visible = t > .01; };
  mould.fill(0);
  mould.cool(0);
  return mould;
}

/** A graphite crucible, glowing at the lip. */
export function createCrucible(liquidGold) {
  const crucible = new Group();
  const graphite = plastic('#303134', .62, { metalness: .35, side: DoubleSide });
  crucible.add(mesh(lathe([[0, -.5], [.2, -.5], [.27, -.44], [.36, .1], [.38, .44], [.375, .5], [.335, .5], [.325, .42], [.3, .1], [.22, -.36], [0, -.4]], 72), graphite));
  crucible.add(mesh(new TorusGeometry(.352, .018, 12, 72), new MeshStandardMaterial({ color: '#5a1e06', emissive: '#ff7a1f', emissiveIntensity: 1.3 }), { y: .492, rx: Math.PI / 2 }));
  crucible.add(mesh(lathe([[.375, -.02], [.4, 0], [.4, .07], [.385, .09]], 72), gold));
  for (const side of [-1, 1]) crucible.add(mesh(new CylinderGeometry(.045, .045, .16, 24), gold, { z: side * .45, y: .035, rx: Math.PI / 2 }));
  crucible.add(mesh(new CylinderGeometry(.32, .3, .02, 60), liquidGold, { y: .4 }));
  return crucible;
}
