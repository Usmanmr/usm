// Procedurally authors every animated GLB icon used on the site.
// Run: npm run models   →   public/models/*.glb
import * as THREE from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// GLTFExporter expects a browser FileReader for binary output.
globalThis.FileReader = class {
  readAsArrayBuffer(blob) {
    blob.arrayBuffer().then((b) => { this.result = b; this.onloadend?.(); });
  }
  readAsDataURL(blob) {
    blob.arrayBuffer().then((b) => {
      this.result = `data:${blob.type};base64,${Buffer.from(b).toString('base64')}`;
      this.onloadend?.();
    });
  }
};

const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'public', 'models');
fs.mkdirSync(OUT, { recursive: true });

const C = {
  cream: 0xf3ede2, ink: 0x14161b, steel: 0x8b93a3, vermilion: 0xff4d2e, saffron: 0xffb22e,
  teal: 0x19c2ae, cobalt: 0x3b6bff, magenta: 0xe83f8c, mint: 0x4dff9a, violet: 0x9b7bff,
};
const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.32, metalness: 0.15, ...o });
const glow = (color, k = 1.6) => mat(color, { emissive: color, emissiveIntensity: k, roughness: 0.4 });
const metal = (color) => mat(color, { metalness: 0.85, roughness: 0.22 });
const TAU = Math.PI * 2;

class Model {
  constructor(name, duration = 8) {
    this.name = name; this.duration = duration; this.tracks = [];
    this.root = new THREE.Group(); this.root.name = `${name}_root`;
    this.n = 0;
  }
  group(name, parent = this.root, pos, rot) {
    const g = new THREE.Group(); g.name = `${name}`;
    if (pos) g.position.set(...pos); if (rot) g.rotation.set(...rot);
    parent.add(g); return g;
  }
  mesh(geo, material, parent = this.root, pos, rot, scl) {
    const m = new THREE.Mesh(geo, material); m.name = `m${this.n++}`;
    if (pos) m.position.set(...pos); if (rot) m.rotation.set(...rot);
    if (scl !== undefined) Array.isArray(scl) ? m.scale.set(...scl) : m.scale.setScalar(scl);
    parent.add(m); return m;
  }
  sample(fn, steps) {
    const times = [], values = [];
    for (let i = 0; i <= steps; i++) {
      const t = (i / steps) * this.duration; times.push(t); values.push(...fn(t, i / steps));
    }
    return [times, values];
  }
  rot(obj, fn, steps = 48) { // fn → [x, y, z] euler
    const e = new THREE.Euler(), q = new THREE.Quaternion();
    const [t, v] = this.sample((time, u) => { e.set(...fn(time, u)); q.setFromEuler(e); return [q.x, q.y, q.z, q.w]; }, steps);
    this.tracks.push(new THREE.QuaternionKeyframeTrack(`${obj.name}.quaternion`, t, v));
  }
  pos(obj, fn, steps = 48) { const [t, v] = this.sample(fn, steps); this.tracks.push(new THREE.VectorKeyframeTrack(`${obj.name}.position`, t, v)); }
  scl(obj, fn, steps = 48) {
    const [t, v] = this.sample((time, u) => { const s = fn(time, u); return Array.isArray(s) ? s : [s, s, s]; }, steps);
    this.tracks.push(new THREE.VectorKeyframeTrack(`${obj.name}.scale`, t, v));
  }
  spin(obj, axis = 1, turns = 1, steps = 48) {
    this.rot(obj, (_, u) => { const a = [0, 0, 0]; a[axis] = u * TAU * turns; return a; }, Math.max(steps, Math.abs(turns) * 8));
  }
  async save() {
    const clip = new THREE.AnimationClip('idle', this.duration, this.tracks);
    const buf = await new GLTFExporter().parseAsync(this.root, { binary: true, animations: [clip] });
    const file = path.join(OUT, `${this.name}.glb`);
    fs.writeFileSync(file, Buffer.from(buf));
    console.log(`${this.name}.glb`.padEnd(16), `${(buf.byteLength / 1024).toFixed(1)} kB`, `${this.tracks.length} tracks`);
  }
}

const extrude = (shape, depth = 0.2, bevel = 0.03) => {
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3, curveSegments: 24 });
  g.center(); return g;
};
const poly = (pts) => { const s = new THREE.Shape(); pts.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); s.closePath(); return s; };
const tube = (pts, r = 0.04, closed = false, tension = 0.5) =>
  new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), closed, 'catmullrom', tension), pts.length * 12, r, 10, closed);
const s = Math.sin, c = Math.cos;

// ───────────────────────── bird (hero) ─────────────────────────
async function bird() {
  const m = new Model('bird', 0.8);
  const ink = mat(C.ink, { roughness: 0.9, metalness: 0, side: THREE.DoubleSide, flatShading: true });
  const body = new THREE.ConeGeometry(0.11, 0.9, 4); body.rotateX(Math.PI / 2);
  m.mesh(body, ink, m.root, [0, 0, 0.05], null, [1, 0.6, 1]);
  const tail = new THREE.BufferGeometry();
  tail.setAttribute('position', new THREE.Float32BufferAttribute([0, 0.02, -0.3, -0.16, 0.03, -0.62, 0.16, 0.03, -0.62], 3));
  tail.computeVertexNormals(); m.mesh(tail, ink);
  const wingGeo = (dir) => {
    const g = new THREE.BufferGeometry();
    // inner + outer panel so the tip can fold
    g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.28, 0, 0, -0.2, dir * 0.55, 0, -0.02], 3));
    g.computeVertexNormals(); return g;
  };
  const tipGeo = (dir) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.22, 0, 0, -0.1, dir * 0.6, 0, -0.26], 3));
    g.computeVertexNormals(); return g;
  };
  for (const dir of [-1, 1]) {
    const wing = m.group(dir < 0 ? 'wingL' : 'wingR', m.root, [dir * 0.03, 0.03, 0]);
    m.mesh(wingGeo(dir), ink, wing);
    const tip = m.group(dir < 0 ? 'tipL' : 'tipR', wing, [dir * 0.55, 0, -0.02]);
    const tg = tipGeo(dir); tg.translate(0, 0, 0.02); m.mesh(tg, ink, tip);
    m.rot(wing, (_, u) => [0, 0, dir * (0.15 + 0.75 * s(u * TAU))], 16);
    m.rot(tip, (_, u) => [0, 0, dir * 0.55 * s(u * TAU - 0.9)], 16);
  }
  m.pos(m.root.children[0], (_, u) => [0, 0.03 * s(u * TAU + Math.PI), 0.05], 16);
  await m.save();
}

// ───────────────────────── AI core (about) ─────────────────────────
async function core() {
  const m = new Model('core');
  const heart = m.mesh(new THREE.IcosahedronGeometry(0.42, 0), mat(C.cobalt, { flatShading: true, metalness: 0.6, roughness: 0.2, emissive: C.cobalt, emissiveIntensity: 0.35 }));
  m.rot(heart, (_, u) => [u * TAU, u * TAU * 2, 0]);
  m.scl(heart, (_, u) => 1 + 0.08 * s(u * TAU * 4));
  const shell = m.mesh(new THREE.IcosahedronGeometry(0.6, 1), mat(C.cream, { wireframe: true, roughness: 1 }));
  m.rot(shell, (_, u) => [0, -u * TAU, u * TAU]);
  const cols = [C.vermilion, C.saffron, C.teal];
  [[1.1, 0.3, 0], [-0.9, 0.5, 0.6], [0.2, -0.6, 1.3]].forEach((tilt, i) => {
    const t = m.group(`tilt${i}`, m.root, null, tilt);
    const ring = m.group(`ring${i}`, t);
    m.mesh(new THREE.TorusGeometry(0.8 + i * 0.1, 0.012, 8, 96), metal(C.cream), ring);
    m.mesh(new THREE.SphereGeometry(0.07, 20, 16), glow(cols[i]), ring, [0.8 + i * 0.1, 0, 0]);
    m.rot(ring, (_, u) => [0, 0, u * TAU * (i % 2 ? -2 : 1) * (i + 1 > 2 ? 1 : 1)]);
  });
  await m.save();
}

// ───────────────────────── gears (automation) ─────────────────────────
function gearShape(teeth, r, depthR = 0.12, hole = 0.3) {
  const sh = new THREE.Shape(); const n = teeth * 4;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU; const rr = (i % 4 < 2) ? r : r - depthR;
    const x = c(a) * rr, y = s(a) * rr; i ? sh.lineTo(x, y) : sh.moveTo(x, y);
  }
  sh.closePath();
  const h = new THREE.Path(); h.absarc(0, 0, r * hole, 0, TAU, true); sh.holes.push(h);
  return sh;
}
async function gears() {
  const m = new Model('gears');
  const g1 = m.mesh(extrude(gearShape(12, 0.62, 0.11), 0.16, 0.02), metal(C.saffron), m.root, [-0.3, -0.12, 0]);
  const g2 = m.mesh(extrude(gearShape(8, 0.42, 0.11), 0.16, 0.02), metal(C.teal), m.root, [0.6, 0.3, 0]);
  const g3 = m.mesh(extrude(gearShape(6, 0.3, 0.1, 0.35), 0.16, 0.02), metal(C.vermilion), m.root, [0.42, -0.62, 0]);
  m.spin(g1, 2, 1); m.spin(g2, 2, -1.5); m.spin(g3, 2, -2);
  const bolt = m.mesh(extrude(poly([[0.1, 0.5], [-0.22, -0.05], [-0.02, -0.05], [-0.12, -0.5], [0.24, 0.1], [0.03, 0.1]]), 0.08, 0.015), glow(C.mint, 1.2), m.root, [-0.3, -0.12, 0.2], null, 0.55);
  m.scl(bolt, (_, u) => 0.55 * (1 + 0.18 * Math.max(0, s(u * TAU * 4))));
  await m.save();
}

