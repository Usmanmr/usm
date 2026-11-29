import * as THREE from 'three';
import { DuoIconView } from './duoIcon.js';

const TAU = Math.PI * 2;
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const ease = (x) => (x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2);
const seg = (u, a, b) => ease(clamp01((u - a) / (b - a)));                 // eased 0→1 across [a, b]
const bump = (u, at, w) => Math.exp(-(((u - at) / w) ** 2));
const lerp = (a, b, k) => a + (b - a) * k;

// ── the abstract figure ──────────────────────────────────────────────────────────
// A pictogram person in a 100×100 box: round head, shouldered torso, two legs, and two arms that
// reach for whatever point they are given. `hand` positions are targets; the arm bends at an elbow.
const HEAD = 8.6;
function person(c, x, y, handL, handR) {
  c.beginPath(); c.arc(x, y, HEAD, 0, TAU); c.fill();
  c.beginPath(); c.moveTo(x - 10.5, y + 38); c.lineTo(x - 10.5, y + 21); c.quadraticCurveTo(x - 10.5, y + 11.5, x, y + 11.5);
  c.quadraticCurveTo(x + 10.5, y + 11.5, x + 10.5, y + 21); c.lineTo(x + 10.5, y + 38); c.closePath(); c.fill();
  c.lineWidth = 7.2; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(x + s * 5, y + 36); c.lineTo(x + s * 6.6, y + 61); c.stroke(); }
  c.lineWidth = 5.6;
  [[-1, handL], [1, handR]].forEach(([s, h]) => {
    const sx = x + s * 9.6, sy = y + 16, mx = (sx + h[0]) / 2, my = (sy + h[1]) / 2;
    let nx = -(h[1] - sy), ny = h[0] - sx; const len = Math.hypot(nx, ny) || 1; nx /= len; ny /= len;
    const bend = Math.max(0, 23 - len) * 0.42 * s;                           // the closer the hand, the more the elbow sticks out
    c.beginPath(); c.moveTo(sx, sy); c.quadraticCurveTo(mx + nx * bend, my + ny * bend + 1.5, h[0], h[1]); c.stroke();
    c.beginPath(); c.arc(h[0], h[1], 3.3, 0, TAU); c.fill();
  });
}
// his glasses: the one detail every version of the figure keeps
function glasses(c, x, y) {
  c.lineWidth = 1.05;
  for (const s of [-1, 1]) { c.beginPath(); c.roundRect(x + s * 3.7 - 2.7, y - 2.3, 5.4, 4, 1.3); c.stroke(); }
  c.beginPath(); c.moveTo(x - 0.9, y - 0.6); c.lineTo(x + 0.9, y - 0.6); c.stroke();
}
// reach toward a target, but only as far as an arm goes
function reach(x, y, s, tx, ty, max = 23) {
  const sx = x + s * 9.6, sy = y + 16, dx = tx - sx, dy = ty - sy, d = Math.hypot(dx, dy) || 1, k = Math.min(1, max / d);
  return [sx + dx * k, sy + dy * k];
}

