import * as THREE from 'three';

const TAU = Math.PI * 2;
const wrap = (a) => ((((a + Math.PI) % TAU) + TAU) % TAU) - Math.PI;

// The four discipline marks, drawn in a 30×30 box. The legend under the scene uses the same paths.
export const SKILL_GLYPHS = {
  design: { stroke: ['M3 21 C8 3, 20 27, 27 7'], thin: ['M3 21 L9 9', 'M27 7 L20 20'], dots: [[3, 21, 2.3], [27, 7, 2.3], [9, 9, 1.3], [20, 20, 1.3]] },
  code: { stroke: ['M10 8 L3 15 L10 22', 'M20 8 L27 15 L20 22', 'M17 5 L13 25'] },
  ai: { fill: ['M13 4 Q14 14.5 24 16 Q14 17.5 13 28 Q12 17.5 2 16 Q12 14.5 13 4 Z', 'M24 3 Q24.5 7.4 28.5 8 Q24.5 8.6 24 13 Q23.5 8.6 19.5 8 Q23.5 7.4 24 3 Z'] },
  lead: { stroke: ['M15 4 A11 11 0 1 1 14.99 4'], fill: ['M20.5 9.5 L17.2 17.2 L9.5 20.5 L12.8 12.8 Z'] },
};

// Rasterise a mark and scatter points over its ink: these are the particles' "home" positions.
function samplePoints(glyph, count) {
  const N = 180, cv = document.createElement('canvas'); cv.width = cv.height = N;
  const ctx = cv.getContext('2d', { willReadFrequently: true });
  ctx.scale(N / 30, N / 30); ctx.lineCap = ctx.lineJoin = 'round'; ctx.fillStyle = ctx.strokeStyle = '#fff';
  ctx.lineWidth = 2.5; for (const d of glyph.stroke ?? []) ctx.stroke(new Path2D(d));
  ctx.lineWidth = 1.1; for (const d of glyph.thin ?? []) ctx.stroke(new Path2D(d));
  for (const d of glyph.fill ?? []) ctx.fill(new Path2D(d));
  for (const [x, y, r] of glyph.dots ?? []) { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); }
  const px = ctx.getImageData(0, 0, N, N).data, ink = [];
  for (let i = 0; i < N * N; i++) if (px[i * 4 + 3] > 110) ink.push(i);
  const out = new Float32Array(count * 2);
  for (let i = 0; i < count; i++) {
    const p = ink[Math.floor(Math.random() * ink.length)];
    out[i * 2] = ((p % N) + Math.random()) / N - 0.5; out[i * 2 + 1] = 0.5 - (Math.floor(p / N) + Math.random()) / N;
  }
  return out;
}

const DISC = /* glsl */ `float a = smoothstep(.5, .0, length(gl_PointCoord - .5))`;