// ───────────────────────── compass (CTO strategy) ─────────────────────────
async function compass() {
  const m = new Model('compass');
  const tilt = m.group('tilt', m.root, null, [1.0, 0, 0.2]);
  m.mesh(new THREE.CylinderGeometry(0.9, 0.9, 0.1, 64), mat(C.ink, { metalness: 0.5, roughness: 0.35 }), tilt);
  m.mesh(new THREE.TorusGeometry(0.9, 0.07, 16, 96), metal(C.saffron), tilt, [0, 0.05, 0], [Math.PI / 2, 0, 0]);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU; const big = i % 3 === 0;
    m.mesh(new THREE.BoxGeometry(0.025, 0.02, big ? 0.16 : 0.08), mat(C.cream), tilt, [s(a) * 0.72, 0.06, c(a) * 0.72], [0, a, 0]);
  }
  const needle = m.group('needle', tilt, [0, 0.14, 0]);
  const half = (col, dir) => { const g = new THREE.ConeGeometry(0.11, 0.6, 4); g.rotateX(dir * Math.PI / 2); g.translate(0, 0, dir * 0.3); g.scale(1, 0.35, 1); return m.mesh(g, glow(col, 0.5), needle); };
  half(C.vermilion, 1); half(C.cream, -1);
  m.mesh(new THREE.SphereGeometry(0.07, 20, 16), metal(C.saffron), needle);
  m.rot(needle, (_, u) => [0, 0.6 * s(u * TAU) + 0.35 * s(u * TAU * 3) + 0.12 * s(u * TAU * 7), 0], 96);
  await m.save();
}

// ───────────────────────── rocket (delivery) ─────────────────────────
async function rocket() {
  const m = new Model('rocket', 4);
  const ship = m.group('ship', m.root, null, [0, 0, -0.55]);
  const prof = [[0, 0.95], [0.12, 0.8], [0.24, 0.5], [0.28, 0.1], [0.26, -0.35], [0.18, -0.55], [0, -0.55]].map(([x, y]) => new THREE.Vector2(x, y));
  m.mesh(new THREE.LatheGeometry(prof.reverse(), 40), mat(C.cream, { roughness: 0.25 }), ship);
  m.mesh(new THREE.TorusGeometry(0.285, 0.03, 12, 48), mat(C.vermilion), ship, [0, 0.12, 0], [Math.PI / 2, 0, 0]);
  m.mesh(new THREE.SphereGeometry(0.1, 24, 16), mat(C.cobalt, { metalness: 0.9, roughness: 0.1 }), ship, [0, 0.38, 0.2]);
  m.mesh(new THREE.TorusGeometry(0.1, 0.022, 10, 32), metal(C.steel), ship, [0, 0.38, 0.215]);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU + 0.5;
    const fin = extrude(poly([[0, 0.3], [0.3, -0.25], [0.3, -0.42], [0, -0.2]]), 0.04, 0.01);
    const holder = m.group(`fin${i}`, ship, [0, -0.3, 0], [0, a, 0]);
    m.mesh(fin, mat(C.vermilion), holder, [0.36, 0, 0]);
  }
  const flame = m.mesh(new THREE.ConeGeometry(0.15, 0.6, 20), glow(C.saffron, 2.4), ship, [0, -0.85, 0], [Math.PI, 0, 0]);
  const inner = m.mesh(new THREE.ConeGeometry(0.08, 0.36, 16), glow(C.cream, 2.4), ship, [0, -0.74, 0], [Math.PI, 0, 0]);
  m.scl(flame, (_, u) => [1 + 0.12 * s(u * TAU * 12), 1 + 0.35 * s(u * TAU * 9 + 1), 1 + 0.12 * s(u * TAU * 12)], 96);
  m.scl(inner, (_, u) => [1, 1 + 0.3 * s(u * TAU * 14), 1], 96);
  m.pos(ship, (_, u) => [0.04 * s(u * TAU * 2), 0.08 * s(u * TAU), 0]);
  m.rot(ship, (_, u) => [0, u * TAU, -0.55 + 0.05 * s(u * TAU * 2)]);
  await m.save();
}

// ───────────────────────── pen + bezier (design) ─────────────────────────
async function pen() {
  const m = new Model('pen');
  const a = [-0.8, -0.35, 0], b = [0.8, 0.2, 0], h1 = [-0.45, 0.6, 0], h2 = [0.3, -0.7, 0];
  const curve = new THREE.CubicBezierCurve3(new THREE.Vector3(...a), new THREE.Vector3(...h1), new THREE.Vector3(...h2), new THREE.Vector3(...b));
  m.mesh(new THREE.TubeGeometry(curve, 64, 0.035, 10), glow(C.magenta, 0.5));
  const line = (p, q) => { const v = new THREE.Vector3(...q).sub(new THREE.Vector3(...p)); const g = new THREE.CylinderGeometry(0.01, 0.01, v.length(), 6); const me = m.mesh(g, mat(C.cream)); me.position.set(...p).addScaledVector(v, 0.5); me.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.clone().normalize()); };
  line(a, h1); line(b, h2);
  m.mesh(new THREE.BoxGeometry(0.13, 0.13, 0.13), mat(C.cream), m.root, a);
  m.mesh(new THREE.BoxGeometry(0.13, 0.13, 0.13), mat(C.cream), m.root, b);
  const k1 = m.mesh(new THREE.SphereGeometry(0.075, 20, 16), glow(C.saffron, 0.8), m.root, h1);
  const k2 = m.mesh(new THREE.SphereGeometry(0.075, 20, 16), glow(C.teal, 0.8), m.root, h2);
  m.scl(k1, (_, u) => 1 + 0.3 * s(u * TAU * 2)); m.scl(k2, (_, u) => 1 + 0.3 * s(u * TAU * 2 + 2));
  const pencil = m.group('pencil', m.root);
  const tilt = m.group('pencilTilt', pencil, null, [0.35, 0, -0.6]);
  m.mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.8, 6), mat(C.saffron), tilt, [0, 0.62, 0]);
  m.mesh(new THREE.ConeGeometry(0.075, 0.2, 6), mat(C.cream), tilt, [0, 0.12, 0], [Math.PI, 0, 0]);
  m.mesh(new THREE.ConeGeometry(0.028, 0.075, 6), mat(C.ink), tilt, [0, 0.04, 0], [Math.PI, 0, 0]);
  m.mesh(new THREE.CylinderGeometry(0.078, 0.078, 0.1, 6), mat(C.vermilion), tilt, [0, 1.06, 0]);
  m.pos(pencil, (_, u) => { const p = curve.getPoint(0.5 - 0.5 * c(u * TAU)); return [p.x, p.y + 0.01, p.z + 0.06]; }, 64);
  await m.save();
}

// ───────────────────────── hospital (HIMS) ─────────────────────────
async function hospital() {
  const m = new Model('hospital', 4);
  const w = 0.26, l = 0.72;
  const cross = m.mesh(extrude(poly([[-w, l], [w, l], [w, w], [l, w], [l, -w], [w, -w], [w, -l], [-w, -l], [-w, -w], [-l, -w], [-l, w], [-w, w]]), 0.22, 0.05), mat(C.vermilion, { roughness: 0.25 }));
  const beat = (u) => { const p = (u * 2) % 1; return 1 + 0.12 * Math.exp(-((p - 0.1) ** 2) / 0.003) + 0.07 * Math.exp(-((p - 0.32) ** 2) / 0.004); };
  m.scl(cross, (_, u) => beat(u), 96);
  const ring = m.group('ring', m.root);
  const pts = []; const N = 80;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * TAU; const k = i % 20;
    const spike = k === 8 ? 0.12 : k === 9 ? -0.22 : k === 10 ? 0.3 : k === 11 ? -0.1 : 0;
    pts.push([c(a) * 1.08, spike, s(a) * 1.08]);
  }
  m.mesh(tube(pts, 0.018, true, 0.1), glow(C.mint, 1.4), ring);
  m.rot(ring, (_, u) => [0.3, u * TAU, 0.12]);
  await m.save();
}

// ───────────────────────── mortarboard (campus) ─────────────────────────
async function cap() {
  const m = new Model('cap');
  const g = m.group('cap', m.root, null, [0.32, 0, 0.12]);
  m.mesh(new THREE.CylinderGeometry(0.42, 0.5, 0.34, 40), mat(C.ink, { roughness: 0.5 }), g, [0, -0.2, 0]);
  m.mesh(new THREE.BoxGeometry(1.5, 0.06, 1.5), mat(C.cobalt, { roughness: 0.4 }), g, [0, 0, 0], [0, Math.PI / 4, 0]);
  m.mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.05, 20), metal(C.saffron), g, [0, 0.05, 0]);
  const tassel = m.group('tassel', g, [0, 0.06, 0]);
  m.mesh(tube([[0, 0, 0], [0.4, 0.02, 0.4], [0.74, -0.02, 0.74], [0.78, -0.35, 0.78]], 0.016), metal(C.saffron), tassel);
  m.mesh(new THREE.ConeGeometry(0.06, 0.26, 12), mat(C.saffron), tassel, [0.78, -0.48, 0.78]);
  m.rot(tassel, (_, u) => [0.1 * s(u * TAU * 2), 0.25 * s(u * TAU), 0.08 * s(u * TAU * 2 + 1)]);
  m.rot(g, (_, u) => [0.32, u * TAU, 0.12]);
  m.pos(g, (_, u) => [0, 0.06 * s(u * TAU * 2), 0]);
  await m.save();
}