// Each scene draws twice into the same canvas: F() for the silhouette, then D() for the inner line work.
const FIGURES = {
  // CTO & strategy: he points the way along a route of milestones to a flag
  strategy(c, t, F, D) {
    const u = (t * 0.16) % 1, X = 44, Y = 23;
    const stops = [[68, 66], [80, 45], [89, 24]];
    const aim = seg(u, 0.05, 0.2) + seg(u, 0.3, 0.45) + seg(u, 0.55, 0.7) - 3 * seg(u, 0.9, 1);   // 0…3 and back
    const path = [[56, 62], ...stops], i = Math.min(2, Math.floor(aim)), k = aim - i;      // where his hand is pointing right now
    const target = [lerp(path[i][0], path[i + 1][0], k), lerp(path[i][1], path[i + 1][1], k)];
    F();
    c.lineWidth = 3; c.beginPath(); c.moveTo(58, 84); c.quadraticCurveTo(64, 72, 68, 66); c.quadraticCurveTo(75, 52, 80, 45); c.quadraticCurveTo(86, 34, 89, 24); c.stroke();
    stops.forEach(([x, y], n) => { c.beginPath(); c.arc(x, y, 4.2 + 2.4 * bump(aim, n + 1, 0.22), 0, TAU); c.fill(); });
    const flag = seg(aim, 2.6, 3);                                           // the flag goes up when he reaches the last one
    c.lineWidth = 2.2; c.beginPath(); c.moveTo(89, 24); c.lineTo(89, 24 - 15 * flag); c.stroke();
    c.beginPath(); c.moveTo(89, 9 + 15 * (1 - flag)); c.lineTo(89 + 10 * flag, 12.5 + 15 * (1 - flag) + Math.sin(t * 5) * 0.9); c.lineTo(89, 16 + 15 * (1 - flag)); c.closePath(); c.fill();
    [[6, 58, 20], [6, 67, 14], [6, 76, 17]].forEach(([x, y, w], n) => { c.beginPath(); c.roundRect(x, y, w * (0.55 + 0.45 * seg(aim, n * 0.9, n * 0.9 + 0.8)), 5, 2); c.fill(); });   // the plan, lane by lane
    person(c, X, Y, [X - 14, Y + 33], reach(X, Y, 1, target[0], target[1]));
    D(); glasses(c, X, Y);
    c.lineWidth = 1.6; c.setLineDash([2.5, 3]); c.lineDashOffset = -t * 7;
    c.beginPath(); c.moveTo(X + 9.6, Y + 16); c.lineTo(target[0], target[1]); c.stroke(); c.setLineDash([]);
    stops.forEach(([x, y], n) => { if (aim > n + 0.9) { c.beginPath(); c.arc(x, y, 1.7, 0, TAU); c.fill(); } });
  },

  // IT project management: he lifts a card from "to do", carries it overhead and sets it on "done"
  delivery(c, t, F, D) {
    const u = (t * 0.2) % 1, X = 50, Y = 25;
    const go = seg(u, 0.08, 0.62), a = Math.PI * (1 - go), cx = 50 + Math.cos(a) * 37, cy = 56 - Math.sin(a) * 47;
    const show = seg(u, 0, 0.06) * (1 - seg(u, 0.84, 0.92)), done = seg(u, 0.6, 0.68) * (1 - seg(u, 0.9, 0.97));
    const lifted = seg(u, 0.1, 0.2) * (1 - seg(u, 0.56, 0.64));
    F();
    [[4, 66], [4, 77], [4, 88]].forEach(([x, y]) => { c.beginPath(); c.roundRect(x, y, 19, 8, 2); c.fill(); });
    [[77, 77], [77, 88]].forEach(([x, y]) => { c.beginPath(); c.roundRect(x, y, 19, 8, 2); c.fill(); });
    c.save(); c.translate(cx, cy); c.rotate((go - 0.5) * 0.7 * Math.sin(go * Math.PI)); c.scale(show, show);
    c.beginPath(); c.roundRect(-9.5, -4.5, 19, 9, 2.2); c.fill(); c.restore();
    const pop = done * (1 + 0.25 * bump(u, 0.7, 0.03));                                    // the tick over "done"
    c.save(); c.translate(87, 58); c.scale(pop, pop); c.lineWidth = 4.2;
    c.beginPath(); c.moveTo(-7, 1); c.lineTo(-2, 6); c.lineTo(7, -6); c.stroke(); c.restore();
    const rest = [[X - 14, Y + 35], [X + 14, Y + 35]];
    const hl = reach(X, Y, -1, cx - 6, cy + 4), hr = reach(X, Y, 1, cx + 6, cy + 4);
    person(c, X, Y, [lerp(rest[0][0], hl[0], lifted), lerp(rest[0][1], hl[1], lifted)], [lerp(rest[1][0], hr[0], lifted), lerp(rest[1][1], hr[1], lifted)]);
    D(); glasses(c, X, Y);
    c.lineWidth = 1.4;
    [[4, 66], [4, 77], [4, 88], [77, 77], [77, 88]].forEach(([x, y]) => { c.beginPath(); c.moveTo(x + 3, y + 3); c.lineTo(x + 13, y + 3); c.moveTo(x + 3, y + 5.6); c.lineTo(x + 9, y + 5.6); c.stroke(); });
    c.save(); c.translate(cx, cy); c.scale(show, show); c.beginPath(); c.moveTo(-6, -1.4); c.lineTo(4, -1.4); c.moveTo(-6, 1.4); c.lineTo(0, 1.4); c.stroke(); c.restore();
  },

  // AI automation: loose pages go in on one side, a gear turns, and neat blocks come out the other
  automation(c, t, F, D) {
    const X = 50, Y = 24, u = (t * 0.17) % 1;
    F();
    for (let n = 0; n < 4; n++) {                                            // loose pages drifting in from the left
      const p = (u + n / 4) % 1, x = lerp(4, 30, ease(p)), y = 30 + n * 9 + Math.sin(t * 1.6 + n * 2) * 2.4 - 18 * Math.sin(p * Math.PI) * 0.3;
      c.save(); c.translate(x, y); c.rotate(Math.sin(t * 1.1 + n * 1.7) * 0.6 * (1 - p)); const s = Math.sin(p * Math.PI) ** 0.5;
      c.scale(s, s); c.beginPath(); c.roundRect(-5, -6.5, 10, 13, 1.5); c.fill(); c.restore();
    }
    const gear = (gx, gy, r, teeth, rot) => {
      c.beginPath();
      for (let k = 0; k < teeth * 4; k++) { const a = rot + (k / (teeth * 4)) * TAU, rr = k % 4 < 2 ? r : r * 0.76; c.lineTo(gx + Math.cos(a) * rr, gy + Math.sin(a) * rr); }
      c.closePath(); c.fill();
    };
    gear(81, 22, 12, 8, t * 0.9); gear(93.5, 40, 6.5, 6, -t * 1.5 + 0.4);
    for (let n = 0; n < 6; n++) {                                            // …and the tidy result on the right
      const p = clamp01(((u * 6 - n + 6) % 6) / 1.2), col = n % 3, row = Math.floor(n / 3), s = 0.72 + 0.28 * Math.sin(clamp01(p) * Math.PI);
      c.save(); c.translate(71 + col * 9.5, 66 + row * 9.5); c.scale(s, s); c.beginPath(); c.roundRect(-3.8, -3.8, 7.6, 7.6, 1.4); c.fill(); c.restore();
    }
    c.lineWidth = 4.6; c.beginPath(); c.moveTo(35, 63.5); c.lineTo(65, 63.5); c.stroke();          // desk edge with a laptop on it
    const tap = (s) => Math.max(0, Math.sin(t * 13 + s * 1.9)) * 1.6;
    person(c, X, Y, [X - 8, Y + 34 - tap(-1)], [X + 8, Y + 34 - tap(1)]);
    F(); c.fillStyle = '#000'; c.beginPath(); c.arc(81, 22, 4.2, 0, TAU); c.fill(); c.beginPath(); c.arc(93.5, 40, 2.2, 0, TAU); c.fill();
    D(); glasses(c, X, Y);
    c.lineWidth = 1.5; c.beginPath(); c.roundRect(X - 10, Y + 22, 20, 12.5, 1.6); c.stroke();     // laptop lid
    c.beginPath(); c.moveTo(X - 13, Y + 37); c.lineTo(X + 13, Y + 37); c.stroke();
    c.setLineDash([1.6, 3.4]); c.lineDashOffset = -t * 9;                                          // work flowing overhead, left to right
    c.beginPath(); c.moveTo(22, 30); c.quadraticCurveTo(48, -6, 72, 16); c.stroke(); c.setLineDash([]);
  },

  // Product design: he draws one long curve with a pen, and the pen tool's handles follow
  design(c, t, F, D) {
    const X = 50, Y = 24, u = (t * 0.15) % 1, k = seg(u, 0.06, 0.66) * (1 - seg(u, 0.92, 1));
    const P = [[7, 86], [24, 34], [62, 100], [93, 44]];
    const at = (s) => { const m = 1 - s; return [m * m * m * P[0][0] + 3 * m * m * s * P[1][0] + 3 * m * s * s * P[2][0] + s * s * s * P[3][0], m * m * m * P[0][1] + 3 * m * m * s * P[1][1] + 3 * m * s * s * P[2][1] + s * s * s * P[3][1]]; };
    const curve = (w) => { c.lineWidth = w; c.beginPath(); for (let s = 0; s <= k + 1e-4; s += 0.02) { const p = at(Math.min(s, k)); s === 0 ? c.moveTo(p[0], p[1]) : c.lineTo(p[0], p[1]); } c.stroke(); };
    const tip = at(k), hand = reach(X, Y, 1, tip[0], tip[1] - 3, 25);
    F();
    if (k > 0.01) curve(4.4);
    c.beginPath(); c.rect(P[0][0] - 3.4, P[0][1] - 3.4, 6.8, 6.8); c.fill();
    const fin = seg(u, 0.66, 0.74) * (1 - seg(u, 0.92, 1));
    c.save(); c.translate(P[3][0], P[3][1]); c.scale(fin, fin); c.beginPath(); c.rect(-3.4, -3.4, 6.8, 6.8); c.fill(); c.restore();
    c.beginPath(); c.ellipse(25, 57, 10.5, 7.6, -0.25, 0, TAU); c.fill();                         // palette in the other hand
    c.lineWidth = 2.6; c.beginPath(); c.moveTo(hand[0], hand[1]); c.lineTo(tip[0], tip[1]); c.stroke();   // the pen
    person(c, X, Y, [33, 56], hand);
    F(); c.fillStyle = '#000'; c.beginPath(); c.arc(21.5, 59.5, 2.3, 0, TAU); c.fill();
    D(); glasses(c, X, Y);
    if (k > 0.01) curve(1.5);
    [[27, 53.5], [31.5, 57.5], [24, 55.5]].forEach(([x, y]) => { c.beginPath(); c.arc(x, y, 1.5, 0, TAU); c.fill(); });
    const hk = seg(u, 0.7, 0.8) * (1 - seg(u, 0.92, 1));                                          // handles appear once the curve is down
    c.lineWidth = 1.1; c.globalAlpha = hk;
    c.beginPath(); c.moveTo(P[0][0], P[0][1]); c.lineTo(P[1][0], P[1][1]); c.moveTo(P[3][0], P[3][1]); c.lineTo(P[2][0], P[2][1] - 14); c.stroke();
    c.beginPath(); c.arc(P[1][0], P[1][1], 2.4, 0, TAU); c.fill(); c.beginPath(); c.arc(P[2][0], P[2][1] - 14, 2.4, 0, TAU); c.fill(); c.globalAlpha = 1;
  },
};

