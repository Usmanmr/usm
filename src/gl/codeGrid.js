import * as THREE from 'three';

// The coder half of the portrait is a grid of characters. This simulates people
// typing real code into that grid: type, pause, backspace, retype, glitch, continue.
const SNIPPETS = [
  `import { Agent, tool } from "@xumax/automation";`,
  `const legacy = await audit(org.workflows, { sources: ["paper", "whatsapp", "excel"] });`,
  `/* replace manual registers with one live system */`,
  `export async function migrate(workflow: Workflow): Promise<System> { const plan = await agent.design(workflow); return deploy(plan, { env: "production" }); }`,
  `const hims = new System({ modules: ["OPD", "IPD", "wards", "OT", "pharmacy"], db: postgres });`,
  `if (attendance < 0.75) notify(student, { via: "whatsapp", rule: "PM&DC" });`,
  `router.post("/work-orders", async (req, res) => { const job = await route(req.body, heads[req.body.area]); res.json(job); });`,
  `/* turnaround: -40% */`,
  `def summarize(report): return llm.complete(prompt=build_prompt(report), model="claude", max_tokens=1024)`,
  `select ward, count(*) filter (where occupied) as beds from rooms group by ward;`,
  `const cto = { strategy: roadmap(), delivery: sprint.plan(team), build: () => ship(product) };`,
  `for (const campus of campuses) await sync(campus, { tenant: campus.id, rbac: true });`,
  `type Role = "admin" | "faculty" | "student"; interface Access { role: Role; scope: Campus[] }`,
  `n8n.workflow("complaint-routing").on("new", escalate).after("48h", notifyHead);`,
  `/* design is how it works on day one */`,
  `const ui = await stitch.generate(brief).then(figma.refine).then(react.build);`,
  `while (!done) { plan(); code(); test(); deploy(); done = review.passes(); }`,
  `try { await release(build, { tests: "green" }); } catch (err) { rollback(err); throw err; }`,
  `const match = workers.filter(w => w.verified && distance(w, hirer) < 5).sort(byRating);`,
  `update tickets set status = 'closed', closed_at = now() where id = $1 returning *;`,
  `export const pipeline = [extract, classify, draft, review, publish].map(step => withRetry(step, 3));`,
  `class MaxWorkManager extends Platform { assign(job: Job) { return this.heads[job.trade].queue(job); } }`,
  `const eta = estimate(scope) * 0.6; /* AI-first build */`,
  `await Promise.all(institutions.map(i => transform(i, { from: "manual", to: "ai-native" })));`,
  `lambda row: clean(row) if row.valid else flag(row, reason="missing CNIC")`,
  `const report = await gemini.generate({ data: occupancy.daily(), format: "summary" });`,
];
const KEYWORDS = new Set('const let var await async function return if else for of in new import from export class extends try catch throw def while type interface select where insert into values update set true false null None with as lambda and or not group by filter returning then'.split(' '));