// ───────────────────────── wrench + nut (work orders) ─────────────────────────
async function wrench() {
  const m = new Model('wrench', 4);
  const nut = new THREE.Shape(); for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; i ? nut.lineTo(c(a) * 0.3, s(a) * 0.3) : nut.moveTo(c(a) * 0.3, s(a) * 0.3); } nut.closePath();
  const hole = new THREE.Path(); hole.absarc(0, 0, 0.14, 0, TAU, true); nut.holes.push(hole);
  const nutMesh = m.mesh(extrude(nut, 0.2, 0.02), metal(C.steel), m.root, [0, 0.42, 0]);
  const arm = m.group('arm', m.root, [0, 0.42, 0]);
  const sh = new THREE.Shape();
  sh.moveTo(-0.11, -1.25); sh.lineTo(0.11, -1.25); sh.lineTo(0.11, -0.42);
  sh.absarc(0, 0, 0.44, -1.25, 1.05, false); sh.lineTo(0.27, 0.2); sh.lineTo(0.27, -0.16);
  sh.lineTo(-0.27, -0.16); sh.lineTo(-0.27, 0.2); sh.absarc(0, 0, 0.44, Math.PI - 1.05, Math.PI + 1.25, false);
  sh.lineTo(-0.11, -0.42); sh.closePath();
  const wg = new THREE.ExtrudeGeometry(sh, { depth: 0.12, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 2, curveSegments: 24 });
  wg.translate(0, 0, -0.06);
  m.mesh(wg, metal(C.saffron), arm);
  const turn = (u) => { const p = (u * 2) % 1; return p < 0.6 ? -0.7 * (p / 0.6) : -0.7 * (1 - (p - 0.6) / 0.4); };
  m.rot(arm, (_, u) => [0, 0, 0.35 + turn(u)], 64);
  m.rot(nutMesh, (_, u) => { const p = (u * 2) % 1; const base = Math.floor(u * 2) * -0.7; return [0, 0, base + (p < 0.6 ? -0.7 * (p / 0.6) : -0.7)]; }, 64);
  const tick = m.mesh(extrude(poly([[-0.2, 0.02], [-0.07, -0.13], [0.24, 0.2], [0.18, 0.26], [-0.07, -0.01], [-0.14, 0.08]]), 0.06, 0.012), glow(C.mint, 1.2), m.root, [0.62, -0.5, 0.1], null, 1.1);
  m.scl(tick, (_, u) => { const p = (u * 2) % 1; return 1.1 * (p > 0.6 ? 1 + 0.25 * s((p - 0.6) / 0.4 * Math.PI) : 0.85); }, 64);
  await m.save();
}

// ───────────────────────── map pin (MaxPerts) ─────────────────────────
async function pin() {
  const m = new Model('pin', 4);
  const tilt = m.group('tilt', m.root, null, [0.35, 0, 0]);
  m.mesh(new THREE.CylinderGeometry(0.95, 0.95, 0.04, 64), mat(C.ink, { roughness: 0.6 }), tilt, [0, -0.75, 0]);
  for (let i = 0; i < 3; i++) {
    const ring = m.mesh(new THREE.TorusGeometry(0.3, 0.014, 8, 64), glow(C.teal, 1.2), tilt, [0, -0.71, 0], [Math.PI / 2, 0, 0]);
    m.scl(ring, (_, u) => { const p = (u * 2 + i / 3) % 1; return [0.3 + p * 2.6, 0.3 + p * 2.6, Math.max(0.001, 1 - p)]; }, 64);
  }
  const p = m.group('pin', tilt);
  const prof = []; for (let i = 0; i <= 24; i++) { const a = (i / 24) * Math.PI; const r = 0.36 * s(a); const y = 0.36 * c(a); prof.push(new THREE.Vector2(a > Math.PI * 0.62 ? r * (1 - (a - Math.PI * 0.62) / (Math.PI * 0.38)) ** 0.9 * 1.15 : r, a > Math.PI * 0.62 ? 0.36 * c(Math.PI * 0.62) - (a - Math.PI * 0.62) / (Math.PI * 0.38) * 0.62 : y)); }
  m.mesh(new THREE.LatheGeometry(prof.reverse(), 40), mat(C.vermilion, { roughness: 0.22 }), p, [0, 0.25, 0]);
  m.mesh(new THREE.SphereGeometry(0.14, 24, 16), mat(C.cream), p, [0, 0.3, 0.26]);
  m.mesh(new THREE.SphereGeometry(0.14, 24, 16), mat(C.cream), p, [0, 0.3, -0.26]);
  m.pos(p, (_, u) => [0, 0.16 * Math.abs(s(u * TAU)), 0], 64);
  m.rot(p, (_, u) => [0, u * TAU, 0]);
  await m.save();
}

// ───────────────────────── vinyl (MaxYoutify) ─────────────────────────
async function vinyl() {
  const m = new Model('vinyl', 4);
  const tilt = m.group('tilt', m.root, null, [0.95, 0, 0.15]);
  const disc = m.group('disc', tilt);
  m.mesh(new THREE.CylinderGeometry(0.9, 0.9, 0.03, 72), mat(C.ink, { metalness: 0.6, roughness: 0.3 }), disc);
  for (const r of [0.5, 0.6, 0.7, 0.8]) m.mesh(new THREE.TorusGeometry(r, 0.006, 6, 72), mat(C.steel, { metalness: 0.9, roughness: 0.2 }), disc, [0, 0.016, 0], [Math.PI / 2, 0, 0]);
  m.mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.036, 48), mat(C.magenta), disc);
  m.mesh(new THREE.BoxGeometry(0.2, 0.04, 0.05), mat(C.cream), disc, [0.16, 0, 0]);
  m.mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.08, 16), metal(C.cream), disc);
  m.spin(disc, 1, 3);
  const arm = m.group('arm', tilt, [1.0, 0.1, -0.75]);
  m.mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.12, 20), metal(C.steel), arm);
  m.mesh(new THREE.BoxGeometry(0.035, 0.035, 1.05), metal(C.cream), arm, [0, 0.03, 0.5]);
  m.mesh(new THREE.BoxGeometry(0.1, 0.06, 0.16), mat(C.saffron), arm, [0, 0, 1.02]);
  m.rot(arm, (_, u) => [0, -0.42 - 0.07 * s(u * TAU), 0]);
  const note = (x, col, ph) => {
    const g = m.group(`note${ph}`, m.root, [x, 0.5, 0.3]);
    m.mesh(new THREE.SphereGeometry(0.09, 16, 12), glow(col, 0.9), g, null, [0, 0, 0.4], [1.2, 0.85, 0.85]);
    m.mesh(new THREE.BoxGeometry(0.025, 0.36, 0.025), glow(col, 0.9), g, [0.085, 0.18, 0]);
    m.mesh(new THREE.BoxGeometry(0.15, 0.06, 0.025), glow(col, 0.9), g, [0.15, 0.33, 0]);
    m.pos(g, (_, u) => { const p = (u + ph) % 1; return [x + 0.12 * s(p * TAU * 2), 0.25 + p * 0.9, 0.3]; }, 64);
    m.scl(g, (_, u) => { const p = (u + ph) % 1; return Math.max(0.001, s(p * Math.PI)) * 1.1; }, 64);
  };
  note(-0.5, C.saffron, 0); note(0.2, C.teal, 0.5);
  await m.save();
}

// ───────────────────────── universal access (Connectivo) ─────────────────────────
async function access() {
  const m = new Model('access');
  const ring = m.group('ring', m.root);
  m.mesh(new THREE.TorusGeometry(0.95, 0.07, 16, 96), mat(C.teal, { metalness: 0.6, roughness: 0.2 }), ring);
  m.rot(ring, (_, u) => [0, u * TAU, 0]);
  const fig = m.group('figure', m.root);
  const body = mat(C.cream, { roughness: 0.3 });
  m.mesh(new THREE.SphereGeometry(0.13, 24, 16), body, fig, [0, 0.55, 0]);
  const cap = (len, r) => new THREE.CapsuleGeometry(r, len, 6, 14);
  const armL = m.group('armL', fig, [0, 0.3, 0]); const armR = m.group('armR', fig, [0, 0.3, 0]);
  m.mesh(cap(0.42, 0.06), body, armL, [-0.3, 0, 0], [0, 0, Math.PI / 2]);
  m.mesh(cap(0.42, 0.06), body, armR, [0.3, 0, 0], [0, 0, Math.PI / 2]);
  m.rot(armL, (_, u) => [0, 0, -0.18 * s(u * TAU * 2)]); m.rot(armR, (_, u) => [0, 0, 0.18 * s(u * TAU * 2)]);
  m.mesh(cap(0.3, 0.075), body, fig, [0, 0.06, 0]);
  m.mesh(cap(0.42, 0.06), body, fig, [-0.16, -0.42, 0], [0, 0, -0.33]);
  m.mesh(cap(0.42, 0.06), body, fig, [0.16, -0.42, 0], [0, 0, 0.33]);
  m.pos(fig, (_, u) => [0, 0.04 * s(u * TAU * 2), 0]);
  const check = m.mesh(extrude(poly([[-0.2, 0.02], [-0.07, -0.13], [0.24, 0.2], [0.18, 0.26], [-0.07, -0.01], [-0.14, 0.08]]), 0.06, 0.012), glow(C.mint, 1.3), m.root, [0.72, -0.7, 0.2], null, 1.2);
  m.scl(check, (_, u) => 1.2 * (1 + 0.14 * s(u * TAU * 4)));
  await m.save();
}

// ───────────────────────── chart (experience) ─────────────────────────
async function chart() {
  const m = new Model('chart', 4);
  const g = m.group('g', m.root, null, [0.2, -0.5, 0]);
  const cols = [C.cobalt, C.teal, C.saffron, C.vermilion]; const hs = [0.5, 0.8, 1.1, 1.5];
  hs.forEach((h, i) => {
    const geo = new THREE.BoxGeometry(0.28, 1, 0.28); geo.translate(0, 0.5, 0);
    const bar = m.mesh(geo, mat(cols[i], { roughness: 0.25 }), g, [-0.6 + i * 0.4, -0.75, 0], null, [1, h, 1]);
    m.scl(bar, (_, u) => [1, h * (0.82 + 0.18 * s(u * TAU * 2 - i * 0.9)), 1]);
  });
  m.mesh(new THREE.BoxGeometry(1.9, 0.04, 0.5), mat(C.cream), g, [0, -0.77, 0]);
  const arrow = m.group('arrow', g);
  m.mesh(tube([[-0.75, -0.05, 0.3], [-0.3, 0.3, 0.3], [0.05, 0.2, 0.3], [0.62, 0.88, 0.3]], 0.028, false, 0), glow(C.mint, 1), arrow);
  m.mesh(new THREE.ConeGeometry(0.09, 0.2, 14), glow(C.mint, 1), arrow, [0.68, 0.96, 0.3], [0, 0, -0.68]);
  m.pos(arrow, (_, u) => [0, 0.06 * s(u * TAU * 2), 0]);
  m.rot(g, (_, u) => [0.2, -0.5 + 0.35 * s(u * TAU), 0]);
  await m.save();
}

