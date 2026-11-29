import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { makeGlyphAtlas } from './codeGrid.js';
import { DUO_VERT, DUO_FRAG } from './duoMaterial.js';

const loader = new GLTFLoader();
const cache = new Map();
export function loadModel(name) {
  if (!cache.has(name)) cache.set(name, loader.loadAsync(`${import.meta.env.BASE_URL}models/${name}.glb`));
  return cache.get(name);
}

// Re-skins a character scene in the site's two voices: every part keeps its own colour but is
// painted on the left of a seam and typed in code on the right. The seam runs through the figure's
// head and follows it as it moves; the meshes keep their rig and baked animation untouched.
let ATLAS = null;
function duoFigure(model, scene) {
  ATLAS ??= makeGlyphAtlas();
  const shared = { uCenterX: { value: 0 }, uTime: { value: 0 }, uDpr: { value: 1 }, uAtlas: { value: ATLAS }, uRect: { value: new THREE.Vector4() }, uShow: { value: 0 } };
  const cache = new Map();
  model.traverse((o) => {
    if (!o.isMesh) return;
    const m = o.material;
    if (m.transparent && m.opacity < 0.5) return;                              // the contact shadow stays a soft disc
    const glow = m.emissive && m.emissiveIntensity > 0 && (m.emissive.r + m.emissive.g + m.emissive.b) > 0.05 ? 1 : 0;
    const key = `${m.color.getHexString()}-${glow}-${m.side}`;
    if (!cache.has(key)) {
      const color = m.color.clone(); if (glow) color.lerp(m.emissive, 0.5);
      cache.set(key, new THREE.ShaderMaterial({
        uniforms: { ...shared, uColor: { value: color.convertLinearToSRGB() }, uSeed: { value: cache.size * 1.7 }, uPatch: { value: 0.2 }, uGlow: { value: glow } },
        vertexShader: DUO_VERT, fragmentShader: DUO_FRAG, side: m.side, toneMapped: false,
      }));
    }
    o.material = cache.get(key);
  });
  // Behind the figure, the stage itself is split the same way as the hero: a sheet of paper
  // left of the seam (so ink and pigment read), a dim screen of code to the right of it.
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms: shared, transparent: true, depthWrite: false, toneMapped: false,
    vertexShader: /* glsl */ `void main() { gl_Position = vec4(position.xy, 0.9999, 1.); }`,
    fragmentShader: /* glsl */ `
      uniform vec4 uRect; uniform float uCenterX, uTime, uDpr, uShow; uniform sampler2D uAtlas;
      const vec3 PAPER = vec3(.953, .929, .882), NIGHT = vec3(.03, .037, .05);
      float hash21(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
      float vnoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
        return mix(mix(hash21(i), hash21(i + vec2(1, 0)), f.x), mix(hash21(i + vec2(0, 1)), hash21(i + vec2(1, 1)), f.x), f.y); }
      void main() {
        vec2 fc = gl_FragCoord.xy / uDpr, half_ = uRect.zw * .5, q = abs(gl_FragCoord.xy - uRect.xy - half_) - half_ + 18. * uDpr;
        float box = length(max(q, 0.)) - 18. * uDpr, a = smoothstep(1., -1., box / uDpr);               // rounded corners, to match the card
        vec3 c;
        if (gl_FragCoord.x < uCenterX) {
          c = PAPER - .03 * hash21(floor(fc * 1.6)) - .035 * vnoise(fc * .012);
          float row = vnoise(vec2(fc.y * .11, 3.)), reach = (uCenterX - gl_FragCoord.x) / uRect.z;     // dry strokes of pigment near the seam
          float stroke = step(.74, vnoise(vec2(fc.y * .5, 9.))) * smoothstep(.1 + .5 * row, .02, reach) * step(.62, row + .25 * vnoise(vec2(fc.x * .3, fc.y * 2.)));
          c = mix(c, row < .5 ? vec3(1., .7, .18) : row < .7 ? vec3(.1, .76, .68) : vec3(1., .35, .2), stroke * .5);
        } else {
          vec2 cs = vec2(4.6, 7.8), cell = floor(fc / cs), f = fract(fc / cs);
          float clock = uTime * .5 + hash21(cell) * 9., idx = 1. + floor(hash21(cell * 1.7 + floor(clock)) * 93.);
          vec2 auv = (vec2(mod(idx, 16.), floor(idx / 16.)) + clamp(f, .04, .96)) / vec2(16., 6.);
          c = NIGHT + vec3(.25, .8, .6) * texture2D(uAtlas, vec2(auv.x, 1. - auv.y)).r * (.06 + .1 * (1. - smoothstep(0., .25, fract(clock))));
          c *= .93 + .07 * sin(fc.y * 2.2);
        }
        gl_FragColor = vec4(c, a * uShow);
      }`,
  }));
  sheet.frustumCulled = false; scene.add(sheet);
  return { shared, anchor: model.getObjectByName('av_head') ?? model, v: new THREE.Vector3() };
}

