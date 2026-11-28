import * as THREE from 'three';
import { makeGlyphAtlas } from './codeGrid.js';

const LAYERS = [0x19c2ae, 0x3b6bff, 0xffb22e];
const G = 11;                      // tiles per side, per layer
const COUNT = G * G * LAYERS.length;
const ease = (x) => (x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2);

const TAU = Math.PI * 2;
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const wrapPi = (a) => ((((a + Math.PI) % TAU) + TAU) % TAU) - Math.PI;
const GAP = 2.1;                   // vertical distance between layers
const EDGE = 3.0;                  // people stand on the front edge of their layer

// The people are drawn in the site's two voices, split on a vertical seam through each of them:
// painted on the left (pigment, ink shadows and outline, bare-paper highlights), typed on the right.
const PERSON_FRAG = /* glsl */ `
  varying vec3 vN, vV; uniform vec3 uColor; uniform float uCenterX, uTime, uDpr, uSeed; uniform sampler2D uAtlas;
  const vec3 INK = vec3(.066, .07, .086), PAPER = vec3(.953, .929, .882), NIGHT = vec3(.03, .037, .05);
  float hash21(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
  float vnoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
    return mix(mix(hash21(i), hash21(i + vec2(1, 0)), f.x), mix(hash21(i + vec2(0, 1)), hash21(i + vec2(1, 1)), f.x), f.y); }
  vec3 swatch(float i) {
    if (i < .5) return vec3(1., .302, .18); if (i < 1.5) return vec3(1., .70, .18); if (i < 2.5) return vec3(.098, .76, .68);
    if (i < 3.5) return vec3(1., .78, .74); if (i < 4.5) return vec3(.18, .36, 1.); return vec3(.91, .25, .55);
  }
  void main() {
    vec3 N = normalize(vN);
    float diff = dot(N, normalize(vec3(.4, .75, .55))) * .5 + .5, fres = 1. - abs(dot(N, normalize(vV)));
    vec2 fc = gl_FragCoord.xy / uDpr; vec3 c;
    if (gl_FragCoord.x < uCenterX) {
      float fib = vnoise(vec2(fc.x * .1 + N.y * 3., fc.y * 1.2 + N.x * 2.));
      float flow = vnoise(fc * .035 + vec2(uTime * .12, uSeed)) + .5 * vnoise(fc * .08 - uTime * .08);
      vec3 pig = mix(uColor, swatch(floor(mod(flow * 4. + uSeed, 6.))), smoothstep(.55, .75, fract(flow * 2.)) * .55) * (.86 + .28 * fib);
      float band = diff + (fib - .5) * .2;
      c = mix(pig, PAPER, smoothstep(.8, .88, band) * .8);
      c = mix(c, INK, (1. - smoothstep(.22, .32, band)) * .92);
      c = mix(c, INK, smoothstep(.62, .8, fres + (fib - .5) * .2));
    } else {
      vec2 cs = vec2(4.6, 7.8), cell = floor(fc / cs), f = fract(fc / cs);
      float clock = uTime * .6 + hash21(cell) * 9., idx = 1. + floor(hash21(cell * 1.7 + floor(clock)) * 93.);
      vec2 auv = (vec2(mod(idx, 16.), floor(idx / 16.)) + clamp(f, .04, .96)) / vec2(16., 6.);
      float gl = texture2D(uAtlas, vec2(auv.x, 1. - auv.y)).r, k = hash21(cell + 31.);
      vec3 syn = k < .3 ? vec3(.3, 1., .6) : k < .55 ? vec3(.35, .84, 1.) : k < .75 ? vec3(1., .81, .4) : vec3(.8, .86, .92);
      float tone = clamp(diff * 1.15 - .1 + fres * .35, 0., 1.), fresh = 1. - smoothstep(0., .2, fract(clock));
      gl = mix(gl, smoothstep(.5 - .4 * tone, .66 - .3 * tone, gl), .85);
      vec3 tint = mix(syn, uColor * 1.35 + .1, .6);
      c = NIGHT + tint * gl * (.25 + 1.5 * tone + fresh * .7) + tint * tone * tone * .16 + vec3(.2, 1., .7) * smoothstep(.7, .95, fres) * .35;
      c *= .93 + .07 * sin(fc.y * 2.2);
    }
    c = mix(c, vec3(.3, 1., .72), smoothstep(1.3 * uDpr, 0., abs(gl_FragCoord.x - uCenterX)) * .75);   // the seam
    gl_FragColor = vec4(c, 1.);
  }`;