// ───────────────────────── globe (clients) ─────────────────────────
async function globe() {
  const m = new Model('globe');
  const tilt = m.group('tilt', m.root, null, [0.3, 0, 0.4]);
  const g = m.group('g', tilt);
  m.mesh(new THREE.SphereGeometry(0.72, 48, 32), mat(C.cobalt, { roughness: 0.55, metalness: 0.2 }), g);
  const wire = mat(C.cream, { roughness: 0.5 });
  for (let i = 0; i < 4; i++) m.mesh(new THREE.TorusGeometry(0.735, 0.008, 6, 72), wire, g, null, [0, (i / 4) * Math.PI, 0]);
  for (const y of [-0.45, 0, 0.45]) { const r = Math.sqrt(0.735 ** 2 - y ** 2); m.mesh(new THREE.TorusGeometry(r, 0.008, 6, 72), wire, g, [0, y, 0], [Math.PI / 2, 0, 0]); }
  const dots = [[0.5, 1.2, C.vermilion], [0.9, -0.4, C.saffron], [-0.3, 2.6, C.mint], [0.2, 4.2, C.magenta], [-0.6, 0.4, C.teal], [0.7, 3.3, C.cream]];
  dots.forEach(([lat, lon, col]) => m.mesh(new THREE.SphereGeometry(0.045, 14, 10), glow(col, 1.6), g, [0.74 * c(lat) * c(lon), 0.74 * s(lat), 0.74 * c(lat) * s(lon)]));
  m.spin(g, 1, 1);
  const orbitTilt = m.group('orbitTilt', m.root, null, [1.15, 0, 0.5]);
  const orbit = m.group('orbit', orbitTilt);
  m.mesh(new THREE.TorusGeometry(1.02, 0.007, 6, 96), mat(C.saffron), orbit);
  const sat = m.group('sat', orbit, [1.02, 0, 0]);
  m.mesh(new THREE.BoxGeometry(0.1, 0.1, 0.1), metal(C.cream), sat);
  m.mesh(new THREE.BoxGeometry(0.34, 0.012, 0.09), mat(C.saffron, { metalness: 0.7 }), sat);
  m.spin(orbit, 2, -2);
  await m.save();
}

// ───────────────────────── </> (stack) ─────────────────────────
async function code() {
  const m = new Model('code', 4);
  const chev = (dir) => extrude(poly([[dir * 0.28, 0.5], [dir * 0.1, 0.5], [dir * -0.3, 0], [dir * 0.1, -0.5], [dir * 0.28, -0.5], [dir * -0.1, 0]]), 0.2, 0.035);
  const l = m.mesh(chev(1), mat(C.mint, { roughness: 0.2, metalness: 0.3, emissive: C.mint, emissiveIntensity: 0.25 }), m.root, [-0.72, 0, 0]);
  const r = m.mesh(chev(-1), mat(C.mint, { roughness: 0.2, metalness: 0.3, emissive: C.mint, emissiveIntensity: 0.25 }), m.root, [0.72, 0, 0]);
  const slash = m.mesh(extrude(poly([[0.1, 0.6], [0.26, 0.6], [-0.1, -0.6], [-0.26, -0.6]]), 0.2, 0.035), mat(C.cream, { roughness: 0.25 }));
  m.pos(l, (_, u) => [-0.72 - 0.08 * Math.max(0, s(u * TAU * 2)), 0, 0]);
  m.pos(r, (_, u) => [0.72 + 0.08 * Math.max(0, s(u * TAU * 2)), 0, 0]);
  m.rot(slash, (_, u) => [0, u * TAU, 0]);
  const cursor = m.mesh(new THREE.BoxGeometry(0.5, 0.09, 0.12), glow(C.saffron, 1.4), m.root, [0, -0.82, 0]);
  m.scl(cursor, (_, u) => (Math.floor(u * 8) % 2 ? 0.001 : 1), 64);
  m.rot(m.group('wob', m.root), () => [0, 0, 0]);
  await m.save();
}

// ───────────────────────── book (education) ─────────────────────────
async function book() {
  const m = new Model('book', 4);
  const g = m.group('g', m.root, null, [0.75, 0.35, 0]);
  const side = (dir) => {
    const h = m.group(dir < 0 ? 'left' : 'right', g, null, [0, 0, dir * -0.16]);
    const cover = new THREE.BoxGeometry(0.85, 0.04, 1.2); cover.translate(dir * 0.425, 0, 0);
    m.mesh(cover, mat(C.vermilion, { roughness: 0.45 }), h, [0, -0.04, 0]);
    const pages = new THREE.BoxGeometry(0.78, 0.09, 1.1); pages.translate(dir * 0.4, 0, 0);
    m.mesh(pages, mat(C.cream, { roughness: 0.8 }), h, [0, 0.025, 0]);
    for (let i = 0; i < 4; i++) m.mesh(new THREE.BoxGeometry(0.5, 0.004, 0.02), mat(C.steel), h, [dir * 0.42, 0.072, -0.3 + i * 0.2]);
  };
  side(-1); side(1);
  const page = m.group('page', g, [0, 0.075, 0]);
  const pg = new THREE.BoxGeometry(0.76, 0.006, 1.08); pg.translate(0.38, 0, 0);
  m.mesh(pg, mat(C.cream, { roughness: 0.8, side: THREE.DoubleSide }), page);
  m.rot(page, (_, u) => { const p = (u * 2) % 1; const e = p < 0.7 ? 0.5 - 0.5 * c((p / 0.7) * Math.PI) : 1; return [0, 0, 0.16 + e * (Math.PI - 0.32)]; }, 64);
  m.pos(g, (_, u) => [0, 0.05 * s(u * TAU), 0]);
  const star = m.mesh(new THREE.OctahedronGeometry(0.09, 0), glow(C.saffron, 1.6), m.root, [0.1, 0.75, 0]);
  m.rot(star, (_, u) => [0, u * TAU * 2, 0]); m.pos(star, (_, u) => [0.1 + 0.5 * s(u * TAU), 0.75 + 0.1 * s(u * TAU * 2), 0.3 * c(u * TAU)]);
  await m.save();
}

// ───────────────────────── paper plane (contact) ─────────────────────────
async function plane() {
  const m = new Model('plane', 4);
  const g = m.group('g', m.root);
  const tri = (pts, material) => { const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pts.flat(), 3)); geo.computeVertexNormals(); return m.mesh(geo, material, g); };
  const paper = mat(C.cream, { side: THREE.DoubleSide, roughness: 0.7, flatShading: true });
  const shade = mat(0xd9d0bf, { side: THREE.DoubleSide, roughness: 0.7, flatShading: true });
  const nose = [0.95, 0, 0], tail = [-0.75, 0.02, 0], keel = [-0.7, -0.32, 0];
  tri([nose, [-0.8, 0.1, 0.62], tail], paper); tri([nose, tail, [-0.8, 0.1, -0.62]], paper);
  tri([nose, tail, keel], shade);
  m.rot(g, (_, u) => [0.35 * s(u * TAU), -0.6 + 0.25 * s(u * TAU), 0.25 + 0.2 * c(u * TAU)]);
  m.pos(g, (_, u) => [0.12 * c(u * TAU), 0.14 * s(u * TAU), 0]);
  for (let i = 0; i < 4; i++) {
    const d = m.mesh(new THREE.BoxGeometry(0.16, 0.022, 0.022), glow(C.saffron, 1.2), m.root, [-1.0 - i * 0.3, -0.42 - i * 0.12, 0.2], [0, 0.5, 0.42]);
    m.scl(d, (_, u) => { const p = (u * 3 + i * 0.25) % 1; return [Math.max(0.001, s(p * Math.PI)), 1, 1]; }, 64);
  }
  await m.save();
}

// ───────────────────────── family tree (MaxFamilyTree) ─────────────────────────
async function tree() {
  const m = new Model('tree', 6);
  const g = m.group('g', m.root);
  const gens = [
    { y: 0.85, xs: [-0.28, 0.28], col: C.saffron, r: 0.15 },
    { y: 0.05, xs: [-0.85, 0, 0.85], col: C.teal, r: 0.13 },
    { y: -0.75, xs: [-1.1, -0.6, 0, 0.6, 1.1], col: C.magenta, r: 0.11 },
  ];
  const link = (a, b, r = 0.022) => m.mesh(tube([a, [a[0], (a[1] + b[1]) / 2, a[2]], [b[0], (a[1] + b[1]) / 2, b[2]], b], r, false, 0), mat(C.cream, { roughness: 0.6 }), g);
  link([-0.28, 0.85, 0], [0.28, 0.85, 0], 0.03);
  gens[1].xs.forEach((x) => link([0, 0.85, 0], [x, 0.05, 0]));
  [[-0.85, -1.1], [-0.85, -0.6], [0, 0], [0.85, 0.6], [0.85, 1.1]].forEach(([px, cx]) => link([px, 0.05, 0], [cx, -0.75, 0]));
  let i = 0;
  gens.forEach((gen, gi) => gen.xs.forEach((x) => {
    const node = m.mesh(new THREE.SphereGeometry(gen.r, 28, 20), mat(gen.col, { roughness: 0.25, emissive: gen.col, emissiveIntensity: 0.35 }), g, [x, gen.y, 0]);
    m.mesh(new THREE.TorusGeometry(gen.r * 1.45, 0.012, 8, 40), metal(C.cream), g, [x, gen.y, 0]);
    const delay = gi * 0.22 + (i++ % 3) * 0.05;
    m.scl(node, (_, u) => 1 + 0.28 * Math.max(0, s((u * 2 - delay) * TAU)) ** 3, 72);
  }));
  const leaf = m.mesh(new THREE.OctahedronGeometry(0.08, 0), glow(C.mint, 1.5), m.root, [0, 1.3, 0]);
  m.rot(leaf, (_, u) => [0, u * TAU * 2, 0]); m.pos(leaf, (_, u) => [0.9 * s(u * TAU), 0.2 + 1.1 * c(u * TAU), 0.5 * c(u * TAU * 2)]);
  m.rot(g, (_, u) => [0, 0.5 * s(u * TAU), 0]);
  await m.save();
}