// An animated GLB living inside a DOM placeholder. It plays its baked clip, leans
// toward the cursor, speeds up on hover, spins with scroll and when clicked.
export class IconView {
  constructor(el, gltf, env) {
    this.el = el; this.margin = 40;
    this.hoverEl = el.closest('[data-hover]') || el;
    this.scene = new THREE.Scene(); this.scene.environment = env; this.scene.environmentIntensity = 0.9;
    const key = new THREE.DirectionalLight(0xfff1dc, 2.6); key.position.set(2.5, 4, 5); this.scene.add(key);
    const rim = new THREE.DirectionalLight(0x6fa8ff, 2.2); rim.position.set(-4, 1.5, -3); this.scene.add(rim);
    this.camera = new THREE.PerspectiveCamera(26, 1, 0.1, 50);

    const model = gltf.scene.clone(true);
    const box = new THREE.Box3().setFromObject(model), size = box.getSize(new THREE.Vector3());
    model.position.sub(box.getCenter(new THREE.Vector3()));
    this.fit = new THREE.Group(); this.fit.add(model); this.fit.scale.setScalar(2 / (Math.max(size.x, size.y, size.z) * 1.12));
    this.pivot = new THREE.Group(); this.pivot.add(this.fit); this.scene.add(this.pivot);
    this.mixer = new THREE.AnimationMixer(model);
    if (gltf.animations[0]) this.mixer.clipAction(gltf.animations[0]).play();
    if ('figure' in el.dataset) this.duo = duoFigure(model, this.scene);
    this.rise = parseFloat(el.dataset.rise ?? '0');          // frames the scene higher: a medium shot instead of head to toe

    this.hover = 0; this.spin = 0; this.spinVel = 0; this.lean = new THREE.Vector2(); this.appear = 0;
    this.baseTilt = parseFloat(el.dataset.tilt ?? '0.12'); this.phase = Math.random() * 10;
    this.still = 'still' in el.dataset;                    // character scenes: lean toward the cursor, never spin
    this.zoom = parseFloat(el.dataset.zoom ?? '1');
    if (!this.still) this.hoverEl.addEventListener('click', () => { this.spinVel += 14; });
  }

  update(dt, t, rect) {
    const ptr = this.stage.pointer, h = this.hoverEl.getBoundingClientRect();
    const over = ptr.x >= h.left && ptr.x <= h.right && ptr.y >= h.top && ptr.y <= h.bottom;
    this.hover += ((over ? 1 : 0) - this.hover) * Math.min(1, dt * 7);
    this.appear += (1 - this.appear) * Math.min(1, dt * 3);
    this.mixer.update(dt * (this.still ? 1 : 1 + this.hover * 1.8));

    const cx = rect.left + rect.width / 2, cy = rect.top + rect.height / 2;
    const lx = THREE.MathUtils.clamp((ptr.x - cx) / this.stage.width, -1, 1), ly = THREE.MathUtils.clamp((ptr.y - cy) / this.stage.height, -1, 1);
    this.lean.x += (lx - this.lean.x) * Math.min(1, dt * 5); this.lean.y += (ly - this.lean.y) * Math.min(1, dt * 5);
    if (!this.still) this.spinVel += this.stage.scroll.v * dt * 0.02;
    this.spinVel *= Math.exp(-dt * 2.6); this.spin += this.spinVel * dt;

    if (this.still) {
      this.pivot.rotation.set(this.baseTilt + this.lean.y * 0.1, -0.36 + this.lean.x * 0.3, 0);   // turned so the figure's face is toward us
      this.pivot.position.y = -this.rise;
    } else {
      this.pivot.rotation.set(this.baseTilt + this.lean.y * 0.4, this.spin + this.lean.x * 0.6 + Math.sin(t * 0.5 + this.phase) * 0.1, 0);
      this.pivot.position.y = Math.sin(t * 1.1 + this.phase) * 0.035;
    }
    const e = 1 - (1 - this.appear) ** 3;
    this.pivot.scale.setScalar(e * (1 + this.hover * (this.still ? 0.03 : 0.1)));

    const aspect = rect.width / rect.height;
    if (aspect !== this.aspect) {
      this.aspect = this.camera.aspect = aspect;
      const fit = 1.1 / Math.sin(THREE.MathUtils.degToRad(this.camera.fov / 2));
      this.camera.position.set(0, 0, fit / Math.min(1, aspect) / this.zoom); this.camera.updateProjectionMatrix();
    }
    if (this.duo) {                                                          // where the seam through the figure falls on screen
      const d = this.duo, dpr = this.stage.dpr;
      this.camera.updateMatrixWorld(); this.scene.updateMatrixWorld();
      d.anchor.getWorldPosition(d.v).project(this.camera);
      d.shared.uCenterX.value = (rect.left + (d.v.x * 0.5 + 0.5) * rect.width) * dpr;
      // the camera drifts to keep the figure a little left of centre, so paper and code each get a fair share of the stage
      this.pivot.position.x = THREE.MathUtils.clamp(this.pivot.position.x + (-0.14 - d.v.x) * Math.min(1, dt * 2.2), -0.7, 0.7);
      d.shared.uTime.value = t; d.shared.uDpr.value = dpr; d.shared.uShow.value = Math.min(1, this.appear * 1.4);
      d.shared.uRect.value.set(rect.left * dpr, (this.stage.height - rect.bottom) * dpr, rect.width * dpr, rect.height * dpr);
    }
  }

  onVisible(v) { if (v) this.appear = Math.min(this.appear, 0.2); }

  render(renderer, rect) {
    if (!this.stage.setRect(rect)) return;
    renderer.clearDepth();
    renderer.render(this.scene, this.camera);
  }
}