function tokenize(text) {
  const cls = new Uint8Array(text.length);
  const re = /(\/\*.*?\*\/)|("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|`[^`]*`)|(\b\d[\w.]*)|([A-Za-z_$][\w$]*)|([{}()[\];,.<>=+\-*/!&|?:%]+)/g;
  let m;
  while ((m = re.exec(text))) {
    let k = 0;
    if (m[1]) k = 4; else if (m[2]) k = 2; else if (m[3]) k = 3;
    else if (m[4]) k = KEYWORDS.has(m[4]) ? 1 : /^[A-Z]/.test(m[4]) ? 7 : text[re.lastIndex] === '(' ? 5 : 0;
    else if (m[5]) k = 6;
    cls.fill(k, m.index, re.lastIndex);
  }
  return cls;
}

const STREAM = SNIPPETS.join(' ') + ' ';
const STREAM_CLS = tokenize(STREAM);
const rand = (a, b) => a + Math.random() * (b - a);
const irand = (a, b) => Math.floor(rand(a, b));

export class CodeGrid {
  constructor() {
    this.cols = 0; this.rows = 0;
    this.texture = new THREE.DataTexture(new Uint8Array(4), 1, 1, THREE.RGBAFormat);
    this.focus = { c0: 0, c1: 1, r0: 0, r1: 1 };
    this.typists = []; this.glitches = [];
  }

  resize(cols, rows) {
    if (cols === this.cols && rows === this.rows) return;
    this.cols = cols; this.rows = rows;
    const n = cols * rows;
    this.char = new Uint8Array(n).fill(32);
    this.cls = new Uint8Array(n);
    this.flash = new Float32Array(n);
    this.cursor = new Uint8Array(n);
    this.offset = new Int32Array(rows);
    for (let r = 0; r < rows; r++) this.offset[r] = irand(0, STREAM.length);
    this.fill = new Float32Array(rows);            // intro: per-row typed-in progress
    this.fillDelay = Float32Array.from({ length: rows }, () => rand(0, 0.9));
    this.fillSpeed = Float32Array.from({ length: rows }, () => rand(0.9, 2.2) * cols);
    this.introDone = false;
    this.data = new Uint8Array(n * 4);
    this.texture.dispose();
    this.texture = new THREE.DataTexture(this.data, cols, rows, THREE.RGBAFormat);
    this.texture.minFilter = this.texture.magFilter = THREE.NearestFilter;
    this.texture.flipY = false;
    this.typists = Array.from({ length: Math.max(6, Math.round(rows / 4)) }, () => this.spawnTypist(true));
    this.glitches = [];
  }

  put(r, c, streamIdx) {
    const i = r * this.cols + c;
    const k = ((streamIdx % STREAM.length) + STREAM.length) % STREAM.length;
    this.char[i] = STREAM.charCodeAt(k); this.cls[i] = STREAM_CLS[k]; this.flash[i] = 1;
  }

  spawnTypist(first = false) {
    const f = this.focus, inFocus = Math.random() < 0.72;
    const len = irand(10, 46);
    const row = inFocus ? irand(f.r0, f.r1) : irand(0, this.rows);
    const start = Math.max(0, Math.min(this.cols - len, inFocus ? irand(f.c0, f.c1) : irand(0, this.cols)));
    return {
      row: Math.max(0, Math.min(this.rows - 1, row)), start, len, col: start + len,
      mode: 'wait', timer: first ? rand(1.6, 5) : rand(0.2, 2.4), src: irand(0, STREAM.length),
      speed: rand(28, 80), typo: Math.random() < 0.35 ? irand(3, len - 2) : -1,
    };
  }

  // Scramble a few rectangles of cells for a moment.
  glitch(strength = 1) {
    const f = this.focus, count = Math.round(rand(3, 7) * strength);
    for (let i = 0; i < count; i++) {
      const w = irand(6, 34), h = irand(1, 4);
      this.glitches.push({ c: irand(f.c0 - 6, f.c1 - w / 2), r: irand(f.r0, f.r1), w, h, ttl: rand(0.12, 0.42) });
    }
  }

  update(dt) {
    const { cols, rows } = this;
    if (!cols) return;
    // intro: every row types itself in
    if (!this.introDone) {
      let done = true;
      for (let r = 0; r < rows; r++) {
        if ((this.fillDelay[r] -= dt) > 0) { done = false; continue; }
        const before = Math.floor(this.fill[r]);
        this.fill[r] = Math.min(cols, this.fill[r] + this.fillSpeed[r] * dt);
        const after = Math.floor(this.fill[r]);
        for (let c = before; c < after; c++) this.put(r, c, this.offset[r] + c);
        if (after < cols) done = false;
      }
      this.introDone = done;
    }

    this.cursor.fill(0);
    for (let t = 0; t < this.typists.length; t++) {
      const ty = this.typists[t];
      ty.timer -= dt;
      if (ty.mode === 'wait') {
        if (ty.timer <= 0) { ty.mode = 'erase'; ty.acc = 0; }
      } else if (ty.mode === 'erase') {
        ty.acc += dt * ty.speed * 2.4;
        while (ty.acc >= 1 && ty.col > ty.start) {
          ty.acc--; ty.col--;
          const i = ty.row * cols + ty.col; this.char[i] = 32; this.flash[i] = 0.4;
        }
        if (ty.col <= ty.start) { ty.mode = 'type'; ty.acc = 0; ty.timer = rand(0.1, 0.5); }
      } else if (ty.mode === 'type' && ty.timer <= 0) {
        ty.acc += dt * ty.speed;
        while (ty.acc >= 1 && ty.col < ty.start + ty.len) {
          ty.acc--;
          const n = ty.col - ty.start;
          if (n === ty.typo) { // fat-finger a character, notice, fix it
            const i = ty.row * cols + ty.col;
            this.char[i] = irand(97, 122); this.cls[i] = 8; this.flash[i] = 1;
            ty.col++; ty.typo = -2; ty.timer = rand(0.25, 0.5); ty.acc = 0; break;
          }
          if (ty.typo === -2) { ty.col--; ty.typo = -1; }
          this.put(ty.row, ty.col, ty.src + (ty.col - ty.start)); ty.col++;
          if (Math.random() < 0.06) { ty.timer = rand(0.08, 0.35); ty.acc = 0; break; }
        }
        if (ty.col >= ty.start + ty.len && ty.typo !== -2) this.typists[t] = this.spawnTypist();
      }
      if (ty.col < cols) this.cursor[ty.row * cols + Math.max(0, ty.col)] = 1;
    }

    const d = this.data, n = cols * rows, decay = Math.exp(-dt * 3.2);
    for (let i = 0; i < n; i++) {
      const j = i * 4; this.flash[i] *= decay;
      d[j] = this.char[i]; d[j + 1] = this.cls[i]; d[j + 2] = this.flash[i] * 255; d[j + 3] = this.cursor[i] ? 255 : 0;
    }
    for (let g = this.glitches.length - 1; g >= 0; g--) {
      const gl = this.glitches[g];
      if ((gl.ttl -= dt) <= 0) { this.glitches.splice(g, 1); continue; }
      for (let r = Math.max(0, gl.r); r < Math.min(rows, gl.r + gl.h); r++) {
        for (let c = Math.max(0, gl.c); c < Math.min(cols, gl.c + gl.w); c++) {
          const j = (r * cols + c) * 4;
          d[j] = irand(33, 126); d[j + 1] = 8; d[j + 2] = 200; d[j + 3] = 128;
        }
      }
    }
    this.texture.needsUpdate = true;
  }
}

// 16×6 atlas of ASCII 32..127 in the site's mono face.
export function makeGlyphAtlas(font = '"JetBrains Mono Variable", ui-monospace, Menlo, monospace') {
  const cw = 48, ch = 80, canvas = document.createElement('canvas');
  canvas.width = cw * 16; canvas.height = ch * 6;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = `800 64px ${font}`;
  for (let i = 0; i < 96; i++) {
    ctx.fillText(String.fromCharCode(32 + i), (i % 16) * cw + cw / 2, Math.floor(i / 16) * ch + ch / 2 + 3);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace; tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = 4;
  return tex;
}