// ═════════════════════════ the avatar ═════════════════════════
// A rigged, stylised figure (dark swept hair, full beard, grey shirt) built from a joint
// hierarchy, then posed through eased key-poses. One GLB per role: figure + props + clip.
const ease = (x) => (x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2);
const seg = (u, a, b) => ease(Math.min(1, Math.max(0, (u - a) / (b - a))));     // eased 0→1 across [a, b]
const bump = (u, at, w) => Math.exp(-(((u - at) / w) ** 2));
const capsule = (r, len) => new THREE.CapsuleGeometry(r, len, 5, 12);
const flat = (color, o = {}) => mat(color, { roughness: 0.7, metalness: 0, ...o });

const rrect = (w, h, r) => {
  const sh = new THREE.Shape(), x = -w / 2, y = -h / 2;
  sh.moveTo(x + r, y); sh.lineTo(x + w - r, y); sh.quadraticCurveTo(x + w, y, x + w, y + r); sh.lineTo(x + w, y + h - r);
  sh.quadraticCurveTo(x + w, y + h, x + w - r, y + h); sh.lineTo(x + r, y + h); sh.quadraticCurveTo(x, y + h, x, y + h - r);
  sh.lineTo(x, y + r); sh.quadraticCurveTo(x, y, x + r, y); return sh;
};

// Modelled on the reference character sheet: big head, black swept hair, heavy black glasses, short full
// beard joined to the moustache, open denim shirt (two flap pockets, rolled sleeves) over a white tee,
// indigo jeans, navy sneakers with white toe caps, a black watch.
function buildAvatar(m, parent, at = [0, 0, 0], rotY = 0) {
  const skin = flat(0xc48d62, { roughness: 0.6 }), hair = flat(0x040404, { roughness: 1 }), beard = flat(0x120e0c, { roughness: 1 }), tee = flat(0xf3f1eb, { roughness: 0.85 }),
    denim = flat(0x4c73a5, { roughness: 0.9, side: THREE.DoubleSide }), denimLt = flat(0x6b90be, { roughness: 0.9 }), denimDk = flat(0x3d618b, { roughness: 0.9 }),
    jeans = flat(0x2b3f61, { roughness: 0.9 }), shoe = flat(0x1f2334, { roughness: 0.75 }), sole = flat(0xefeeea, { roughness: 0.6 }),
    frame = flat(0x0b0b0c, { roughness: 0.3 }), white = flat(0xf7f4ee, { roughness: 0.25 }), button = flat(0x2a2620, { roughness: 0.5 });
  const J = {};
  J.root = m.group('av_root', parent, at, [0, rotY, 0]);
  J.hips = m.group('av_hips', J.root, [0, 0.96, 0]);
  m.mesh(capsule(0.112, 0.16), jeans, J.hips, null, [0, 0, Math.PI / 2]);
  J.spine = m.group('av_spine', J.hips, [0, 0.05, 0]);
  m.mesh(capsule(0.172, 0.27), tee, J.spine, [0, 0.265, 0], null, [1, 1, 0.72]);                                             // white tee
  const GAP = 0.46;                                                                                                          // the shirt hangs open down the front
  m.mesh(new THREE.CylinderGeometry(0.197, 0.208, 0.52, 28, 1, true, GAP, TAU - GAP * 2), denim, J.spine, [0, 0.235, 0], null, [1, 1, 0.76]);
  m.mesh(new THREE.SphereGeometry(0.2, 24, 8, Math.PI / 2 + GAP, TAU - GAP * 2, 0, Math.PI / 2), denim, J.spine, [0, 0.492, 0], null, [1, 0.42, 0.76]);   // yoke
  for (const sx of [-1, 1]) {
    m.mesh(new THREE.BoxGeometry(0.1, 0.028, 0.075), denim, J.spine, [sx * 0.082, 0.548, 0.07], [0.5, sx * -0.5, sx * 0.45]);   // collar points
    m.mesh(new THREE.BoxGeometry(0.014, 0.5, 0.012), denimDk, J.spine, [sx * 0.089, 0.235, 0.138]);                            // placket edges
    m.mesh(new THREE.BoxGeometry(0.08, 0.085, 0.012), denimDk, J.spine, [sx * 0.137, 0.355, 0.117], [0, sx * 0.42, 0]);        // flap pockets
    m.mesh(new THREE.BoxGeometry(0.084, 0.03, 0.016), denimLt, J.spine, [sx * 0.137, 0.402, 0.119], [0, sx * 0.42, 0]);
    m.mesh(new THREE.SphereGeometry(0.008, 8, 6), button, J.spine, [sx * 0.139, 0.392, 0.128]);
  }
  for (let i = 0; i < 5; i++) m.mesh(new THREE.SphereGeometry(0.008, 8, 6), button, J.spine, [-0.089, 0.06 + i * 0.1, 0.146]);     // buttons
  J.neck = m.group('av_neck', J.spine, [0, 0.56, 0]);
  m.mesh(new THREE.CylinderGeometry(0.058, 0.066, 0.12, 14), skin, J.neck, [0, 0.03, 0]);
  // The head: short black hair kept close to the scalp with a low sweep up off the forehead, heavy straight
  // brows, dark-brown eyes, a short trimmed beard along the jaw joined to a neat moustache, and the black
  // smart glasses he always wears (thick arms, a small camera light at each corner).
  const hd = (J.head = m.group('av_head', J.neck, [0, 0.08, 0]));
  m.mesh(new THREE.SphereGeometry(0.24, 26, 20), skin, hd, [0, 0.22, 0], null, [0.93, 1.04, 0.95]);
  m.mesh(new THREE.SphereGeometry(0.036, 12, 10), skin, hd, [0, 0.178, 0.23], null, [1.1, 1.2, 1]);                           // nose
  // beard: a short band along the jaw and a small chin, well below the cheekbones
  m.mesh(new THREE.SphereGeometry(0.2455, 26, 10, Math.PI * 0.12, Math.PI * 0.76, Math.PI * 0.67, Math.PI * 0.33), beard, hd, [0, 0.219, 0.004], [0.2, 0, 0], [0.93, 1.04, 0.955]);
  m.mesh(new THREE.SphereGeometry(0.098, 18, 12), beard, hd, [0, 0.05, 0.075], null, [1.1, 0.68, 1]);
  m.mesh(capsule(0.015, 0.085), beard, hd, [0, 0.141, 0.227], [0, 0, Math.PI / 2]);                                           // moustache
  for (const sx of [-1, 1]) m.mesh(capsule(0.013, 0.03), beard, hd, [sx * 0.062, 0.115, 0.207], [0, 0, sx * 0.25]);           // …down to the beard
  m.mesh(capsule(0.011, 0.04), flat(0xa7604f, { roughness: 0.5 }), hd, [0, 0.11, 0.232], [0, 0, Math.PI / 2]);                // lips
  m.mesh(new THREE.SphereGeometry(0.014, 10, 8), beard, hd, [0, 0.088, 0.214]);                                               // soul patch
  // hair: a thin cap and short locks, about half the height they used to stand
  m.mesh(new THREE.SphereGeometry(0.2435, 26, 14, 0, TAU, 0, Math.PI * 0.47), hair, hd, [0, 0.226, -0.016], [-0.3, 0, 0], [0.96, 1.03, 1.0]);
  const lock = new THREE.SphereGeometry(1, 14, 10);
  const locks = [                                                             // x, y, z, length, thickness, sweep
    [-0.14, 0.4, 0.085, 0.1, 0.032, -0.25], [-0.085, 0.432, 0.105, 0.115, 0.036, -0.12], [-0.03, 0.448, 0.115, 0.125, 0.038, 0.02],
    [0.03, 0.45, 0.112, 0.125, 0.038, 0.14], [0.09, 0.436, 0.1, 0.115, 0.036, 0.26], [0.145, 0.404, 0.08, 0.1, 0.031, 0.4],
    [-0.055, 0.458, 0.0, 0.11, 0.04, -0.08], [0.055, 0.459, 0.0, 0.11, 0.04, 0.1],
  ];
  for (const [x, y, z, len, th, sweep] of locks) m.mesh(lock, hair, hd, [x, y, z], [-0.34, sweep, sweep * 0.5], [th, th * 0.8, len]);
  const rim = rrect(0.15, 0.105, 0.028); rim.holes.push(rrect(0.118, 0.074, 0.016));
  for (const sx of [-1, 1]) {
    m.mesh(new THREE.SphereGeometry(0.06, 14, 10), hair, hd, [sx * 0.2, 0.335, -0.02], null, [0.5, 1, 1.5]);                  // short sides
    m.mesh(new THREE.SphereGeometry(0.043, 14, 10), skin, hd, [sx * 0.222, 0.215, 0.0], null, [0.5, 1, 0.8]);                 // ears
    m.mesh(new THREE.BoxGeometry(0.02, 0.085, 0.05), beard, hd, [sx * 0.213, 0.2, 0.07]);                                     // short sideburns
    m.mesh(new THREE.BoxGeometry(0.11, 0.03, 0.03), hair, hd, [sx * 0.09, 0.303, 0.2], [0, 0, sx * -0.04]);                   // heavy brows
    m.mesh(new THREE.SphereGeometry(0.035, 16, 12), white, hd, [sx * 0.09, 0.247, 0.193]);
    m.mesh(new THREE.SphereGeometry(0.0235, 14, 10), flat(0x351c10, { roughness: 0.25 }), hd, [sx * 0.09, 0.246, 0.211]);       // dark-brown iris
    m.mesh(new THREE.SphereGeometry(0.012, 10, 8), flat(0x080606, { roughness: 0.2 }), hd, [sx * 0.09, 0.246, 0.226]);
    // smart glasses
    m.mesh(extrude(rim, 0.02, 0), frame, hd, [sx * 0.092, 0.247, 0.242]);
    m.mesh(new THREE.BoxGeometry(0.02, 0.03, 0.25), frame, hd, [sx * 0.178, 0.262, 0.122], [0, sx * 0.1, 0]);                 // thick arms: battery and speakers
    m.mesh(new THREE.SphereGeometry(0.009, 10, 8), glow(C.mint, 1.6), hd, [sx * 0.158, 0.289, 0.254]);                        // camera light
  }
  m.mesh(new THREE.BoxGeometry(0.046, 0.02, 0.018), frame, hd, [0, 0.263, 0.244]);                                            // bridge
  for (const [S, sx] of [['L', -1], ['R', 1]]) {
    const sh = (J[`sh${S}`] = m.group(`av_sh${S}`, J.spine, [sx * 0.245, 0.47, 0]));
    m.mesh(new THREE.SphereGeometry(0.08, 12, 10), denim, sh);
    m.mesh(capsule(0.066, 0.17), denim, sh, [0, -0.13, 0]);
    m.mesh(capsule(0.072, 0.03), denimLt, sh, [0, -0.255, 0]);                                                               // rolled cuff
    const el = (J[`el${S}`] = m.group(`av_el${S}`, sh, [0, -0.29, 0]));
    m.mesh(capsule(0.047, 0.18), skin, el, [0, -0.135, 0]);
    if (S === 'R') m.mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.04, 16), frame, el, [0, -0.225, 0]);                    // watch
    const hand = (J[`hand${S}`] = m.group(`av_hand${S}`, el, [0, -0.28, 0]));
    m.mesh(new THREE.SphereGeometry(0.06, 12, 10), skin, hand, null, null, [0.85, 1.12, 0.68]);
    const hip = (J[`hip${S}`] = m.group(`av_hip${S}`, J.hips, [sx * 0.1, -0.04, 0]));
    m.mesh(capsule(0.082, 0.27), jeans, hip, [0, -0.2, 0]);
    const knee = (J[`knee${S}`] = m.group(`av_knee${S}`, hip, [0, -0.43, 0]));
    m.mesh(capsule(0.068, 0.26), jeans, knee, [0, -0.195, 0]);
    m.mesh(new THREE.BoxGeometry(0.115, 0.07, 0.25), shoe, knee, [0, -0.425, 0.055]);                                        // sneakers
    m.mesh(new THREE.BoxGeometry(0.126, 0.03, 0.272), sole, knee, [0, -0.474, 0.055]);
    m.mesh(new THREE.SphereGeometry(0.058, 12, 8), sole, knee, [0, -0.44, 0.165], null, [1, 0.62, 0.8]);                      // toe cap
    for (let i = 0; i < 3; i++) m.mesh(new THREE.BoxGeometry(0.07, 0.008, 0.014), sole, knee, [0, -0.386, 0.06 + i * 0.035]);  // laces
  }
  m.mesh(new THREE.CircleGeometry(0.44, 32), flat(0x000000, { transparent: true, opacity: 0.32, roughness: 1 }), J.root, [0, 0.004, 0], [-Math.PI / 2, 0, 0]);
  return J;
}