// About section: the skill set as a small galaxy made only of light. A spiral core turns
// slowly in the middle; each discipline is an orbit of drifting particles, and its mark
// (curve, brackets, spark, compass) is not an object but a crowd of particles that stream
// in along the orbit, settle into the shape for a while, then let go and flow on.
export class SkillOrbitView {
  constructor(el, rings) {
    this.el = el; this.margin = 40; this.focus = -1; this.auto = -1; this.autoT = 1.5; this.held = false;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(26, 1, 0.1, 80);
    this.root = new THREE.Group(); this.scene.add(this.root);
    this.lean = new THREE.Vector2();
    this.time = { value: 0 }; this.dpr = { value: 1 };
    this.coreColor = new THREE.Color(0x6f93ff); this.coreTarget = new THREE.Color(0x6f93ff);
    const points = (geo, uniforms, vertexShader, fragmentShader) => {
      const p = new THREE.Points(geo, new THREE.ShaderMaterial({
        uniforms: { uTime: this.time, uDpr: this.dpr, ...uniforms }, vertexShader, fragmentShader,
        transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, toneMapped: false,
      }));
      p.frustumCulled = false; return p;
    };
    const attr = (geo, name, arr, size) => geo.setAttribute(name, new THREE.BufferAttribute(arr, size));

    // ── spiral core: three arms, the inside turning faster than the rim
    {
      const N = 3000, P = new Float32Array(N * 3), S = new Float32Array(N), pos = new Float32Array(N * 3);
      for (let i = 0; i < N; i++) {
        const r = 0.04 + Math.random() ** 1.4 * 1.25, arm = Math.floor(Math.random() * 3);
        P.set([r, arm * (TAU / 3) + r * 3.4 + (Math.random() - 0.5) * (0.9 - r * 0.35), (Math.random() - 0.5) * 0.16 * (1.2 - r)], i * 3); S[i] = Math.random();
      }
      const g = new THREE.BufferGeometry(); attr(g, 'position', pos, 3); attr(g, 'aP', P, 3); attr(g, 'aSeed', S, 1);
      this.root.add(points(g, { uColor: { value: this.coreColor } }, /* glsl */ `
        attribute vec3 aP; attribute float aSeed; uniform float uTime, uDpr; varying float vA, vR;
        void main() {
          float a = aP.y + uTime * (.16 / (.3 + aP.x));
          vec4 mv = modelViewMatrix * vec4(cos(a) * aP.x, aP.z, sin(a) * aP.x, 1.); gl_Position = projectionMatrix * mv;
          gl_PointSize = (1.6 + 3.2 * exp(-aP.x * 3.2) + aSeed * 1.6) * uDpr * (13. / -mv.z);
          vA = (.42 + .55 * exp(-aP.x * 2.2)) * (.7 + .3 * sin(uTime * (.5 + aSeed) + aSeed * 40.)); vR = aP.x;
        }`, /* glsl */ `
        uniform vec3 uColor; varying float vA, vR;
        void main() { ${DISC} * vA; gl_FragColor = vec4(mix(vec3(1., .95, .86), uColor, smoothstep(.05, .85, vR)) * a, a); }`));
      const cv = document.createElement('canvas'); cv.width = cv.height = 128;
      const ctx = cv.getContext('2d'), grad = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
      grad.addColorStop(0, 'rgba(255,255,255,0.95)'); grad.addColorStop(0.18, 'rgba(255,255,255,0.4)'); grad.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = grad; ctx.fillRect(0, 0, 128, 128);
      this.glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(cv), color: this.coreColor, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, toneMapped: false, opacity: 0.55 }));
      this.glow.scale.setScalar(1.9); this.root.add(this.glow);
    }

    const tilts = [[0.34, 0.12], [-0.22, -0.26], [0.1, 0.36], [-0.4, 0.05]];
    this.rings = rings.map((ring, i) => {
      const R = 1.7 + i * 0.47, color = new THREE.Color(ring.accent), dir = 1;   // the whole galaxy turns one way
      const tilt = new THREE.Group(); tilt.rotation.set(tilts[i][0], 0, tilts[i][1]); this.root.add(tilt);
      const shared = { uAngle: { value: i * (TAU / 4) }, uR: { value: R }, uDir: { value: dir }, uColor: { value: color }, uFocus: { value: 0 }, uGain: { value: 0.6 }, uSize: { value: 1 } };

      // the orbit itself: a loose river of particles, brightest where the mark is
      const SN = 520, sp = new Float32Array(SN * 3), ss = new Float32Array(SN), spos = new Float32Array(SN * 3);
      for (let j = 0; j < SN; j++) { sp.set([Math.random() * TAU, (Math.random() - 0.5) * 0.12 + (Math.random() - 0.5) * 0.06, (Math.random() - 0.5) * 0.07], j * 3); ss[j] = Math.random(); }
      const sg = new THREE.BufferGeometry(); attr(sg, 'position', spos, 3); attr(sg, 'aP', sp, 3); attr(sg, 'aSeed', ss, 1);
      tilt.add(points(sg, shared, /* glsl */ `
        attribute vec3 aP; attribute float aSeed; uniform float uTime, uDpr, uR, uDir, uAngle, uGain; varying float vA;
        void main() {
          float a = aP.x + uTime * uDir * (.035 + aSeed * .075);
          vec4 mv = modelViewMatrix * vec4(cos(a) * (uR + aP.y), aP.z, sin(a) * (uR + aP.y), 1.); gl_Position = projectionMatrix * mv;
          float d = atan(sin(a - uAngle), cos(a - uAngle)), near = exp(-d * d / .7);
          gl_PointSize = (1.2 + aSeed * 2. + near * 1.4) * uDpr * (13. / -mv.z);
          vA = (.26 + .5 * near + .14 * sin(uTime * (.4 + aSeed) + aSeed * 50.)) * uGain;
        }`, /* glsl */ `uniform vec3 uColor; varying float vA; void main() { ${DISC} * vA; gl_FragColor = vec4(uColor * a, a); }`));

      // the mark: particles arrive along the orbit, hold the shape, then let go and flow on
      const GN = 1500, home = samplePoints(SKILL_GLYPHS[ring.key], GN), gs = new Float32Array(GN * 3), gpos = new Float32Array(GN * 3);
      for (let j = 0; j < GN * 3; j++) gs[j] = Math.random();
      const gg = new THREE.BufferGeometry(); attr(gg, 'position', gpos, 3); attr(gg, 'aHome', home, 2); attr(gg, 'aSeed', gs, 3);
      tilt.add(points(gg, shared, /* glsl */ `
        attribute vec2 aHome; attribute vec3 aSeed; uniform float uTime, uDpr, uR, uDir, uAngle, uSize, uFocus; varying float vA, vW;
        vec3 orbit(float a, vec2 j) { return vec3(cos(a) * (uR + j.x), j.y, sin(a) * (uR + j.x)); }
        float ez(float x) { return x * x * (3. - 2. * x); }
        void main() {
          float life = fract(uTime * (.055 + aSeed.x * .04) + aSeed.y);
          float kin = ez(smoothstep(0., .3, life)), kout = ez(smoothstep(.76, 1., life));
          vec2 j = (aSeed.zx - .5) * vec2(.2, .14);
          vec3 vin = (modelViewMatrix * vec4(orbit(uAngle - uDir * (.3 + aSeed.z * 1.5), j), 1.)).xyz;      // from behind, along the orbit
          vec3 vout = (modelViewMatrix * vec4(orbit(uAngle + uDir * (.25 + aSeed.x * 1.2), j), 1.)).xyz;    // onward, ahead of it
          vec3 c = (modelViewMatrix * vec4(orbit(uAngle, vec2(0.)), 1.)).xyz;
          vec2 h = aHome * uSize;                                                                           // the mark always faces the viewer
          h += .016 * uSize * vec2(sin(uTime * 1.1 + aHome.y * 9. + aSeed.x * 6.28), cos(uTime * .9 + aHome.x * 8. + aSeed.y * 6.28));
          vec3 p = mix(mix(vin, c + vec3(h, 0.), kin), vout, kout);
          p.y += (sin(kin * 3.14159) * (1. - kout) + sin(kout * 3.14159)) * (aSeed.x - .5) * .55;           // they arc in and out, not straight lines
          gl_Position = projectionMatrix * vec4(p, 1.);
          float settled = kin * (1. - kout), wave = .5 + .5 * sin(aHome.x * 7. - aHome.y * 4. - uTime * 1.8);
          gl_PointSize = (1.3 + 2.2 * settled + aSeed.z * 1.3) * (1. + uFocus * .3) * uDpr * (13. / -p.z);
          vA = smoothstep(0., .05, life) * (1. - smoothstep(.95, 1., life)) * (.3 + .7 * settled) * (.5 + .5 * uFocus) * (.72 + .28 * wave);
          vW = settled * wave;
        }`, /* glsl */ `uniform vec3 uColor; varying float vA, vW; void main() { ${DISC} * vA; gl_FragColor = vec4(mix(uColor, vec3(1.), vW * .5) * a, a); }`));
      return { R, tilt, u: shared, color, angle: i * (TAU / 4), weight: 0 };
    });

    // far dust in the orbital plane
    const DN = 800, dP = new Float32Array(DN * 3), dS = new Float32Array(DN);
    for (let i = 0; i < DN; i++) {
      const r = 1.2 + Math.random() ** 0.7 * 3, a = Math.random() * TAU;
      dP.set([Math.cos(a) * r, (Math.random() - 0.5) * 0.6 * (r / 3.4), Math.sin(a) * r], i * 3); dS[i] = Math.random();
    }
    const dg = new THREE.BufferGeometry(); attr(dg, 'position', dP, 3); attr(dg, 'aSeed', dS, 1);
    this.dust = points(dg, {}, /* glsl */ `
      attribute float aSeed; uniform float uTime, uDpr; varying float vA;
      void main() { vec4 mv = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * mv;
        gl_PointSize = (.8 + aSeed * 2.) * uDpr * (13. / -mv.z); vA = .1 + .3 * aSeed * (.5 + .5 * sin(uTime * (.3 + aSeed * .5) + aSeed * 40.)); }`,
      /* glsl */ `varying float vA; void main() { ${DISC} * vA; gl_FragColor = vec4(vec3(.95, .93, .87) * a, a); }`);
    this.root.add(this.dust);
  }

  setFocus(i, held = true) { this.focus = i; this.held = held && i >= 0; if (held && i >= 0) this.auto = i; this.onFocus?.(i); }

  update(dt, t, rect) {
    if (!this.held && (this.autoT -= dt) <= 0) { this.autoT = 6.5; this.auto = (this.auto + 1) % this.rings.length; this.setFocus(this.auto, false); }
    const ptr = this.stage.pointer, slow = 1 - Math.exp(-dt * 1.4), soft = 1 - Math.exp(-dt * 2.2);
    this.time.value = t; this.dpr.value = this.stage.dpr;
    this.dust.rotation.y = t * 0.015;
    this.coreTarget.set(this.focus >= 0 ? this.rings[this.focus].color : 0x6f93ff); this.coreColor.lerp(this.coreTarget, slow);
    this.glow.material.opacity = 0.5 + 0.08 * Math.sin(t * 0.8);

    const cx = rect.left + rect.width / 2, cy = rect.top + rect.height / 2;
    const lx = THREE.MathUtils.clamp((ptr.x - cx) / this.stage.width, -1, 1), ly = THREE.MathUtils.clamp((ptr.y - cy) / this.stage.height, -1, 1);
    this.lean.x += (lx - this.lean.x) * slow; this.lean.y += (ly - this.lean.y) * slow;
    const rootY = t * 0.02 + this.lean.x * 0.35;
    this.root.rotation.set(0.52 + this.lean.y * 0.2, rootY, 0);

    this.rings.forEach((r, i) => {
      const on = this.focus === i, dim = this.focus >= 0 && !on;
      r.weight += ((on ? 1 : 0) - r.weight) * soft;
      // the four marks keep a quarter-turn apart as they drift, so they never pile up;
      // the one in focus leaves formation and glides round to the near side, beside the core
      // (with one in focus the other three hold their quarter-turns behind it, like a carousel)
      const f = this.focus, home = t * 0.06 + i * (TAU / 4);
      const front = Math.PI / 2 - rootY + (f % 2 ? -0.75 : 0.75) + ((i - f + 4) % 4) * (TAU / 4);
      r.angle += wrap((f >= 0 ? front : home) - r.angle) * slow;
      r.u.uAngle.value = r.angle;
      r.u.uFocus.value += ((on ? 1 : dim ? 0.12 : 0.5) - r.u.uFocus.value) * soft;
      r.u.uGain.value += ((on ? 1.15 : dim ? 0.3 : 0.6) - r.u.uGain.value) * soft;
      r.u.uSize.value = 0.95 + r.weight * 0.7;
    });

    const aspect = rect.width / rect.height;
    this.camera.aspect = aspect; this.camera.position.set(0, 0, 13.4 / Math.min(1, aspect));
    this.camera.updateProjectionMatrix();
  }

  render(renderer, rect) {
    if (!this.stage.setRect(rect)) return;
    renderer.render(this.scene, this.camera);
  }
}
