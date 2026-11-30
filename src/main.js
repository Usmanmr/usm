import '@fontsource-variable/bricolage-grotesque';
import '@fontsource-variable/jetbrains-mono';
import '@fontsource-variable/inter';
import '@fontsource-variable/fraunces/wght.css';
import '@fontsource-variable/fraunces/full-italic.css';
import '@fontsource/instrument-serif/400.css';
import '@fontsource/instrument-serif/400-italic.css';
import './style.css';

import * as THREE from 'three';
import Lenis from 'lenis';
import { Stage } from './gl/stage.js';
import { HeroView } from './gl/hero.js';
import { loadModel } from './gl/icons.js';
import { DuoIconView } from './gl/duoIcon.js';
import { DuoFigureView } from './gl/duoFigure.js';
import { TransformView, BackdropView } from './gl/transform.js';
import { SkillOrbitView, SKILL_GLYPHS } from './gl/skills.js';
import * as data from './data.js';
import { setupLogoLeak } from './leak.js';

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const html = (strings, ...v) => strings.reduce((a, s, i) => a + s + (v[i] ?? ''), '');
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const BASE = import.meta.env.BASE_URL;

// ───────────────────────── content ─────────────────────────
function renderContent() {
  const tick = ['CTO', 'AI automation', 'IT project management', 'Digital transformation', 'Product design', 'Full-stack engineering', 'Legacy to AI-native'];
  $('#ticker').innerHTML = [...tick, ...tick, ...tick, ...tick].map((t) => `<span>${t}</span>`).join('');

  // legend marks come from the same paths the particles settle into
  const mark = (g) => [
    ...(g.stroke ?? []).map((d) => `<path d="${d}"/>`), ...(g.thin ?? []).map((d) => `<path d="${d}" stroke-width="0.9"/>`),
    ...(g.fill ?? []).map((d) => `<path d="${d}" class="solid"/>`), ...(g.dots ?? []).map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" class="solid"/>`),
  ].join('');
  const glyph = Object.fromEntries(Object.entries(SKILL_GLYPHS).map(([k, g]) => [k, mark(g)]));
  $('#skillLegend').innerHTML = data.skillRings.map((r, i) => html`
    <li class="skill" data-i="${i}" style="--accent:${r.accent}; --i:${i}">
      <svg viewBox="0 0 30 30" aria-hidden="true">${glyph[r.key]}</svg>
      <div><b>${r.label}</b><span>${r.note}</span></div>
    </li>`).join('');

  $('#stats').innerHTML = data.stats.map((s, i) => html`
    <div class="stat" data-reveal style="--d:${(i % 3) * 0.08}s">
      <div class="stat__value" data-count="${s.value}" data-prefix="${s.prefix ?? ''}" data-suffix="${s.suffix}">${s.prefix ?? ''}0${s.suffix}</div>
      <p class="stat__label">${s.label}</p>
    </div>`).join('');

  $('#beforeList').innerHTML = data.before.map((b) => `<li>${b}</li>`).join('');
  $('#afterList').innerHTML = data.after.map((b) => `<li>${b}</li>`).join('');
  $('#steps').innerHTML = data.steps.map((s) => html`
    <div class="step"><span class="step__n">STEP ${s.n} / 04</span><h3 class="step__title">${s.title}</h3><p class="step__body">${s.body}</p></div>`).join('');

  $('#rolesGrid').innerHTML = data.roles.map((r, i) => html`
    <article class="card role" data-accent="${r.accent}" data-hover data-reveal style="--d:${(i % 2) * 0.1}s">
      <div class="role__stage"><div class="icon3d" data-figure="${r.figure}"></div></div>
      <div class="role__copy">
        <span class="kicker">${r.kicker}</span>
        <h3>${r.title}</h3>
        <p>${r.body}</p>
        <ul>${r.points.map((p) => `<li>${p}</li>`).join('')}</ul>
      </div>
    </article>`).join('');

  // MWM → mWm: the house style for the Max apps, with the middle letter picked out in the card's colour
  const appCode = (c) => `${c[0].toLowerCase()}<b>${c[1].toUpperCase()}</b>${c[2].toLowerCase()}`;
  // each app brings its own colour: pick the button text that reads on it, and lift the deep ones a little for small type
  const lum = (hex) => { const [r, g, b] = [1, 3, 5].map((k) => parseInt(hex.slice(k, k + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const appColors = ([main, deep]) => { const l = lum(main); return `--accent:${main}; --accent-deep:${deep}; --on-accent:${l > 0.2 ? '#07090c' : '#fff'}; --ink:${l > 0.2 ? main : `color-mix(in srgb, ${main} 68%, #fff)`}`; };
  $('#projects').innerHTML = data.projects.map((p, i) => html`
    <article class="card project" data-hover data-tilt data-reveal style="${appColors(p.color)}; --d:${((i + 1) % 2) * 0.1}s">
      <div>
        ${p.status ? `<span class="project__status">${p.status}</span>` : ''}
        <h3 aria-label="${p.code}, ${p.full}">${appCode(p.code)}</h3>
        <p class="project__full">${p.full}</p>
      </div>
      <div class="icon3d" data-model="${p.model}"></div>
      <p class="project__body">${p.body.replace(/\bm([A-Z])([a-z])\b/g, '<span class="mname">m$1$2</span>')}</p>
      <div class="chips">
        ${p.tags.map((t) => `<span class="chip">${t}</span>`).join('')}
      </div>
      <a class="project__cta" href="${p.url}" target="_blank" rel="noopener" aria-label="Visit the ${p.full} landing page">Visit ${appCode(p.code).replace(/<\/?b>/g, '')}<i aria-hidden="true">↗</i></a>
    </article>`).join('');

  $('#timeline').innerHTML = data.experience.map((j) => html`
    <li class="job" data-reveal>
      <span class="job__years">${j.years}</span>
      <div><h3 class="job__role">${j.role}</h3><p class="job__org"><b>${j.org}</b> · ${j.place}</p></div>
      <p class="job__body">${j.body}</p>
    </li>`).join('');

  const initials = (n) => n.split(/[\s·-]+|(?<=[a-z])(?=[A-Z])/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('');
  $('#clientsGrid').innerHTML = data.clients.map((c, i) => html`
    <li class="client" data-reveal style="--d:${(i % 7) * 0.05}s">
      <div class="client__plate client__plate--${c.plate}" data-tilt>
        ${c.logo ? `<img src="${BASE}logos/${c.logo}" alt="${c.name} logo" loading="lazy" />` : `<span class="client__mono" aria-hidden="true">${initials(c.name)}</span>`}
      </div>
      <p class="client__name">${c.name}</p>
      <p class="client__country">${c.country}</p>
    </li>`).join('');
  $('#launches').innerHTML = data.launches.map((l) => html`
    <div class="launch" data-reveal><h3>${l.name}</h3><span class="launch__place">${l.place}</span><p>${l.body}</p><span class="launch__result">${l.result}</span></div>`).join('');

  $('#stackGrid').innerHTML = data.stack.map((g, i) => html`
    <article class="card" data-accent="${g.accent}" data-tilt data-reveal style="--d:${(i % 3) * 0.08}s">
      <h3>${g.title}</h3><div class="chips">${g.items.map((s) => `<span class="chip">${s}</span>`).join('')}</div>
    </article>`).join('');

  const row = (e) => `<li data-reveal><span>${e.year}</span><div><h4>${e.title}</h4><p>${e.org}</p></div></li>`;
  $('#eduList').innerHTML = data.education.map(row).join('');
  $('#teachList').innerHTML = data.teaching.map(row).join('');

  const c = data.contact;
  $('#mailBtn').href = `mailto:${c.email}`;
  $('#liBtn').href = `https://${c.linkedin}`;
  $('#siteBtn').href = `https://${c.site}`;
  $('#contactMeta').innerHTML = html`
    <div><dt>Email</dt><dd><a href="mailto:${c.email}">${c.email}</a></dd></div>
    <div><dt>Phone / WhatsApp</dt><dd><a href="tel:${c.phone.replace(/\s/g, '')}">${c.phone}</a></dd></div>
    <div><dt>LinkedIn</dt><dd><a href="https://${c.linkedin}" target="_blank" rel="noopener">${c.linkedin}</a></dd></div>
    <div><dt>Based in</dt><dd>Faisalabad, Pakistan · remote worldwide</dd></div>`;
  $('#year').textContent = new Date().getFullYear();
}

// ───────────────────────── page interactions ─────────────────────────
function setupReveal() {
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      e.target.classList.add('is-in'); io.unobserve(e.target);
      for (const el of [e.target, ...$$('[data-count]', e.target)]) if (el.dataset.count) countUp(el);
    }
  }, { threshold: 0.14, rootMargin: '0px 0px -6% 0px' });
  $$('[data-reveal]').forEach((el) => io.observe(el));
}
function countUp(el) {
  const to = +el.dataset.count, t0 = performance.now(), dur = reduced ? 1 : 1500;
  const step = (now) => {
    const k = clamp((now - t0) / dur), e = 1 - (1 - k) ** 4;
    el.textContent = `${el.dataset.prefix}${Math.round(to * e)}${el.dataset.suffix}`;
    if (k < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
function setupTilt() {
  if (matchMedia('(hover: none)').matches) return;
  $$('[data-tilt]').forEach((el) => {
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      el.style.setProperty('--ry', `${(x - 0.5) * 7}deg`); el.style.setProperty('--rx', `${(0.5 - y) * 7}deg`);
      el.style.setProperty('--mx', `${x * 100}%`); el.style.setProperty('--my', `${y * 100}%`);
    });
    el.addEventListener('pointerleave', () => { el.style.setProperty('--ry', '0deg'); el.style.setProperty('--rx', '0deg'); });
  });
  $$('[data-magnetic]').forEach((el) => {
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect();
      el.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * 0.28}px, ${(e.clientY - r.top - r.height / 2) * 0.4}px)`;
    });
    el.addEventListener('pointerleave', () => { el.style.transform = ''; });
  });
}
function setupCursor(stage, hooks) {
  const el = $('#cursor'); let x = -100, y = -100;
  hooks.push(() => {
    x += (stage.pointer.x - x) * 0.3; y += (stage.pointer.y - y) * 0.3;
    el.style.transform = `translate3d(${x}px, ${y}px, 0)`;
  });
  document.addEventListener('pointerover', (e) => el.classList.toggle('is-link', !!e.target.closest('a, button, [data-hover], .hero__word, .skill')));
  document.addEventListener('pointerdown', () => el.classList.add('is-down'));
  document.addEventListener('pointerup', () => el.classList.remove('is-down'));
}
function setupNav(lenis) {
  let last = 0;
  lenis.on('scroll', ({ scroll }) => {
    document.body.classList.toggle('nav-hidden', scroll > last && scroll > innerHeight * 0.6); last = scroll;
  });
  $$('a[href^="#"]').forEach((a) => a.addEventListener('click', (e) => {
    const target = $(a.getAttribute('href')); if (!target) return;
    e.preventDefault(); lenis.scrollTo(target, { duration: 1.4 });
  }));
  const links = new Map($$('.nav__links a').map((a) => [a.getAttribute('href').slice(1), a]));
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) links.get(e.target.id)?.classList.toggle('is-active', e.isIntersecting);
  }, { rootMargin: '-45% 0px -45% 0px' });
  links.forEach((_, id) => { const s = document.getElementById(id); if (s) io.observe(s); });
}
function setupHeroText(hero) {
  const el = $('#hero');
  const set = (side) => { el.classList.toggle('is-designer', side === 'designer'); el.classList.toggle('is-coder', side === 'coder'); hero?.setHover(side); };
  $$('.hero__side').forEach((s) => {
    const side = s.dataset.side;
    s.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') set(side); });
    s.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') set(null); });
    s.addEventListener('click', () => { if (matchMedia('(hover: none)').matches) set(el.classList.contains(`is-${side}`) ? null : side); });
  });
  el.addEventListener('pointermove', () => el.classList.add('is-touched'), { once: true });
  el.addEventListener('pointerdown', (e) => { if (!e.target.closest('a, .hero__side')) hero?.wink(); });
}
// The coder title types itself; the designer title is painted in with a loaded brush,
// then wiped away and repainted as another word for the same half.
function setupTyping() {
  if (reduced) return;
  $$('.type').forEach((el, i) => {
    const words = el.dataset.words.split(','); let w = 0, n = 0, dir = 1;
    el.textContent = '';
    const tick = () => {
      const word = words[w];
      n += dir; el.textContent = word.slice(0, n);
      let delay = dir > 0 ? 70 + Math.random() * 100 : 46;
      if (dir > 0 && n === word.length) { dir = -1; delay = w === 0 ? 5600 : 2400; }
      else if (dir < 0 && n === 0) { dir = 1; w = (w + 1) % words.length; delay = 420; }
      setTimeout(tick, delay);
    };
    setTimeout(tick, 1400 + i * 900);
  });
}
async function setupPaintWord() {
  const svg = $('#paintword'); if (!svg) return;
  const text = $('.pw-text', svg), strokeIn = $('.pw-in', svg), strokeOut = $('.pw-out', svg), swash = $('.pw-swash', svg);
  const words = svg.dataset.words.split(','), pigments = ['#ff5a3c', '#22cdb8', '#ffb22e', '#f0559b', '#3b6bff'];
  await document.fonts.load('italic 800 96px "Fraunces Variable"');
  // one size for every word, so the longest still fits the box
  let widest = 0; for (const w of words) { text.textContent = w; widest = Math.max(widest, text.getComputedTextLength()); }
  if (widest > 0) text.style.fontSize = `${Math.min(104, (96 * 408) / widest)}px`;
  text.textContent = words[0];
  if (reduced) return;
  const draw = (el, from, to, duration) =>
    el.animate([{ strokeDashoffset: from }, { strokeDashoffset: to }], { duration, easing: 'cubic-bezier(.5,0,.2,1)', fill: 'forwards' }).finished;
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const reset = (el, v) => { el.getAnimations().forEach((a) => a.cancel()); el.style.strokeDashoffset = v; };
  for (let i = 0; ; i++) {
    text.textContent = words[i % words.length];
    swash.setAttribute('stroke', pigments[i % pigments.length]);
    reset(strokeIn, 1); reset(swash, 1); reset(strokeOut, 1);
    await draw(swash, 1, 0, 520);                 // a stroke of colour first
    await draw(strokeIn, 1, 0, 1150);             // then the word, in three passes of the brush
    await wait(i % words.length === 0 ? 5200 : 2600);
    await draw(strokeOut, 1, 0, 620);             // one wide pass wipes it away
    await wait(260);
  }
}
// About headline. The design sentence arrives word by word, like lettering being set;
// the code sentence is typed out; then "slide deck" gets struck through.
function setupPunch() {
  const h = $('#punch'); if (!h) return;
  const design = $('.punch__line--design', h), code = $('.punch__line--code', h);
  let n = 0;
  const wrapWords = (node) => {
    for (const child of [...node.childNodes]) {
      if (child.nodeType === 3) {
        const frag = document.createDocumentFragment();
        for (const part of child.textContent.split(/(\s+)/)) {
          if (!part) continue;
          if (/^\s+$/.test(part)) { frag.append(' '); continue; }
          const sp = document.createElement('span'); sp.className = 'w'; sp.style.setProperty('--n', n++); sp.textContent = part; frag.append(sp);
        }
        child.replaceWith(frag);
      } else if (child.tagName === 'EM') { child.classList.add('w'); child.style.setProperty('--n', n++); }
    }
  };
  const chars = [];
  const wrapChars = (node) => {
    for (const child of [...node.childNodes]) {
      if (child.nodeType === 3) {
        const frag = document.createDocumentFragment();
        for (const ch of child.textContent) { const sp = document.createElement('span'); sp.className = 'c'; sp.textContent = ch; chars.push(sp); frag.append(sp); }
        child.replaceWith(frag);
      } else if (child.classList?.contains('punch__caret')) { /* stays put at the end */ }
      else { child.classList.add('c'); chars.push(child); }
    }
  };
  wrapWords(design); wrapChars(code);
  if (reduced) { h.classList.add('is-in', 'is-struck'); chars.forEach((c) => c.classList.add('is-on')); return; }
  const io = new IntersectionObserver(([e]) => {
    if (!e.isIntersecting) return; io.disconnect();
    h.classList.add('is-in');
    setTimeout(() => {
      h.classList.add('is-typing'); let i = 0;
      const type = () => {
        if (i >= chars.length) { h.classList.add('is-struck'); return; }
        chars[i++].classList.add('is-on');
        setTimeout(type, 16 + Math.random() * 38);
      };
      type();
    }, n * 55 + 500);
  }, { threshold: 0.4 });
  io.observe(h);
}
function setupSkills(view) {
  const items = $$('#skillLegend .skill');
  const mark = (i) => items.forEach((li, k) => li.classList.toggle('is-on', k === i));
  if (!view) return;
  view.onFocus = mark;
  items.forEach((li, i) => {
    li.addEventListener('pointerenter', () => view.setFocus(i));
    li.addEventListener('pointerleave', () => { view.held = false; view.autoT = 4; });
    li.addEventListener('click', () => view.setFocus(i));
  });
}
function setupTransform(view, hooks) {
  const section = $('#transform'), before = $$('#beforeList li'), after = $$('#afterList li'), steps = $$('#steps .step'), meter = $('#meter');
  let shown = -1;
  hooks.push(() => {
    const r = section.getBoundingClientRect();
    const p = clamp(-r.top / Math.max(1, r.height - innerHeight));
    if (view) view.progress = p;
    if (Math.abs(p - shown) < 0.002) return; shown = p;
    meter.style.transform = `scaleX(${p})`;
    before.forEach((li, i) => li.classList.toggle('is-off', p > 0.12 + i * 0.13));
    after.forEach((li, i) => li.classList.toggle('is-on', p > 0.22 + i * 0.14));
    const idx = Math.min(steps.length - 1, Math.floor(p * steps.length * 0.999));
    steps.forEach((s, i) => s.classList.toggle('is-on', i === idx));
  });
}

// ───────────────────────── boot ─────────────────────────
async function boot() {
  renderContent();
  // Lenis runs on its own animation frame, so scrolling keeps working whatever the 3D layer is doing.
  // (It is created before the renderer starts, so each frame it still updates the scroll first.)
  const lenis = new Lenis({ autoRaf: true, lerp: reduced ? 1 : 0.11, smoothWheel: !reduced });
  const hooks = [];
  const bar = $('#loaderBar'); let loaded = 0, total = 1;
  const track = (p) => { total++; return p.then((v) => { loaded++; bar.style.width = `${(loaded / total) * 100}%`; return v; }); };

  let stage = null, hero = null, transformView = null, skillView = null;
  try {
    stage = new Stage($('#gl'));
  } catch (err) {
    console.warn('WebGL unavailable, showing the static page.', err);
    document.documentElement.classList.add('no-webgl');
  }

  if (stage) {
    const tl = new THREE.TextureLoader();
    const tex = async (url) => {
      const t = await tl.loadAsync(BASE + url);
      t.colorSpace = THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
      t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 8; return t;
    };
    const iconEls = $$('.icon3d');
    const [photo, mask, landmarks, birdGltf] = await Promise.all([
      track(tex('img/portrait.jpg')), track(tex('img/mask.png')),
      track(fetch(`${BASE}img/landmarks.json`).then((r) => r.json())), track(loadModel('bird')),
      track(document.fonts.load('800 48px "JetBrains Mono Variable"')), track(document.fonts.load('800 48px "Bricolage Grotesque Variable"')),
    ]);

    stage.add(new BackdropView($('#backdrop')));
    hero = stage.add(new HeroView($('#hero'), { photo, mask, maskImage: mask.image, landmarks, birdGltf }));
    transformView = stage.add(new TransformView($('#transformStage'), stage.env));
    skillView = stage.add(new SkillOrbitView($('#skillStage'), data.skillRings));
    // every icon is 2D now: a drawn mark, or for the role cards an animated figure
    for (const el of iconEls) stage.add(el.dataset.figure ? new DuoFigureView(el, el.dataset.figure) : new DuoIconView(el, el.dataset.model));

    lenis.on('scroll', ({ scroll, velocity }) => { stage.scroll.y = scroll; stage.scroll.v = velocity * 60; });
    stage.beforeFrame = () => { stage.scroll.v *= 0.9; for (const h of hooks) h(); };
    stage.start();
    setupCursor(stage, hooks);
  } else {
    const raf = () => { for (const h of hooks) h(); requestAnimationFrame(raf); };
    requestAnimationFrame(raf);
  }

  setupTransform(transformView, hooks);
  setupLogoLeak(hooks, reduced);
  setupReveal(); setupTilt(); setupNav(lenis); setupHeroText(hero); setupSkills(skillView); setupPunch();
  bar.style.width = '100%';
  setTimeout(() => { $('#loader').classList.add('is-done'); hero?.start(); setupTyping(); setupPaintWord(); }, 350);
  if (import.meta.env.DEV) window.__site = { stage, hero, lenis };
}

boot();
