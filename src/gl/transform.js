import * as THREE from 'three';

const LAYERS = [0x19c2ae, 0x3b6bff, 0xffb22e];
const G = 11;                      // tiles per side, per layer
const COUNT = G * G * LAYERS.length;
const ease = (x) => (x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2);

const TAU = Math.PI * 2;
const PEOPLE = [0xff5a3c, 0xffb22e, 0x22cdb8, 0x6f93ff, 0xf0559b];
const clamp01 = (x) => Math.min(1, Math.max(0, x));

// "Legacy chaos → one system", told in the four steps of the section as it is scrolled:
//   1 audit   – loose sheets of paper drift everywhere
//   2 design  – people appear and every sheet is drawn in to circle the person it belongs to
//   3 build   – the sheets leave their orbits and lock into three layers (data · logic · AI)
//   4 deploy  – the finished system pulses with work, the people standing on top of it
export class TransformView {
  constructor(el, env) {
    this.el = el; this.progress = 0; this.shown = 0; this.margin = 0;
    this.scene = new THREE.Scene(); this.scene.environment = env; this.scene.environmentIntensity = 0.7;
    const key = new THREE.DirectionalLight(0xfff1dc, 2.8); key.position.set(6, 12, 8); this.scene.add(key);
    const rim = new THREE.DirectionalLight(0x4dff9a, 1.4); rim.position.set(-8, 2, -6); this.scene.add(rim);
    this.camera = new THREE.PerspectiveCamera(30, 1, 0.1, 200);
    this.rig = new THREE.Group(); this.scene.add(this.rig);

    this.mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ roughness: 0.38, metalness: 0.25 }), COUNT);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.rig.add(this.mesh);

    // the people the system is designed around
    const headGeo = new THREE.SphereGeometry(0.36, 28, 20), bodyGeo = new THREE.CapsuleGeometry(0.4, 0.5, 6, 18);
    this.people = PEOPLE.map((hex, k) => {
      const color = new THREE.Color(hex), ang = (k / PEOPLE.length) * TAU + 0.3;
      const mat = new THREE.MeshStandardMaterial({ color: 0xf3ede2, roughness: 0.42, emissive: color, emissiveIntensity: 0.4 });
      const g = new THREE.Group(), body = new THREE.Mesh(bodyGeo, mat), head = new THREE.Mesh(headGeo, mat);
      body.scale.set(1, 1, 0.8); head.position.y = 1.02; g.add(body, head);
      const halo = new THREE.Mesh(new THREE.TorusGeometry(1.25, 0.012, 6, 64).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.5, toneMapped: false }));
      halo.position.y = -0.62; g.add(halo); g.scale.setScalar(0.001); this.rig.add(g);
      return {
        g, halo, color, home: new THREE.Vector3(Math.cos(ang) * 4.4, -0.3, Math.sin(ang) * 4.4),
        stand: new THREE.Vector3((k - (PEOPLE.length - 1) / 2) * 1.45, 2.1 + 0.52, k % 2 ? -1.3 : 1.3),
      };
    });

    this.items = [];
    const paper = [0xcfc8b8, 0xb9b2a3, 0xe2dccf, 0x9c968a, 0xd8cfa8];
    for (let l = 0; l < LAYERS.length; l++) for (let x = 0; x < G; x++) for (let z = 0; z < G; z++) {
      const r = 2.5 + Math.random() * 7.5, a = Math.random() * TAU, y = (Math.random() - 0.5) * 9;
      const dist = Math.hypot(x - (G - 1) / 2, z - (G - 1) / 2) / G, person = Math.floor(Math.random() * PEOPLE.length);
      this.items.push({
        from: new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r * 0.7),
        to: new THREE.Vector3((x - (G - 1) / 2) * 0.62, (l - 1) * 2.1, (z - (G - 1) / 2) * 0.62),
        q0: new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.random() * 6, Math.random() * 6, Math.random() * 6)),
        axis: new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize(),
        tumble: 0.3 + Math.random() * 0.9, delay: (l / LAYERS.length) * 0.35 + dist * 0.3 + Math.random() * 0.12,
        c0: new THREE.Color(paper[Math.floor(Math.random() * paper.length)]), c1: new THREE.Color(LAYERS[l]),
        cg: new THREE.Color(paper[2]).lerp(new THREE.Color(PEOPLE[person]), 0.62),
        layer: l, gx: x, gz: z, bob: Math.random() * 10,
        // its place in the gathering: which person, and an orbit round them
        person, pull: Math.random() * 0.07, oa: Math.random() * TAU, or: 0.95 + Math.random() * 1.15, oy: (Math.random() - 0.5) * 1.9,
        ospeed: (0.22 + Math.random() * 0.34) * (Math.random() < 0.5 ? -1 : 1),
      });
    }
    this.dummy = new THREE.Object3D(); this.color = new THREE.Color(); this.q = new THREE.Quaternion(); this.qi = new THREE.Quaternion();
    this.sheet = new THREE.Vector3(0.5, 0.7, 0.02); this.card = new THREE.Vector3(0.34, 0.46, 0.02); this.tile = new THREE.Vector3(0.52, 0.16, 0.52);
    this.gp = new THREE.Vector3(); this.lean = new THREE.Vector2();
  }

  update(dt, t, rect) {
    this.shown += (this.progress - this.shown) * Math.min(1, dt * 6);
    const p = this.shown, ptr = this.stage.pointer, d = this.dummy, gp = this.gp;

    // people step forward for stage 2, then walk up onto the finished system
    this.people.forEach((P, k) => {
      const s = ease(clamp01((p - 0.19 - k * 0.012) / 0.09)), up = ease(clamp01((p - 0.6 - k * 0.02) / 0.28));
      P.g.position.lerpVectors(P.home, P.stand, up);
      P.g.position.y += Math.sin(t * 1.4 + k * 1.3) * 0.07 * (1 - up) + Math.sin(up * Math.PI) * 1.6;
      P.g.scale.setScalar(Math.max(0.001, s * (1 - 0.5 * up)));
      P.halo.material.opacity = 0.5 * s * (1 - up); P.halo.rotation.y = t * 0.4;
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
      // a pulse of work rippling across the finished system
      const wave = Math.max(0, Math.sin((it.gx + it.gz) * 0.55 - t * 2.4 + it.layer * 1.3)) ** 8;
      if (k > 0.98) { d.position.y += wave * 0.12; }
      d.updateMatrix(); this.mesh.setMatrixAt(i, d.matrix);
      this.color.copy(it.c0).lerp(it.cg, g).lerp(it.c1, k).multiplyScalar(1 + wave * k * 1.6);
      this.mesh.setColorAt(i, this.color);
    }
    this.mesh.instanceMatrix.needsUpdate = true; this.mesh.instanceColor.needsUpdate = true;

    this.lean.x += (ptr.nx - this.lean.x) * Math.min(1, dt * 3); this.lean.y += (ptr.ny - this.lean.y) * Math.min(1, dt * 3);
    this.rig.rotation.set(0.42 + this.lean.y * 0.12, t * 0.12 + p * 1.2 + this.lean.x * 0.3, 0);
    const aspect = rect.width / rect.height;
    this.camera.aspect = aspect;
    this.camera.position.set(0, 0.6, (aspect < 1 ? 26 / aspect : 30) - p * 7);
    this.camera.lookAt(0, 0, 0); this.camera.updateProjectionMatrix();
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