// keys: [[u, { joint: [x, y, z] }], …] with u ascending in 0…1. A joint missing from a key holds its last
// value; the clip closes back onto the first key. extra(name, u) → [x, y, z] is added on top (typing, breath).
function animatePoses(m, J, keys, extra = () => null) {
  const names = new Set(); keys.forEach(([, p]) => Object.keys(p).forEach((n) => names.add(n)));
  for (const name of names) {
    const ks = []; let last = [0, 0, 0];
    for (const [t, p] of keys) { if (p[name]) last = p[name]; ks.push([t, last]); }
    ks.push([1, ks[0][1]]);
    m.rot(J[name], (_, u) => {
      let i = 0; while (i < ks.length - 2 && u > ks[i + 1][0]) i++;
      const [t0, a] = ks[i], [t1, b] = ks[i + 1], k = ease(Math.min(1, Math.max(0, (u - t0) / Math.max(1e-6, t1 - t0))));
      const add = extra(name, u) || [0, 0, 0];
      return [a[0] + (b[0] - a[0]) * k + add[0], a[1] + (b[1] - a[1]) * k + add[1], a[2] + (b[2] - a[2]) * k + add[2]];
    }, 144);
  }
  m.scl(J.spine, (_, u) => [1 + 0.012 * s(u * TAU * 3), 1 + 0.015 * s(u * TAU * 3), 1 + 0.03 * s(u * TAU * 3)], 48);   // breathing
}

// a framed board the figure works at; returns its group (local x right, y up, z toward the viewer)
function board(m, parent, w, h, face = C.ink) {
  const g = m.group('board', parent, [0.6, 1.36, 0.02], [0, -0.45, 0]);
  m.mesh(new THREE.BoxGeometry(w + 0.07, h + 0.07, 0.03), metal(C.steel), g, [0, 0, -0.022]);
  m.mesh(new THREE.BoxGeometry(w, h, 0.03), flat(face, { roughness: 0.55 }), g);
  m.mesh(new THREE.CylinderGeometry(0.018, 0.018, 1.36 - h / 2, 8), metal(C.steel), g, [-w * 0.3, -(h / 2) - (1.36 - h / 2) / 2, -0.03]);
  m.mesh(new THREE.CylinderGeometry(0.018, 0.018, 1.36 - h / 2, 8), metal(C.steel), g, [w * 0.3, -(h / 2) - (1.36 - h / 2) / 2, -0.03]);
  return g;
}
const AV_AT = [-0.42, 0, 0], AV_ROT = 0.62, Z = 0.024;   // Z: just proud of the board face

// ── CTO & technology strategy: walks a roadmap, milestone by milestone, then turns to the room
async function avatarStrategy() {
  const m = new Model('avatar-strategy', 9);
  const J = buildAvatar(m, m.root, AV_AT, AV_ROT);
  const b = board(m, m.root, 1.24, 0.94);
  m.mesh(new THREE.BoxGeometry(0.5, 0.05, 0.01), flat(C.cream), b, [-0.32, 0.37, Z]);
  for (const y of [0.16, -0.1, -0.36]) m.mesh(new THREE.BoxGeometry(1.12, 0.004, 0.01), flat(C.steel), b, [0, y, Z]);
  const pts = [[-0.54, -0.33], [-0.4, -0.24], [-0.22, -0.2], [-0.05, 0.0], [0.14, 0.05], [0.36, 0.24]];
  const curve = new THREE.CatmullRomCurve3(pts.map(([x, y]) => new THREE.Vector3(x, y, Z + 0.006)));
  m.mesh(new THREE.TubeGeometry(curve, 60, 0.008, 6), flat(C.steel), b);
  const N = 14;                                                             // the route lights up as he walks it
  for (let i = 0; i < N; i++) {
    const p = curve.getPoint((i + 0.5) / N), q = curve.getPoint((i + 1) / N), a = curve.getPoint(i / N);
    const piece = m.mesh(new THREE.CylinderGeometry(0.017, 0.017, a.distanceTo(q) * 1.05, 8), glow(C.mint, 0.9), b, [p.x, p.y, p.z]);
    piece.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), q.clone().sub(a).normalize());
    const base = piece.quaternion.clone(); void base;
    m.scl(piece, (_, u) => Math.max(0.001, seg(u, 0.1 + (i / N) * 0.38, 0.13 + (i / N) * 0.38) * (1 - seg(u, 0.93, 0.97))), 96);
  }
  const stops = [[-0.4, -0.24, C.saffron, 0.16], [-0.05, 0.0, C.teal, 0.31], [0.36, 0.24, C.vermilion, 0.47]];
  stops.forEach(([x, y, col, at]) => {
    const node = m.mesh(new THREE.CylinderGeometry(0.058, 0.058, 0.03, 28), glow(col, 0.7), b, [x, y, Z + 0.012], [Math.PI / 2, 0, 0]);
    m.scl(node, (_, u) => 1 + 0.55 * bump(u, at, 0.035), 96);
    const halo = m.mesh(new THREE.TorusGeometry(0.075, 0.008, 6, 32), glow(col, 1.2), b, [x, y, Z + 0.014]);
    m.scl(halo, (_, u) => { const k = seg(u, at - 0.02, at + 0.12); return [1 + k * 1.3, 1 + k * 1.3, Math.max(0.001, k > 0 && k < 1 ? 1 - k : 0.001)]; }, 96);
  });
  const flag = m.group('flag', b, [0.36, 0.3, Z + 0.02]);
  m.mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.2, 6), flat(C.cream), flag, [0, 0.1, 0]);
  m.mesh(extrude(poly([[0, 0], [0.15, 0.045], [0, 0.09]]), 0.008, 0), glow(C.vermilion, 0.6), flag, [0.075, 0.16, 0]);
  m.scl(flag, (_, u) => Math.max(0.001, seg(u, 0.47, 0.54) * (1 - seg(u, 0.93, 0.97))), 96);
  animatePoses(m, J, [
    [0.00, { shR: [0, 0, 0.1], elR: [-0.15, 0, 0], shL: [0.08, 0, -0.14], elL: [-0.3, 0, 0], head: [0, 0.2, 0], spine: [0, 0, 0] }],
    [0.06, { head: [0.04, 0.5, 0], spine: [0, 0.14, 0] }],
    [0.16, { shR: [-1.02, 0, 0.3], elR: [-0.22, 0, 0] }],
    [0.22, { shR: [-1.02, 0, 0.3] }],
    [0.31, { shR: [-1.3, 0, 0.42], elR: [-0.16, 0, 0] }],
    [0.37, { shR: [-1.3, 0, 0.42] }],
    [0.47, { shR: [-1.58, 0, 0.62], elR: [-0.08, 0, 0], head: [-0.1, 0.55, 0] }],
    [0.55, { shR: [-1.58, 0, 0.62] }],
    [0.66, { head: [0, -0.5, 0], spine: [0, -0.24, 0], shR: [-0.5, 0, 0.42], elR: [-1.2, 0, 0], shL: [-0.42, 0, -0.34], elL: [-1.25, 0, 0] }],
    [0.74, { shR: [-0.62, 0, 0.56], elR: [-1.0, 0, 0], shL: [-0.55, 0, -0.48], elL: [-1.05, 0, 0] }],
    [0.82, { head: [0.2, -0.5, 0], shR: [-0.5, 0, 0.42], elR: [-1.2, 0, 0] }],
    [0.88, { head: [0, -0.45, 0] }],
    [0.96, { shR: [0, 0, 0.1], elR: [-0.15, 0, 0], shL: [0.08, 0, -0.14], elL: [-0.3, 0, 0], head: [0, 0.2, 0], spine: [0, 0, 0] }],
  ]);
  await m.save();
}