// "Legacy chaos → one system", told in the four steps of the section as it is scrolled:
//   1 audit   – loose sheets of paper drift everywhere
//   2 design  – three people appear and every sheet is drawn in to circle the person it belongs to
//   3 build   – each person's sheets lock into a layer (data · logic · AI) and the person steps onto it
//   4 deploy  – one person per layer directs the flow across it, and they pass work to each other
//               up and down the stack: apps connected, data handled cleanly
export class TransformView {
  constructor(el, env) {
    this.el = el; this.progress = 0; this.shown = 0; this.margin = 0; this.yaw = 0;
    this.scene = new THREE.Scene(); this.scene.environment = env; this.scene.environmentIntensity = 0.7;
    const key = new THREE.DirectionalLight(0xfff1dc, 2.8); key.position.set(6, 12, 8); this.scene.add(key);
    const rim = new THREE.DirectionalLight(0x4dff9a, 1.4); rim.position.set(-8, 2, -6); this.scene.add(rim);
    this.camera = new THREE.PerspectiveCamera(30, 1, 0.1, 200);
    this.rig = new THREE.Group(); this.scene.add(this.rig);

    this.mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ roughness: 0.38, metalness: 0.25 }), COUNT);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.rig.add(this.mesh);

    // ── one person per layer
    const atlas = makeGlyphAtlas(); this.time = { value: 0 }; this.dpr = { value: 1 };
    const headGeo = new THREE.SphereGeometry(0.36, 28, 20), bodyGeo = new THREE.CapsuleGeometry(0.4, 0.5, 6, 18), armGeo = new THREE.CapsuleGeometry(0.105, 0.5, 4, 10).translate(0, -0.3, 0);
    this.people = LAYERS.map((hex, l) => {
      const color = new THREE.Color(hex), ang = (l / LAYERS.length) * TAU + 0.5;
      const uniforms = { uColor: { value: color.clone().convertLinearToSRGB() }, uCenterX: { value: 0 }, uTime: this.time, uDpr: this.dpr, uSeed: { value: l * 2.3 + 0.7 }, uAtlas: { value: atlas } };
      const mat = new THREE.ShaderMaterial({
        uniforms, toneMapped: false, fragmentShader: PERSON_FRAG,
        vertexShader: /* glsl */ `varying vec3 vN, vV; void main() { vec4 mv = modelViewMatrix * vec4(position, 1.); vN = normalMatrix * normal; vV = -mv.xyz; gl_Position = projectionMatrix * mv; }`,
      });
      const g = new THREE.Group(), body = new THREE.Mesh(bodyGeo, mat), head = new THREE.Mesh(headGeo, mat);
      body.scale.set(1, 1, 0.8); head.position.y = 1.02; g.add(body, head);
      const arms = [-1, 1].map((sx) => { const arm = new THREE.Mesh(armGeo, mat); arm.position.set(sx * 0.47, 0.42, 0); g.add(arm); return arm; });
      const halo = new THREE.Mesh(new THREE.TorusGeometry(1.25, 0.012, 6, 64).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.5, toneMapped: false }));
      halo.position.y = -0.62; g.add(halo); g.scale.setScalar(0.001); this.rig.add(g);
      const SCALE = 0.72;                                                   // final size: fits between two layers
      return {
        g, halo, arms, color, uniforms,
        home: new THREE.Vector3(Math.cos(ang) * 4.1, -0.2, Math.sin(ang) * 4.1),
        // a staircase along the front edge: bottom-left, middle, top-right
        stand: new THREE.Vector3((l - 1) * 2.3, (l - 1) * GAP + 0.08 + 0.65 * SCALE, EDGE), scale: SCALE,
      };
    });

    // ── the conversation between layers: a line from each person to the one above, with packets going both ways
    this.links = [0, 1].map((l) => {
      const A = this.people[l].stand.clone().add(new THREE.Vector3(0.25, 0.75, 0.05)), B = this.people[l + 1].stand.clone().add(new THREE.Vector3(-0.3, -0.05, 0.05));
      const curve = new THREE.CubicBezierCurve3(A, A.clone().add(new THREE.Vector3(0.2, 1.0, 0.5)), B.clone().add(new THREE.Vector3(-0.9, -0.2, 0.5)), B);
      const line = new THREE.Mesh(new THREE.TubeGeometry(curve, 48, 0.035, 8), new THREE.MeshBasicMaterial({ color: 0x4dff9a, transparent: true, opacity: 0, toneMapped: false }));
      this.rig.add(line);
      const packets = Array.from({ length: 6 }, (_, j) => {
        const up = j % 2 === 0, col = this.people[up ? l : l + 1].color;
        const m = new THREE.Mesh(new THREE.SphereGeometry(0.13, 14, 10), new THREE.MeshBasicMaterial({ color: col.clone().lerp(new THREE.Color(0xffffff), 0.35), toneMapped: false }));
        m.scale.setScalar(0.001); this.rig.add(m); return { m, up, phase: j / 6 };
      });
      return { curve, line, packets };
    });

    // ── orderly traffic on each layer: packets running in straight lanes, sent out from the person
    this.lanes = [];
    LAYERS.forEach((hex, l) => {
      for (let j = 0; j < 5; j++) {
        const m = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.12, 0.2), new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).lerp(new THREE.Color(0xffffff), 0.55), toneMapped: false }));
        m.scale.setScalar(0.001); this.rig.add(m);
        this.lanes.push({ m, l, z: (j - 2) * 1.24, speed: 0.9 + ((j * 7 + l * 3) % 5) * 0.22, phase: (j * 0.37 + l * 0.21) % 1, dir: j % 2 ? -1 : 1 });
      }
    });

    this.items = [];
    const paper = [0xcfc8b8, 0xb9b2a3, 0xe2dccf, 0x9c968a, 0xd8cfa8];
    for (let l = 0; l < LAYERS.length; l++) for (let x = 0; x < G; x++) for (let z = 0; z < G; z++) {
      const r = 2.5 + Math.random() * 7.5, a = Math.random() * TAU, y = (Math.random() - 0.5) * 9;
      const dist = Math.hypot(x - (G - 1) / 2, z - (G - 1) / 2) / G;
      this.items.push({
        from: new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r * 0.7),
        to: new THREE.Vector3((x - (G - 1) / 2) * 0.62, (l - 1) * GAP, (z - (G - 1) / 2) * 0.62),
        q0: new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.random() * 6, Math.random() * 6, Math.random() * 6)),
        axis: new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize(),
        tumble: 0.3 + Math.random() * 0.9, delay: (l / LAYERS.length) * 0.35 + dist * 0.3 + Math.random() * 0.12,
        c0: new THREE.Color(paper[Math.floor(Math.random() * paper.length)]), c1: new THREE.Color(LAYERS[l]),
        cg: new THREE.Color(paper[2]).lerp(new THREE.Color(LAYERS[l]), 0.6),
        layer: l, gx: x, gz: z, bob: Math.random() * 10,
        // a sheet gathers round the person whose layer it will become
        person: l, pull: Math.random() * 0.07, oa: Math.random() * TAU, or: 1.0 + Math.random() * 1.6, oy: (Math.random() - 0.5) * 2.6,
        ospeed: (0.2 + Math.random() * 0.32) * (Math.random() < 0.5 ? -1 : 1),
      });
    }
    this.dummy = new THREE.Object3D(); this.color = new THREE.Color(); this.q = new THREE.Quaternion(); this.qi = new THREE.Quaternion();
    this.sheet = new THREE.Vector3(0.5, 0.7, 0.02); this.card = new THREE.Vector3(0.34, 0.46, 0.02); this.tile = new THREE.Vector3(0.52, 0.16, 0.52);
    this.gp = new THREE.Vector3(); this.v = new THREE.Vector3(); this.lean = new THREE.Vector2();
  }

  update(dt, t, rect) {
    const before = this.shown;
    this.shown += (this.progress - this.shown) * Math.min(1, dt * 6);
    const p = this.shown, ptr = this.stage.pointer, d = this.dummy, gp = this.gp, dpr = this.stage.dpr;
    this.time.value = t; this.dpr.value = dpr;
    const settle = ease(clamp01((p - 0.62) / 0.3));                          // the stack turns to face the viewer and holds still
    const live = ease(clamp01((p - 0.88) / 0.1));                            // the finished system comes alive

    // camera + rig first, so the people can be projected to find their seams
    this.lean.x += (ptr.nx - this.lean.x) * Math.min(1, dt * 3); this.lean.y += (ptr.ny - this.lean.y) * Math.min(1, dt * 3);
    this.yaw += (dt * 0.12 + (p - before) * 1.2) * (1 - settle) + wrapPi(-this.yaw) * settle * Math.min(1, dt * 2.5);
    this.rig.rotation.set(0.42 + this.lean.y * 0.12, this.yaw + this.lean.x * 0.3 + Math.sin(t * 0.25) * 0.1 * settle, 0);
    const aspect = rect.width / rect.height;
    this.camera.aspect = aspect;
    this.camera.position.set(0, 0.6, (aspect < 1 ? 26 / aspect : 30) - p * 7);
    this.camera.lookAt(0, 0, 0); this.camera.updateProjectionMatrix(); this.camera.updateMatrixWorld(); this.rig.updateMatrixWorld();

    this.people.forEach((P, l) => {
      const s = ease(clamp01((p - 0.19 - l * 0.015) / 0.09)), up = ease(clamp01((p - 0.6 - l * 0.03) / 0.26));
      P.g.position.lerpVectors(P.home, P.stand, up);
      P.g.position.y += Math.sin(t * 1.4 + l * 1.3) * 0.07 * (1 - up) + Math.sin(up * Math.PI) * 1.2;
      P.g.scale.setScalar(Math.max(0.001, s * (1 - (1 - P.scale) * up)));
      P.g.rotation.y = -this.rig.rotation.y * (1 - up);                      // they keep facing us while they gather their sheets
      P.halo.material.opacity = 0.5 * s * (1 - up); P.halo.rotation.y = t * 0.4;
      // arms: at rest by the side; once live, one hand sweeps over the layer and the other reaches for the next person
      const beat = Math.sin(t * 2.2 + l * 2.1);
      P.arms[0].rotation.set(-live * (1.15 + 0.3 * beat), 0, -0.22 - live * 0.25);
      P.arms[1].rotation.set(0, 0, 0.22 + live * (l < 2 ? 2.3 + 0.18 * Math.sin(t * 3 + l) : 0.5));
      if (l === 2) P.arms[0].rotation.x = -live * (1.3 + 0.3 * beat);
      // where this person's seam falls on screen
      this.v.copy(P.g.position).applyMatrix4(this.rig.matrixWorld).project(this.camera);
      P.uniforms.uCenterX.value = (rect.left + (this.v.x * 0.5 + 0.5) * rect.width) * dpr;
    });

    for (let i = 0; i < COUNT; i++) {
      const it = this.items[i], P = this.people[it.person];
      const g = ease(clamp01((p - 0.2 - it.pull) / 0.2));                    // drawn in round its person
      const k = ease(clamp01((p - 0.5 - it.delay * 0.24) / 0.27));           // locked into the system
      const ang = it.oa + t * it.ospeed;
      gp.set(P.home.x + Math.cos(ang) * it.or, P.home.y + 0.45 + it.oy * 0.55 + Math.sin(t * 0.8 + it.bob) * 0.08, P.home.z + Math.sin(ang) * it.or);
      d.position.lerpVectors(it.from, gp, g);
      d.position.y += (1 - g) * Math.sin(t * 0.5 + it.bob) * 0.5 + Math.sin(g * Math.PI) * 0.5 * (1 - k);
      d.position.lerp(it.to, k);
      d.position.y += Math.sin(k * Math.PI) * 1.3;
      this.q.setFromAxisAngle(it.axis, t * it.tumble * (1 - g * 0.7)).multiply(it.q0);
      d.quaternion.copy(this.q).slerp(this.qi, Math.max(g * 0.55, k));
      d.scale.lerpVectors(this.sheet, this.card, g).lerp(this.tile, k);
      // work spreads across the layer in rings from the person directing it
      const reach = Math.hypot(it.to.x - P.stand.x, it.to.z - P.stand.z);
      const wave = Math.max(0, Math.sin(reach * 2.1 - t * 3.0 + it.layer * 1.3)) ** 8 * (0.35 + 0.65 * live);
      if (k > 0.98) { d.position.y += wave * 0.12; }
      d.updateMatrix(); this.mesh.setMatrixAt(i, d.matrix);
      this.color.copy(it.c0).lerp(it.cg, g).lerp(it.c1, k).multiplyScalar(1 + wave * k * 1.6);
      this.mesh.setColorAt(i, this.color);
    }
    this.mesh.instanceMatrix.needsUpdate = true; this.mesh.instanceColor.needsUpdate = true;

    for (const L of this.links) {
      L.line.material.opacity = live * (0.75 + 0.2 * Math.sin(t * 4));
      for (const pk of L.packets) {
        const u = (t * 0.42 + pk.phase) % 1;
        L.curve.getPoint(pk.up ? u : 1 - u, pk.m.position);
        pk.m.scale.setScalar(Math.max(0.001, live * Math.sin(u * Math.PI) ** 0.5));
      }
    }
    for (const ln of this.lanes) {
      const u = (t * ln.speed * 0.16 + ln.phase) % 1, x = (ln.dir > 0 ? u : 1 - u) * 6.4 - 3.2;
      ln.m.position.set(x, (ln.l - 1) * GAP + 0.15, ln.z);
      ln.m.scale.setScalar(Math.max(0.001, live * Math.sin(u * Math.PI) ** 0.4));
    }
  }

  render(renderer, rect) {
    if (!this.stage.setRect(rect)) return;
    renderer.clearDepth();
    renderer.render(this.scene, this.camera);
  }
}