function draw(c, scene, t) {
  const N = c.canvas.width;
  c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; c.setLineDash([]);
  c.fillStyle = '#000'; c.fillRect(0, 0, N, N);
  c.setTransform(N / 100, 0, 0, N / 100, 0, 0); c.lineCap = c.lineJoin = 'round';
  const F = () => { c.globalCompositeOperation = 'source-over'; c.fillStyle = c.strokeStyle = '#f00'; };   // silhouette → red channel
  const D = () => { c.globalCompositeOperation = 'lighter'; c.fillStyle = c.strokeStyle = '#0f0'; };       // line work → green channel
  scene(c, t, F, D);
}

// A role, acted out by an abstract 2D figure and rendered exactly like the project icons:
// painted left of the seam, typed in code right of it. The figure is redrawn every frame into
// the mask the icon shader reads, so the paint and the code both move with him.
export class DuoFigureView extends DuoIconView {
  constructor(el, name) {
    super(el, 'code');
    this.sceneFn = FIGURES[name] ?? FIGURES.strategy;
    const cv = document.createElement('canvas'); cv.width = cv.height = 256;
    this.ctx = cv.getContext('2d');
    this.tex = new THREE.CanvasTexture(cv);
    this.tex.colorSpace = THREE.NoColorSpace; this.tex.generateMipmaps = true; this.tex.minFilter = THREE.LinearMipmapLinearFilter;
    this.uniforms.uMask.value.dispose(); this.uniforms.uMask.value = this.tex;
    this.uniforms.uMipSoft.value = 1;                                        // soft edges come from the texture's mip levels
    this.offset = Math.random() * 4;
    draw(this.ctx, this.sceneFn, this.offset);
  }

  update(dt, t, rect) {
    super.update(dt, t, rect);
    this.figT = (this.figT ?? this.offset) + dt * (1 + this.hover * 0.6);        // a little quicker while the card is hovered
    draw(this.ctx, this.sceneFn, this.figT);
    this.tex.needsUpdate = true;
  }
}
