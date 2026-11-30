// The logo leaks into the page: paint runs out of its light half to the right,
// and code spills out of its dark half to the left. Drawn on a small 2D canvas behind the mark.
const PAINT = ['#ff5a3c', '#ffb22e', '#22cdb8', '#6f93ff', '#f0559b', '#f3ede2'];
const CODE = ['#4dff9a', '#4dff9a', '#4dff9a', '#4dff9a', '#ffb22e', '#f3ede2', '#6f93ff'];
const GLYPHS = '01{}<>/=;()[]$#+*01ux7 ';
const R = 26, CW = 6.4, CH = 9.2;                       // logo radius and one code cell, in logo units (the mark is 52 wide)

export function setupLogoLeak(hooks, reduced) {
  const host = document.querySelector('#yy'); if (!host) return;
  const cv = document.createElement('canvas'); cv.className = 'yy__leak'; cv.setAttribute('aria-hidden', 'true'); host.prepend(cv);
  const g = cv.getContext('2d'); if (!g) return;
  const rnd = (a = 1, b = 0) => b + Math.random() * (a - b), pick = (s) => s[Math.floor(Math.random() * s.length)];
  const cell = () => ({ ch: pick(GLYPHS), col: pick(CODE), th: Math.random() });   // th: how far out this cell survives

  // code: five rows of cells that crawl out of the left rim, each to its own changing length
  const rows = [-2, -1, 0, 1, 2].map((r) => ({
    y: r * CH, edge: -Math.sqrt(R * R - (r * CH) ** 2) + 3, cells: Array.from({ length: 22 }, cell),
    step: rnd(0.22, 0.1), acc: 0, phase: rnd(6.28), speed: rnd(1.1, 0.45), max: rnd(17, 9),
  }));
  const strays = [];                                     // single cells that break off a row's tip
  // paint: tongues that swell out of the right rim and sag, shedding a drop each time they peak
  const tongues = [-19, -13, -7, -2, 4, 9, 15, 20].map((y, i) => ({
    y, x0: Math.sqrt(R * R - y * y) - 3, col: PAINT[(i * 2 + (i > 3)) % 5], w: i % 2 ? rnd(3.4, 1.8) : rnd(7, 4.4), max: i % 2 ? rnd(58, 30) : rnd(40, 16),
    speed: rnd(0.95, 0.4), phase: rnd(6.28), droop: rnd(13, 3), rising: true,
  }));
  const drops = [];
  let t = 0, nextFleck = 0, nextStray = 0;

  const rowLen = (row) => row.max * (0.4 + 0.6 * (0.5 + 0.5 * Math.sin(t * row.speed + row.phase)));
  const tongueTip = (k, p = 1) => {
    const s = 0.5 + 0.5 * Math.sin(t * k.speed + k.phase), L = k.max * (0.28 + 0.72 * s);
    return { s, L, x: k.x0 + (L + 3) * p, y: k.y + k.droop * p * p * (L / k.max) + Math.sin(p * 5 + t * 1.3 + k.phase) * 0.7 * p };
  };

  const step = (dt) => {
    t += dt;
    for (const row of rows) {
      row.acc += dt;
      while (row.acc > row.step) { row.acc -= row.step; row.cells.pop(); row.cells.unshift(cell()); }
    }
    if (t > nextStray) {
      nextStray = t + rnd(0.7, 0.22); const row = pick(rows);
      strays.push({ row, k: Math.floor(rowLen(row)) + 1, ...cell(), age: 0, life: rnd(1.7, 0.8), acc: 0 });
    }
    for (let i = strays.length - 1; i >= 0; i--) {
      const s = strays[i]; s.age += dt; s.acc += dt;
      if (s.acc > 0.13) { s.acc = 0; s.k++; if (Math.random() < 0.3) s.ch = pick(GLYPHS); }
      if (s.age > s.life) strays.splice(i, 1);
    }
    for (const k of tongues) {
      const rising = Math.cos(t * k.speed + k.phase) > 0;
      if (k.rising && !rising) { const tip = tongueTip(k); drops.push({ x: tip.x, y: tip.y, vx: rnd(18, 7), vy: rnd(7, 1), r: rnd(2.5, 1.5), col: k.col, age: 0, life: rnd(2.3, 1.3), gy: 24 }); }
      k.rising = rising;
    }
    if (t > nextFleck) {
      nextFleck = t + rnd(0.22, 0.07); const a = rnd(1.15, -1.15);
      drops.push({ x: Math.cos(a) * (R - 1), y: Math.sin(a) * (R - 1), vx: rnd(46, 14), vy: rnd(8, -9), r: rnd(1, 0.35) + Math.random() ** 4 * 2.2, col: pick(PAINT), age: 0, life: rnd(2.6, 1.1), gy: 9 });
    }
    for (let i = drops.length - 1; i >= 0; i--) {
      const d = drops[i]; d.age += dt; d.vy += d.gy * dt; d.vx *= 1 - 0.5 * dt; d.x += d.vx * dt; d.y += d.vy * dt;
      if (d.age > d.life) drops.splice(i, 1);
    }
  };

  let k = 1;                                             // canvas pixels per logo unit
  const size = () => {
    const w = cv.clientWidth, h = cv.clientHeight, dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); k = (host.offsetWidth / (R * 2)) * dpr;
  };
  const drawCell = (x, y, c, a) => {
    if (a <= 0.01) return;
    g.globalAlpha = a * 0.94; g.fillStyle = '#0b0d10'; g.fillRect(x - 0.15, y - CH / 2 - 0.15, CW + 0.3, CH + 0.3);   // the dark it brings with it
    if (c.ch !== ' ') { g.globalAlpha = a; g.fillStyle = c.col; g.fillText(c.ch, x + CW / 2, y + 0.4); }
  };
  const draw = () => {
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height);
    g.setTransform(k, 0, 0, k, cv.width / 2, cv.height / 2);
    g.font = '700 7.4px "JetBrains Mono Variable", ui-monospace, monospace'; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (const row of rows) {
      const len = rowLen(row);
      for (let i = 0; i < len; i++) { const c = row.cells[i], d = (1 - i / len) * 1.7; if (d > c.th) drawCell(row.edge - (i + 1) * CW, row.y, c, Math.min(1, (d - c.th) * 6)); }   // solid near the rim, scattered cells further out
    }
    for (const s of strays) drawCell(s.row.edge - (s.k + 1) * CW, s.row.y, s, s.age > s.life - 0.12 ? 0 : 1);
    for (const tg of tongues) {
      const { s, L } = tongueTip(tg), n = Math.ceil((L + 3) / 0.7);
      g.globalAlpha = 0.95; g.fillStyle = tg.col; g.beginPath();
      for (let i = 0; i <= n; i++) {
        const p = i / n, q = tongueTip(tg, p), r = ((tg.w / 2) * (1 - p) ** 0.6 + 0.5) * (0.78 + 0.3 * Math.sin(p * 11 + tg.phase * 3 - t * 0.9));   // thick and thin, as paint runs
        g.moveTo(q.x + r, q.y); g.arc(q.x, q.y, r, 0, 6.2832);
      }
      const tip = tongueTip(tg), bead = 1.1 + 1.3 * s;                     // the bead that is about to fall
      g.moveTo(tip.x + bead, tip.y + bead * 0.4); g.arc(tip.x, tip.y + bead * 0.4, bead, 0, 6.2832); g.fill();
    }
    for (const d of drops) {
      const a = Math.min(1, d.age / 0.12) * (1 - (d.age / d.life) ** 2), r = d.r * (1 - 0.45 * (d.age / d.life));
      g.globalAlpha = a; g.fillStyle = d.col; g.beginPath();
      g.arc(d.x, d.y, r, 0, 6.2832); g.arc(d.x - d.vx * 0.05, d.y - d.vy * 0.05, r * 0.7, 0, 6.2832); g.fill();   // a short tail
    }
    g.globalAlpha = 1;
  };

  size(); addEventListener('resize', () => { size(); draw(); });
  for (let i = 0; i < 120; i++) step(1 / 30);            // start mid-flow, not from an empty rim
  draw(); document.fonts?.ready.then(draw);
  if (reduced) return;                                   // a still frame is enough
  let last = performance.now();
  hooks.push(() => {
    const now = performance.now(), dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (document.body.classList.contains('nav-hidden')) return;
    step(dt); draw();
  });
}