// A drifting depth-field of pigment + code dust behind every dark section.
export class BackdropView {
  constructor(el) {
    this.el = el; this.margin = 0;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(50, 1, 0.1, 100);
    const N = 520, pos = new Float32Array(N * 3), col = new Float32Array(N * 3), seed = new Float32Array(N);
    const pal = [0xff4d2e, 0xffb22e, 0x19c2ae, 0x3b6bff, 0xe83f8c, 0x4dff9a, 0xf3ede2], c = new THREE.Color();
    for (let i = 0; i < N; i++) {
      pos.set([(Math.random() - 0.5) * 34, (Math.random() - 0.5) * 60, -Math.random() * 26], i * 3);
      c.setHex(pal[Math.floor(Math.random() * pal.length)], THREE.NoColorSpace); col.set([c.r, c.g, c.b], i * 3); seed[i] = Math.random();
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aColor', new THREE.BufferAttribute(col, 3));
    geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
    this.uniforms = { uTime: { value: 0 }, uScroll: { value: 0 }, uDpr: { value: 1 } };
    this.points = new THREE.Points(geo, new THREE.ShaderMaterial({
      uniforms: this.uniforms, transparent: true, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */ `
        attribute vec3 aColor; attribute float aSeed; uniform float uTime, uScroll, uDpr; varying vec3 vColor; varying float vA;
        void main() {
          vec3 p = position;
          p.y = mod(p.y + uScroll * (.35 + aSeed * .5) + uTime * (.08 + aSeed * .12) + 30., 60.) - 30.;
          p.x += sin(uTime * .2 + aSeed * 40.) * .6;
          vec4 mv = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mv;
          gl_PointSize = (2.5 + aSeed * 6.) * uDpr * (16. / -mv.z);
          vColor = aColor; vA = .3 + .6 * aSeed * (.5 + .5 * sin(uTime * (.6 + aSeed) + aSeed * 30.));
        }`,
      fragmentShader: /* glsl */ `
        varying vec3 vColor; varying float vA;
        void main() { float r = length(gl_PointCoord - .5); float a = smoothstep(.5, .1, r) * vA; if (a < .004) discard; gl_FragColor = vec4(vColor * a, a); }`,
    }));
    this.points.frustumCulled = false; this.scene.add(this.points);
    this.lean = new THREE.Vector2();
  }

  update(dt, t, rect) {
    const ptr = this.stage.pointer;
    this.uniforms.uTime.value = t; this.uniforms.uDpr.value = this.stage.dpr;
    this.uniforms.uScroll.value = this.stage.scroll.y * 0.006;
    this.lean.x += (ptr.nx - this.lean.x) * Math.min(1, dt * 2); this.lean.y += (ptr.ny - this.lean.y) * Math.min(1, dt * 2);
    this.camera.aspect = rect.width / rect.height; this.camera.position.set(this.lean.x * 1.2, -this.lean.y * 0.8, 9);
    this.camera.lookAt(0, 0, -8); this.camera.updateProjectionMatrix();
  }

  render(renderer, rect) {
    if (!this.stage.setRect(rect)) return;
    renderer.render(this.scene, this.camera);
  }
}
