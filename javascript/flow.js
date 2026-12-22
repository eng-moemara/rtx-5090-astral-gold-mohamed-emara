// What moves through the card: air through the four fans, and data between the memory and the GPU.
// Both live in the card's own units: millimetres, x down, y along the card, z out of its front.

import { AdditiveBlending, BufferAttribute, BufferGeometry, LineSegments, Points, ShaderMaterial } from './vendor/three.js';

const noise = (i, k) => Math.abs((Math.sin(i * 127.1 + k * 311.7) * 43758.5453) % 1);
const glowing = (uniforms, vertexShader, fragmentShader) => new ShaderMaterial({ uniforms, vertexShader, fragmentShader, transparent: true, depthWrite: false, blending: AdditiveBlending });
const geometryOf = (attributes) => {
  const geometry = new BufferGeometry();
  for (const [name, [array, size]] of Object.entries(attributes)) geometry.setAttribute(name, new BufferAttribute(new Float32Array(array), size));
  return geometry;
};

/** Air comes in cool at the front, turns with the blades and leaves warm at the back. */
export function createAir(count = 3900) {
  const place = [];
  for (let i = 0; i < count; i++) place.push([-115, 0, 115][i % 3], noise(i, 1) * Math.PI * 2, 14 + Math.sqrt(noise(i, 2)) * 36, noise(i, 3));
  const uniforms = { time: { value: 0 }, strength: { value: 0 }, dot: { value: 3 } };
  const air = new Points(geometryOf({ position: [new Array(count * 3).fill(0), 3], place: [place, 4] }), glowing(uniforms, `
    attribute vec4 place; uniform float time, dot; varying vec3 vColour; varying float vFade;
    void main() {
      float way = fract(place.w + time * (.22 + .12 * fract(place.w * 7.)));
      float z = 230. - 430. * way;
      float turn = place.y + smoothstep(60., -120., z) * 2.6;
      float r = place.z * (1. + .35 * smoothstep(40., 230., z));
      vec4 view = modelViewMatrix * vec4(cos(turn) * r, place.x + sin(turn) * r, z, 1.);
      gl_Position = projectionMatrix * view;
      gl_PointSize = dot * (1.6 + fract(place.w * 13.)) / -view.z;
      vColour = mix(vec3(.12, .85, .9), vec3(1., .42, .1), smoothstep(30., -40., z));
      vFade = smoothstep(0., .2, way) * smoothstep(1., .8, way);
    }`, `
    uniform float strength; varying vec3 vColour; varying float vFade;
    void main() { float d = length(gl_PointCoord - .5); gl_FragColor = vec4(vColour, smoothstep(.5, .1, d) * vFade * strength); }`));
  air.frustumCulled = false;
  return Object.assign(air, { uniforms });
}

/** 512 lines: 32 from each of the 16 memory chips to the edge of the GPU. */
export function createBus() {
  const position = [];
  const way = [];
  const MIDDLE = -48;
  for (let line = 0; line < 512; line++) {
    const side = line >> 7;                       // four sides with four chips each
    const chip = (line >> 5) & 3;
    const across = -24 + chip * 16 + ((line & 31) / 31 - .5) * 11;
    const upright = side < 2;                     // these two sides meet the longer edge of the chip
    const end = ((line & 127) / 127 - .5) * (upright ? 29 : 22);
    const out = side % 2 ? 1 : -1;
    const stops = upright ? [[40, across], [31, across], [19, end], [12.2, end]] : [[41, across], [32, across], [22, end], [15.7, end]];
    const seed = noise(line, 4);
    for (let s = 0; s < 3; s++) for (const k of [s, s + 1]) {
      const [far, wide] = stops[k];
      position.push(...(upright ? [far * out, MIDDLE + wide, 4.3] : [wide, MIDDLE + far * out, 4.3]));
      way.push([0, .3, .75, 1][k], seed);
    }
  }
  const uniforms = { time: { value: 0 }, strength: { value: 0 } };
  const bus = new LineSegments(geometryOf({ position: [position, 3], way: [way, 2] }), glowing(uniforms, `
    attribute vec2 way; varying vec2 vWay;
    void main() { vWay = way; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`, `
    uniform float time, strength; varying vec2 vWay;
    void main() {
      float there = step(.5, fract(vWay.y * 5.)) * 2. - 1.; // half of them read, half of them write
      float run = fract(vWay.x * 1.1 * there + time * (.7 + vWay.y * .5) + vWay.y * 9.);
      float pulse = smoothstep(.0, .08, run) * smoothstep(.4, .08, run);
      gl_FragColor = vec4(mix(vec3(.05, .5, .55), vec3(.65, 1., 1.), pulse), (.28 + .9 * pulse) * strength);
    }`));
  bus.frustumCulled = false;
  return Object.assign(bus, { uniforms });
}