// ── IT project management: moves a card across the board to "done", ticks it off, thumbs up
async function avatarDelivery() {
  const m = new Model('avatar-delivery', 9);
  const J = buildAvatar(m, m.root, AV_AT, AV_ROT);
  const b = board(m, m.root, 1.24, 0.94);
  const cols = [-0.4, 0, 0.4], heads = [C.vermilion, C.saffron, C.mint];
  cols.forEach((x, i) => {
    m.mesh(new THREE.BoxGeometry(0.36, 0.84, 0.008), flat(0x23262e), b, [x, 0, Z - 0.006]);
    m.mesh(new THREE.BoxGeometry(0.36, 0.05, 0.012), flat(heads[i]), b, [x, 0.395, Z]);
  });
  const cardGeo = new THREE.BoxGeometry(0.3, 0.13, 0.014);
  const card = (x, y, col, parent = b, z = Z + 0.004) => {
    const g = m.group(`card${m.n}`, parent, [x, y, z]);
    m.mesh(cardGeo, flat(col, { roughness: 0.5 }), g);
    m.mesh(new THREE.BoxGeometry(0.2, 0.012, 0.004), flat(C.ink), g, [-0.03, 0.025, 0.009]);
    m.mesh(new THREE.BoxGeometry(0.13, 0.012, 0.004), flat(C.ink), g, [-0.065, -0.012, 0.009]);
    return g;
  };
  card(-0.4, 0.26, C.cream); card(-0.4, 0.1, C.cream); card(-0.4, -0.06, C.cream);
  card(0, 0.26, C.cream); card(0.4, 0.26, C.cream);
  const hide = (u, a, b2) => Math.max(0.001, 1 - seg(u, a, b2));
  const from = card(0, 0.08, C.saffron), to = card(0.4, 0.1, C.saffron);
  m.scl(from, (_, u) => Math.max(0.001, u < 0.5 ? hide(u, 0.17, 0.185) : seg(u, 0.96, 0.995)), 120);
  m.scl(to, (_, u) => Math.max(0.001, seg(u, 0.365, 0.38) * hide(u, 0.92, 0.95)), 120);
  const held = card(0, -0.03, C.saffron, J.handR, 0.07);                    // the card while it is in his hand
  held.rotation.set(-1.25, 0, 0);
  m.scl(held, (_, u) => Math.max(0.001, seg(u, 0.17, 0.185) * hide(u, 0.365, 0.38)), 120);
  const tick = m.mesh(extrude(poly([[-0.2, 0.02], [-0.07, -0.13], [0.24, 0.2], [0.18, 0.26], [-0.07, -0.01], [-0.14, 0.08]]), 0.03, 0.008), glow(C.mint, 1.3), b, [0.4, -0.16, Z + 0.03], null, 0.5);
  m.scl(tick, (_, u) => Math.max(0.001, 0.5 * (seg(u, 0.4, 0.46) + 0.5 * bump(u, 0.46, 0.03)) * hide(u, 0.92, 0.95)), 120);
  const bar = m.group('bar', b, [-0.58, -0.56, Z]);                         // sprint progress under the board
  m.mesh(new THREE.BoxGeometry(1.16, 0.03, 0.01), flat(0x23262e), b, [0, -0.56, Z - 0.004]);
  const fill = new THREE.BoxGeometry(1.16, 0.03, 0.012); fill.translate(0.58, 0, 0);
  m.mesh(fill, glow(C.mint, 0.8), bar);
  m.scl(bar, (_, u) => [Math.max(0.001, (0.66 + 0.34 * seg(u, 0.36, 0.46)) * hide(u, 0.93, 0.97) + 0.66 * seg(u, 0.97, 1)), 1, 1], 120);
  animatePoses(m, J, [
    [0.00, { shR: [0, 0, 0.1], elR: [-0.2, 0, 0], shL: [0.08, 0, -0.14], elL: [-0.3, 0, 0], head: [0.03, 0.42, 0], spine: [0, 0.12, 0] }],
    [0.09, { shR: [-0.7, 0, 0.2], elR: [-0.75, 0, 0] }],
    [0.17, { shR: [-1.18, 0, 0.34], elR: [-0.3, 0, 0] }],
    [0.2, { shR: [-1.18, 0, 0.34] }],
    [0.27, { shR: [-1.05, 0, 0.46], elR: [-0.8, 0, 0], head: [0.03, 0.52, 0] }],
    [0.365, { shR: [-1.24, 0, 0.74], elR: [-0.22, 0, 0], spine: [0, 0.22, 0] }],
    [0.4, { shR: [-1.24, 0, 0.74] }],
    [0.48, { shR: [-0.6, 0, 0.4], elR: [-0.6, 0, 0] }],
    [0.6, { head: [0, -0.5, 0], spine: [0, -0.24, 0], shR: [-0.85, 0, 0.5], elR: [-1.95, 0, 0], shL: [0.08, 0, -0.14], elL: [-0.3, 0, 0] }],
    [0.68, { shR: [-0.95, 0, 0.56], elR: [-1.8, 0, 0], shL: [-0.55, 0, -0.3], elL: [-1.8, 0, 0] }],
    [0.76, { head: [0.18, -0.5, 0], shR: [-0.85, 0, 0.5], elR: [-1.95, 0, 0] }],
    [0.84, { head: [0, -0.4, 0], shL: [-0.2, 0, -0.2], elL: [-0.9, 0, 0] }],
    [0.95, { shR: [0, 0, 0.1], elR: [-0.2, 0, 0], shL: [0.08, 0, -0.14], elL: [-0.3, 0, 0], head: [0.03, 0.42, 0], spine: [0, 0.12, 0] }],
  ]);
  m.pos(J.hips, (_, u) => [0, 0.96 + 0.035 * bump(u, 0.68, 0.035), 0], 120);
  await m.save();
}

