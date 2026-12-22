// 21,760 dots, one for every CUDA core. They start on the chip in 170 groups of 128, fly out, and draw a picture:
// 170 columns of 128 pixels, each column drawn by one group. The picture is the card itself, sampled live.

import { BufferAttribute, BufferGeometry, HalfFloatType, Matrix4, Mesh, MeshBasicMaterial, OrthographicCamera, PlaneGeometry, Points, Scene, ShaderMaterial, Vector4, WebGLRenderTarget } from './vendor/three.js';

export const GROUPS = 170;
export const PER_GROUP = 128;
const [ACROSS, DOWN] = [10, 17];           // the groups on the chip, each 16 dots wide and 8 high
const [CHIP_LONG, CHIP_SHORT] = [30, 23];  // mm

export function createCores() {
  const [position, cell] = [[], []];
  for (let g = 0; g < GROUPS; g++) for (let k = 0; k < PER_GROUP; k++) {
    const [gx, gy] = [Math.floor(g / DOWN), g % DOWN];
    const x = (gx + .1 + (k % 16) / 15 * .8) / ACROSS - .5;
    const y = (gy + .12 + (k >> 4) / 7 * .76) / DOWN - .5;
    position.push(y * CHIP_SHORT, -48 + x * CHIP_LONG, 5.4); // x runs down and y along the card
    cell.push((g + .5) / GROUPS, 1 - (k + .5) / PER_GROUP);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
  geometry.setAttribute('cell', new BufferAttribute(new Float32Array(cell), 2));
  const picture = new WebGLRenderTarget(480, 300, { type: HalfFloatType });
  const uniforms = {
    chip: { value: new Matrix4() },   // from the chip to the screen, kept from the last look at it
    place: { value: new Vector4() },  // middle and size of the picture on the screen, -1 to 1
    picture: { value: picture.texture }, time: { value: 0 }, fly: { value: 0 }, grow: { value: 0 }, strength: { value: 0 }, dot: { value: 3 }, pixel: { value: 6 },
  };
  const dots = new Points(geometry, new ShaderMaterial({
    uniforms, transparent: true, depthTest: false, depthWrite: false,
    vertexShader: `
      attribute vec2 cell; uniform mat4 chip; uniform vec4 place; uniform sampler2D picture; uniform float time, fly, grow, dot, pixel; varying vec3 vColour;
      float rand(float n) { return fract(sin(n * 91.345) * 47453.5453); }
      void main() {
        float group = floor(cell.x * 170.);
        float own = rand(group * 128. + cell.y * 128.);
        float t = smoothstep(0., 1., clamp(fly * 1.9 - cell.x * .7 - own * .2, 0., 1.));
        vec4 from = chip * vec4(position, 1.);
        vec2 to = place.xy + (cell - .5) * place.zw;
        vec2 bend = vec2(rand(own * 7.) - .5, rand(own * 13.) - .5) * sin(t * 3.14159) * .7;
        gl_Position = vec4(mix(from.xy / from.w, to, t) + bend, 0., 1.);
        gl_PointSize = mix(dot, pixel * mix(.74, 1.04, grow), t);
        float busy = .3 + .7 * pow(.5 + .5 * sin(time * (1.5 + rand(group) * 3.) + rand(group + .5) * 40.), 2.);
        vec3 core = mix(vec3(1., .62, .16), vec3(.2, .95, 1.), step(.8, rand(group + 3.))) * busy;
        vColour = mix(core, max(texture2D(picture, to * .5 + .5).rgb, vec3(.008, .02, .023) * (1. - grow)), smoothstep(.75, 1., t));
      }`,
    fragmentShader: `
      uniform float strength; varying vec3 vColour;
      void main() {
        gl_FragColor = vec4(vColour, strength);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  dots.frustumCulled = false;

  const layer = new Scene();
  const veil = new Mesh(new PlaneGeometry(2, 2), new MeshBasicMaterial({ color: '#000', transparent: true, opacity: 0, depthTest: false }));
  veil.renderOrder = -1;
  layer.add(veil, dots);
  return { layer, eye: new OrthographicCamera(-1, 1, 1, -1, -1, 1), veil: veil.material, dots, uniforms, picture };
}