// ── AI automation: types, sets the agent off, and watches loose paper come back as a tidy system
async function avatarAutomation() {
  const m = new Model('avatar-automation', 10);
  const J = buildAvatar(m, m.root, [-0.2, 0, -0.1], 0.22);
  const desk = m.group('desk', m.root, [0.05, 0, 0.36]);
  m.mesh(new THREE.BoxGeometry(1.7, 0.05, 0.56), flat(0x3a3027, { roughness: 0.5 }), desk, [0, 1.07, 0]);
  for (const x of [-0.78, 0.78]) m.mesh(new THREE.BoxGeometry(0.05, 1.05, 0.5), metal(C.steel), desk, [x, 0.525, 0]);
  const lap = m.group('laptop', desk, [-0.24, 1.1, -0.02]);
  m.mesh(new THREE.BoxGeometry(0.44, 0.02, 0.3), metal(C.steel), lap);
  const lid = new THREE.BoxGeometry(0.44, 0.3, 0.014); lid.translate(0, 0.15, 0);
  const screen = m.group('screen', lap, [0, 0.01, 0.15], [0.35, 0, 0]);
  m.mesh(lid, metal(C.steel), screen);
  m.mesh(new THREE.PlaneGeometry(0.4, 0.26), glow(C.mint, 0.55), screen, [0, 0.15, -0.008], [0, Math.PI, 0]);
  const orb = m.group('orb', m.root, [0.72, 1.86, 0.3]);
  const coreMesh = m.mesh(new THREE.IcosahedronGeometry(0.16, 0), mat(C.cobalt, { flatShading: true, metalness: 0.6, roughness: 0.2, emissive: C.cobalt, emissiveIntensity: 0.6 }), orb);
  const ringA = m.mesh(new THREE.TorusGeometry(0.26, 0.008, 6, 48), metal(C.cream), orb, null, [1.1, 0, 0]);
  const ringB = m.mesh(new THREE.TorusGeometry(0.31, 0.006, 6, 48), glow(C.mint, 1), orb, null, [0.4, 0.6, 0]);
  m.rot(coreMesh, (_, u) => [u * TAU * 2, u * TAU * 3, 0], 96);
  m.rot(ringA, (_, u) => [1.1, u * TAU * 2, 0], 96); m.rot(ringB, (_, u) => [0.4 + u * TAU, 0.6, u * TAU * 2], 96);
  const T0 = 0.38, STEP = 0.09;                                            // four sheets go in, four blocks come out
  m.scl(orb, (_, u) => 1 + 0.3 * [0, 1, 2, 3].reduce((a, k) => a + bump(u, T0 + 0.14 + k * STEP, 0.022), 0) + 0.04 * s(u * TAU * 4), 160);
  m.pos(orb, (_, u) => [0.72, 1.86 + 0.04 * s(u * TAU * 2), 0.3], 64);
  const pile = [-0.62, 1.1, 0.38], bez = (a, b2, c2, k) => a.map((v, i) => (1 - k) ** 2 * v + 2 * (1 - k) * k * b2[i] + k * k * c2[i]);
  for (let k = 0; k < 4; k++) {
    const sheet = m.mesh(new THREE.BoxGeometry(0.26, 0.006, 0.34), flat(k % 2 ? 0xe2dccf : 0xcfc8b8, { roughness: 0.9 }), m.root);
    const rest = [pile[0] + (k % 2 ? 0.02 : -0.015), pile[1] + k * 0.012, pile[2]], a = T0 + k * STEP, e = a + 0.14;
    m.pos(sheet, (_, u) => (u < a || u > 0.9 ? rest : bez(rest, [0.0, 2.25, 0.45], [0.72, 1.86, 0.3], seg(u, a, e))), 160);
    m.rot(sheet, (_, u) => { const q = seg(u, a, e); return u > 0.9 ? [0, k * 0.2, 0] : [q * 2.4, k * 0.2 + q * 3, q * 1.3]; }, 160);
    m.scl(sheet, (_, u) => Math.max(0.001, u > 0.9 ? seg(u, 0.955, 0.99) : 1 - seg(u, e - 0.03, e)), 160);
    const cube = m.mesh(new THREE.BoxGeometry(0.13, 0.13, 0.13), mat([C.teal, C.cobalt, C.saffron, C.mint][k], { roughness: 0.3, metalness: 0.2 }), m.root);
    const slot = [0.52 + (k % 2) * 0.16, 1.16 + Math.floor(k / 2) * 0.14, 0.42], c0 = e - 0.02, c1 = e + 0.12;
    m.pos(cube, (_, u) => bez([0.72, 1.86, 0.3], [0.95, 1.7, 0.5], slot, seg(u, c0, c1)), 160);
    m.scl(cube, (_, u) => Math.max(0.001, seg(u, c0, c0 + 0.05) * (1 - seg(u, 0.92, 0.95))), 160);
    m.rot(cube, (_, u) => [0, (1 - seg(u, c0, c1)) * 3, 0], 160);
  }
  const typing = (u) => (u < 0.3 || u > 0.94 ? 1 : u > 0.5 && u < 0.8 ? 0 : 0);
  const TYPE = { shR: [-0.25, 0, -0.26], elR: [-1.15, 0, 0], shL: [-0.25, 0, 0.26], elL: [-1.15, 0, 0], head: [0.3, 0, 0], spine: [0.08, 0, 0] };
  animatePoses(m, J, [
    [0.00, TYPE],
    [0.3, TYPE],
    [0.37, { shR: [-1.75, 0, 0.62], elR: [-0.35, 0, 0], head: [-0.22, 0.42, 0], spine: [0, 0.1, 0] }],
    [0.46, { shR: [-1.75, 0, 0.62] }],
    [0.54, { shR: [-0.3, 0, 0.2], elR: [-0.9, 0, 0], shL: [-0.2, 0, 0.1], elL: [-0.9, 0, 0], head: [-0.2, 0.46, 0] }],
    [0.7, { head: [-0.05, 0.5, 0.06] }],
    [0.78, { head: [0.12, 0.42, 0] }],
    [0.84, { shR: [-0.8, 0, 0.5], elR: [-1.9, 0, 0], shL: [-0.8, 0, -0.5], elL: [-1.9, 0, 0], head: [-0.1, 0, 0], spine: [-0.05, 0, 0] }],
    [0.89, { shR: [-0.95, 0, 0.55], shL: [-0.95, 0, -0.55], head: [0.15, 0, 0] }],
    [0.96, TYPE],
  ], (name, u) => {
    if (!typing(u)) return null;
    if (name === 'elR') return [0.07 * s(u * TAU * 46), 0, 0];
    if (name === 'elL') return [0.07 * s(u * TAU * 46 + 2.2), 0, 0];
    if (name === 'shR') return [0, 0, 0.04 * s(u * TAU * 9)];
    if (name === 'shL') return [0, 0, 0.04 * s(u * TAU * 9 + 1.4)];
    return null;
  });
  await m.save();
}

// ── Product design & UX: draws a curve on the canvas, lays down a palette, steps back to judge it
async function avatarDesign() {
  const m = new Model('avatar-design', 10);
  const J = buildAvatar(m, m.root, AV_AT, AV_ROT);
  const b = board(m, m.root, 1.12, 0.9, C.cream);
  m.mesh(new THREE.CylinderGeometry(0.012, 0.01, 0.24, 8), flat(C.saffron), J.handR, [0, -0.07, 0.07], [-0.9, 0, 0]);   // stylus
  m.mesh(new THREE.ConeGeometry(0.012, 0.04, 8), flat(C.ink), J.handR, [0, -0.156, 0.18], [Math.PI - 0.9, 0, 0]);
  const cv = new THREE.CubicBezierCurve3(new THREE.Vector3(-0.38, -0.12, Z), new THREE.Vector3(-0.2, 0.42, Z), new THREE.Vector3(0.06, -0.4, Z), new THREE.Vector3(0.38, 0.22, Z));
  const N = 22, D0 = 0.1, D1 = 0.46;
  for (let i = 0; i < N; i++) {
    const a = cv.getPoint(i / N), q = cv.getPoint((i + 1) / N), p = a.clone().lerp(q, 0.5);
    const piece = m.mesh(new THREE.CylinderGeometry(0.016, 0.016, a.distanceTo(q) * 1.08, 8), flat(C.magenta, { roughness: 0.4 }), b, [p.x, p.y, p.z + 0.008]);
    piece.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), q.clone().sub(a).normalize());
    const at = D0 + (i / N) * (D1 - D0);
    m.scl(piece, (_, u) => Math.max(0.001, seg(u, at, at + 0.03) * (1 - seg(u, 0.93, 0.97))), 160);
  }
  const anchors = [[-0.38, -0.12], [0.38, 0.22]], handles = [[-0.2, 0.42], [0.06, -0.4]];
  anchors.forEach(([x, y], i) => {                                          // the pen tool's handles appear once the curve is down
    const hx = handles[i][0], hy = handles[i][1], len = Math.hypot(hx - x, hy - y);
    const g = m.group(`handle${i}`, b, [x, y, Z + 0.012]);
    m.mesh(new THREE.BoxGeometry(0.05, 0.05, 0.012), flat(C.ink), g);
    const arm = m.mesh(new THREE.BoxGeometry(0.006, len, 0.004), flat(C.ink), g, [(hx - x) / 2, (hy - y) / 2, 0]);
    arm.rotation.z = Math.atan2(hy - y, hx - x) - Math.PI / 2;
    m.mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.012, 16), flat(C.cobalt), g, [hx - x, hy - y, 0], [Math.PI / 2, 0, 0]);
    m.scl(g, (_, u) => Math.max(0.001, seg(u, 0.47 + i * 0.03, 0.52 + i * 0.03) * (1 - seg(u, 0.93, 0.97))), 160);
  });
  [C.saffron, C.teal, C.vermilion].forEach((col, i) => {
    const sw = m.mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.012, 24), flat(col, { roughness: 0.4 }), b, [-0.36 + i * 0.16, -0.34, Z + 0.004], [Math.PI / 2, 0, 0]);
    const at = 0.58 + i * 0.05;
    m.scl(sw, (_, u) => Math.max(0.001, (seg(u, at, at + 0.035) + 0.35 * bump(u, at + 0.035, 0.02)) * (1 - seg(u, 0.93, 0.97))), 160);
  });
  const REST = { shR: [-0.25, 0, 0.12], elR: [-0.9, 0, 0], shL: [0.08, 0, -0.14], elL: [-0.3, 0, 0], head: [0.03, 0.45, 0], spine: [0, 0.14, 0] };
  animatePoses(m, J, [
    [0.00, REST],
    [0.1, { shR: [-0.98, 0, 0.14], elR: [-0.4, 0, 0] }],
    [0.2, { shR: [-1.5, 0, 0.26], elR: [-0.2, 0, 0], head: [-0.06, 0.5, 0] }],
    [0.32, { shR: [-0.95, 0, 0.44], elR: [-0.42, 0, 0], head: [0.1, 0.52, 0] }],
    [0.46, { shR: [-1.36, 0, 0.72], elR: [-0.2, 0, 0], head: [0, 0.56, 0], spine: [0, 0.22, 0] }],
    [0.52, { shR: [-1.1, 0, 0.5], elR: [-0.7, 0, 0] }],
    [0.58, { shR: [-0.84, 0, 0.2], elR: [-0.45, 0, 0], head: [0.16, 0.48, 0] }],
    [0.63, { shR: [-0.84, 0, 0.34] }],
    [0.68, { shR: [-0.84, 0, 0.48] }],
    [0.76, { shR: [-0.2, 0, 0.14], elR: [-0.7, 0, 0], shL: [-0.85, 0, 0.42], elL: [-2.15, 0, 0], head: [0.04, 0.5, 0.2], spine: [-0.07, 0.1, 0] }],
    [0.86, { head: [0.04, 0.5, -0.12] }],
    [0.9, { head: [0.2, 0.46, 0] }],
    [0.96, REST],
  ]);
  m.pos(J.root, (_, u) => [AV_AT[0] - 0.09 * seg(u, 0.7, 0.78) * (1 - seg(u, 0.9, 0.97)), 0, -0.06 * seg(u, 0.7, 0.78) * (1 - seg(u, 0.9, 0.97))], 120);
  await m.save();
}

for (const build of [avatarStrategy, avatarDelivery, avatarAutomation, avatarDesign,bird, core, gears, compass, rocket, pen, hospital, cap, wrench, pin, vinyl, access, chart, globe, code, book, plane, tree]) {
  await build();
}
