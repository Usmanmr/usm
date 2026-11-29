import * as THREE from 'three';
import { makeGlyphAtlas } from './codeGrid.js';

const TAU = Math.PI * 2;
const P = (d) => new Path2D(d);

// Each icon is drawn once as a bold silhouette (f) plus its inner line work (d), in a 100×100 box.
const GLYPHS = {
  hospital(f, d) {
    f.beginPath(); f.roundRect(35, 9, 30, 82, 8); f.roundRect(9, 35, 82, 30, 8); f.fill();
    d.lineWidth = 5; d.stroke(P('M14 50 L34 50 L41 35 L50 67 L58 41 L63 50 L86 50'));
  },
  cap(f, d) {
    f.fill(P('M50 19 L95 40 L50 61 L5 40 Z')); f.fill(P('M24 53 L24 69 Q50 88 76 69 L76 53 L50 66 Z'));
    f.lineWidth = 4; f.stroke(P('M89 43 L89 66')); f.beginPath(); f.arc(89, 71, 5.5, 0, TAU); f.fill();
    d.lineWidth = 3.5; d.stroke(P('M26 41 L50 52 L74 41'));
  },
  wrench(f, d) {
    f.lineWidth = 18; f.stroke(P('M27 73 L60 40')); f.beginPath(); f.arc(67, 33, 22, 0, TAU); f.fill();
    f.globalCompositeOperation = 'destination-out';
    f.save(); f.translate(67, 33); f.rotate(-Math.PI / 4); f.fillRect(3, -8, 32, 16); f.restore();
    f.beginPath(); f.arc(27, 73, 4.5, 0, TAU); f.fill(); f.globalCompositeOperation = 'source-over';
    d.lineWidth = 3; d.stroke(P('M38 62 L53 47'));
  },
  pin(f, d) {
    f.fill(P('M50 94 C44 84 19 60 19 40 A31 31 0 1 1 81 40 C81 60 56 84 50 94 Z'));
    f.globalCompositeOperation = 'destination-out'; f.beginPath(); f.arc(50, 40, 12, 0, TAU); f.fill(); f.globalCompositeOperation = 'source-over';
    d.lineWidth = 4; d.beginPath(); d.arc(50, 40, 21, -2.5, -1.0); d.stroke();
  },
  vinyl(f, d) {
    f.beginPath(); f.arc(50, 50, 43, 0, TAU); f.fill();
    f.globalCompositeOperation = 'destination-out'; f.beginPath(); f.arc(50, 50, 4.5, 0, TAU); f.fill(); f.globalCompositeOperation = 'source-over';
    d.lineWidth = 2.4; for (const r of [24, 30, 36]) { d.beginPath(); d.arc(50, 50, r, 0.35, 2.6); d.stroke(); d.beginPath(); d.arc(50, 50, r, 3.5, 5.75); d.stroke(); }
    d.lineWidth = 7; d.beginPath(); d.arc(50, 50, 12, 0, TAU); d.stroke();
  },
  tree(f, d) {
    f.lineWidth = 5;
    for (const s of ['M38 21 L62 21', 'M50 21 L50 44', 'M22 44 L78 44', 'M22 44 L22 62', 'M50 44 L50 62', 'M78 44 L78 62', 'M22 62 L14 85', 'M22 62 L31 85', 'M78 62 L69 85', 'M78 62 L86 85']) f.stroke(P(s));
    for (const [x, y, r] of [[38, 21, 10.5], [62, 21, 10.5], [22, 62, 9.5], [50, 62, 9.5], [78, 62, 9.5], [14, 87, 6.5], [31, 87, 6.5], [69, 87, 6.5], [86, 87, 6.5]]) { f.beginPath(); f.arc(x, y, r, 0, TAU); f.fill(); }
    for (const [x, y] of [[38, 21], [62, 21], [22, 62], [50, 62], [78, 62]]) { d.beginPath(); d.arc(x, y, 3.6, 0, TAU); d.fill(); }
  },
  access(f) {
    f.lineWidth = 7; f.beginPath(); f.arc(50, 50, 41, 0, TAU); f.stroke();
    f.beginPath(); f.arc(50, 27, 8.5, 0, TAU); f.fill();
    f.lineWidth = 8; f.stroke(P('M27 43 L73 43')); f.stroke(P('M50 61 L38 83')); f.stroke(P('M50 61 L62 83'));
    f.lineWidth = 9.5; f.stroke(P('M50 43 L50 61'));
  },
  chart(f, d) {
    f.beginPath(); f.roundRect(12, 60, 18, 28, 3); f.roundRect(37, 46, 18, 42, 3); f.roundRect(62, 32, 18, 56, 3); f.fill(); f.fillRect(7, 90, 86, 4.5);
    f.lineWidth = 6; f.stroke(P('M9 43 L31 28 L49 37 L80 11')); f.fill(P('M69 7 L91 3 L86 25 Z'));
    d.lineWidth = 3; d.stroke(P('M21 67 L21 83')); d.stroke(P('M46 53 L46 83')); d.stroke(P('M71 39 L71 83'));
  },
  globe(f, d) {
    f.beginPath(); f.arc(50, 50, 43, 0, TAU); f.fill();
    d.lineWidth = 3.6; d.beginPath(); d.ellipse(50, 50, 18, 43, 0, 0, TAU); d.stroke();
    d.stroke(P('M7 50 L93 50')); d.stroke(P('M15 28 Q50 38 85 28')); d.stroke(P('M15 72 Q50 62 85 72'));
  },
  code(f) {
    f.lineWidth = 11.5; f.stroke(P('M36 23 L11 50 L36 77')); f.stroke(P('M64 23 L89 50 L64 77'));
    f.lineWidth = 9.5; f.stroke(P('M58 13 L42 87'));
  },
  book(f, d) {
    f.fill(P('M50 25 C40 16 22 16 7 21 L7 81 C22 76 40 76 50 85 Z')); f.fill(P('M50 25 C60 16 78 16 93 21 L93 81 C78 76 60 76 50 85 Z'));
    d.lineWidth = 3.6; d.stroke(P('M50 26 L50 84')); d.lineWidth = 2.6;
    for (const y of [36, 48, 60]) { d.stroke(P(`M15 ${y} C25 ${y - 4} 35 ${y - 3} 43 ${y + 2}`)); d.stroke(P(`M85 ${y} C75 ${y - 4} 65 ${y - 3} 57 ${y + 2}`)); }
  },
  vehicle(f, d) {
    f.fill(P('M7 63 L7 47 Q7 40 14 40 L24 40 L33 24 Q35 20 40 20 L66 20 Q71 20 73 24 L82 40 L88 42 Q93 43 93 49 L93 63 Q93 67 89 67 L11 67 Q7 67 7 63 Z'));
    for (const x of [28, 72]) { f.beginPath(); f.arc(x, 69, 11.5, 0, TAU); f.fill(); d.beginPath(); d.arc(x, 69, 4.2, 0, TAU); d.fill(); }
    d.fill(P('M30 40 L38 27 L50 27 L50 40 Z')); d.fill(P('M55 27 L66 27 L74 40 L55 40 Z'));
    d.lineWidth = 3; d.stroke(P('M10 52 L90 52'));
  },
  order(f, d) {
    f.fill(P('M50 9 L90 29 L90 71 L50 92 L10 71 L10 29 Z'));
    d.lineWidth = 3.8; d.stroke(P('M11 30 L50 49 L89 30')); d.stroke(P('M50 49 L50 91')); d.stroke(P('M30 19 L70 39 L70 53'));
  },
  calendar(f, d) {
    f.beginPath(); f.roundRect(11, 18, 78, 72, 10); f.fill();
    f.lineWidth = 7; f.stroke(P('M31 9 L31 27')); f.stroke(P('M69 9 L69 27'));
    d.lineWidth = 3.8; d.stroke(P('M12 39 L88 39')); d.lineWidth = 6.5; d.stroke(P('M33 63 L45 75 L68 51'));
  },
  plane(f, d) {
    f.fill(P('M5 46 L95 7 L64 93 L46 60 Z')); f.fill(P('M46 60 L47 82 L59 68 Z'));
    d.lineWidth = 3.6; d.stroke(P('M93 9 L46 60'));
  },
};

// R = silhouette, G = line work, B = a soft (blurred) silhouette used for edges and shading.
function makeMask(name) {
  const N = 256, layer = () => {
    const cv = document.createElement('canvas'); cv.width = cv.height = N;
    const ctx = cv.getContext('2d', { willReadFrequently: true });
    ctx.scale(N / 100, N / 100); ctx.lineCap = ctx.lineJoin = 'round'; ctx.fillStyle = ctx.strokeStyle = '#fff';
    return ctx;
  };
  const f = layer(), d = layer(); (GLYPHS[name] ?? GLYPHS.code)(f, d);
  const soft = document.createElement('canvas'); soft.width = soft.height = N;
  const sctx = soft.getContext('2d', { willReadFrequently: true }); sctx.filter = 'blur(9px)'; sctx.drawImage(f.canvas, 0, 0);
  const a = f.getImageData(0, 0, N, N).data, b = d.getImageData(0, 0, N, N).data, c = sctx.getImageData(0, 0, N, N).data;
  const out = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {                    // rows flipped: texture v runs upward
    const i = (y * N + x) * 4, o = ((N - 1 - y) * N + x) * 4;
    out[o] = a[i + 3]; out[o + 1] = b[i + 3]; out[o + 2] = c[i + 3]; out[o + 3] = 255;
  }
  const tex = new THREE.DataTexture(out, N, N, THREE.RGBAFormat);
  tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.needsUpdate = true;
  return tex;
}

let ATLAS = null;
const VERT = /* glsl */ `void main() { gl_Position = vec4(position.xy, 0., 1.); }`;
const FRAG = /* glsl */ `
precision highp float;
uniform sampler2D uMask, uAtlas;
uniform vec2 uCenter, uLean;
uniform float uSize, uTime, uDpr, uSplit, uSeed, uShow, uHover, uGlitch, uMipSoft;
const vec3 INK = vec3(.066, .07, .086), PAPER = vec3(.953, .929, .882);

float hash21(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float vnoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash21(i), hash21(i + vec2(1, 0)), f.x), mix(hash21(i + vec2(0, 1)), hash21(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p) { float a = .5, s = 0.; for (int i = 0; i < 4; i++) { s += a * vnoise(p); p = p * 2.03 + vec2(17.1, 9.2); a *= .5; } return s; }
vec3 swatch(float i) {
  if (i < .5) return vec3(1., .302, .18); if (i < 1.5) return vec3(1., .70, .18); if (i < 2.5) return vec3(.098, .76, .68);
  if (i < 3.5) return vec3(1., .78, .74); if (i < 4.5) return vec3(.18, .36, 1.); return vec3(.91, .25, .55);
}
vec3 pal(float t) { t = fract(t) * 6.; float i = floor(t); return mix(swatch(i), swatch(mod(i + 1., 6.)), smoothstep(.42, .58, fract(t))); }
// the mark, in a box where q runs −1…1; the whole thing leans a little toward the cursor
vec3 mark(vec2 q) {
  q /= 1. + dot(q, uLean) * .16;
  vec2 uv = q * .5 + .5;
  float inb = step(0., uv.x) * step(uv.x, 1.) * step(0., uv.y) * step(uv.y, 1.);
  vec3 m = texture2D(uMask, uv).rgb;
  if (uMipSoft > .5) m.b = texture2D(uMask, uv, 3.2).r;         // animated masks carry no pre-blurred channel
  return m * inb;
}

// ── painted half: pigment carried on a slow flow, ink line work, strokes combed off to the left
vec4 painted(vec2 q) {
  float t = uTime * (1. + uHover * .8);
  vec3 m = mark(q);
  vec2 w = vec2(fbm(q * 1.5 + vec2(0., t * .06) + uSeed), fbm(q * 1.5 + vec2(5.2, 1.3 - t * .05) + uSeed));
  float n = fbm(q * 2.1 + 2.1 * w);
  float fib = vnoise(vec2(q.x * 8. + w.y * 5. + t * .28, q.y * 84. + w.x * 30.));
  vec3 paint = pal(n * 1.5 + w.x * .6 + uSeed * .37 + t * .015) * (.86 + .24 * fib);
  // the edge is torn like a dry brush, never a clean outline
  float torn = fbm(vec2(q.x * 9., q.y * 26.) + uSeed);
  float body = smoothstep(.4, .6, mix(m.r, m.b, .3) + (torn - .5) * .3 * (1. - smoothstep(.75, 1., m.b)));
  float bare = smoothstep(.56, .68, fbm(q * 2.6 + w * 1.4 + 7.3));                  // patches left as bare paper
  vec3 fill = mix(paint, PAPER * (.93 + .1 * fib), bare * .82);
  fill = mix(fill, INK, smoothstep(.25, .6, mark(q + uLean * .012).g) * (.82 + .18 * fib));   // inner drawing, in ink
  fill = mix(fill, INK, smoothstep(.44, .6, m.b) * (1. - smoothstep(.6, .8, m.b)) * .7 * step(.5, fib + .15));   // broken ink contour
  // pigment streaming out of the shape
  float band = vnoise(vec2(q.y * 11., 7.3 + uSeed)) * .65 + vnoise(vec2(q.y * 33., 2.1)) * .35;
  float len = (.06 + .6 * band * band) * (.7 + .3 * sin(t * .55 + band * 9.));
  float wav = (vnoise(vec2(q.x * 3.5 - t * .12, q.y * 2.)) - .5) * .1;
  float near = (mark(q + vec2(len, wav)).r + mark(q + vec2(len * .66, wav * .6)).r + mark(q + vec2(len * .33, wav * .3)).r) / 3.;
  float fray = vnoise(vec2(q.x * 17. + t * .9, q.y * 100.));
  float streak = smoothstep(.02, .14, near - fray * (1.06 - near)) * (1. - body);
  vec3 streakCol = mix(pal(vnoise(vec2(q.y * 11., 11. + uSeed)) * 2.3 + uSeed * .37), paint, smoothstep(.55, 1., near) * .8) * (.84 + .26 * fray);
  float reveal = smoothstep(0., .4, uShow * 1.5 - fbm(q * 3.) * .6);
  return vec4(mix(streakCol, fill, body), max(body, streak * .94) * reveal);
}

// ── code half: the same mark set in type that is typed across, held, and retyped
vec4 coded(vec2 fc) {
  float t = uTime;
  vec2 cs = vec2(4.6, 7.8);
  float band = floor(fc.y / (cs.y * 2.)), tear = uGlitch * step(.62, hash21(vec2(band, floor(t * 9.)))) * (hash21(vec2(band, 3.)) - .5) * 26.;
  fc.x += tear;
  vec2 cell = floor(fc / cs), f = fract(fc / cs), cc = (cell + .5) * cs;
  vec2 qc = (cc * uDpr - uCenter) / uSize, q = (fc * uDpr - uCenter) / uSize;
  vec3 mc = mark(qc), mp = mark(q);
  // each row has its own typist: writes across, holds, wipes, starts again with new text
  float row = cell.y, speed = (.16 + hash21(vec2(row, 1.)) * .22) * (1. + uHover * 1.2), clock = t * speed + hash21(vec2(row, 7.)) * 5.;
  float ph = fract(clock), typedTo = ph < .5 ? ph / .5 : ph < .9 ? 1. : 1. - (ph - .9) / .1;
  float xn = qc.x * .5 + .5, on = step(xn, typedTo * 1.04 + .02), cursor = step(abs(xn - typedTo * 1.04 - .03), cs.x * uDpr / uSize * .5) * step(ph, .9);
  float idx = 1. + floor(hash21(cell * 1.7 + floor(clock)) * 93.);
  vec2 auv = (vec2(mod(idx, 16.), floor(idx / 16.)) + clamp(f, .04, .96)) / vec2(16., 6.);
  float gl = texture2D(uAtlas, vec2(auv.x, 1. - auv.y)).r;
  float k = hash21(cell + 31.);
  vec3 syn = k < .28 ? vec3(.3, 1., .6) : k < .52 ? vec3(.35, .84, 1.) : k < .72 ? vec3(1., .81, .4) : k < .86 ? vec3(.78, .56, 1.) : vec3(.8, .86, .92);
  // the figure breaks up cell by cell at its edge
  float edge = 1. - abs(2. * mc.b - 1.);
  float inside = mix(mc.r, smoothstep(.3, .7, mc.b + (hash21(cell + 3.7) - .5) * .9), smoothstep(0., .3, edge));
  float tone = .5 + .5 * smoothstep(.55, 1., mp.b), line = smoothstep(.25, .6, mp.g);
  gl = mix(gl, smoothstep(.5 - .38 * tone, .66 - .28 * tone, gl), inside * .85);
  vec3 lit = mix(syn, vec3(1.), line * .75);
  float fresh = 1. - smoothstep(0., .12, abs(xn - typedTo * 1.04));                 // the characters just behind the cursor burn brighter
  // untyped cells still hold a faint ghost of the last text, so the shape never falls apart mid-rewrite
  vec3 c = lit * gl * mix(.28, 1., on) * (inside * (.6 + .9 * tone + line * .9 + fresh * .6 * on) + .05 * smoothstep(1.5, .6, length(qc)));
  c += vec3(.3, 1., .6) * cursor * inside * .9;
  c += lit * inside * (.09 + line * .16);
  c += vec3(.25, 1., .68) * smoothstep(.1, 0., abs(mp.b - .5)) * .55;                // a thin lit contour, like a cursor outline
  c.r += uGlitch * gl * inside * .5 * step(.5, hash21(cell + floor(t * 12.)));
  c *= .92 + .08 * sin(fc.y * 2.2);
  float a = clamp(max(c.r, max(c.g, c.b)) * 1.5 + inside * .5, 0., 1.) * smoothstep(0., .5, uShow);
  return vec4(c, a);
}

void main() {
  vec2 q = (gl_FragCoord.xy - uCenter) / uSize;
  float side = gl_FragCoord.x - uSplit;
  vec4 c = side < 0. ? painted(q) : coded(gl_FragCoord.xy / uDpr);
  float seam = smoothstep(1.4 * uDpr, 0., abs(side)) * smoothstep(.2, .6, mark(q).b);
  c.rgb = mix(c.rgb, vec3(.3, 1., .72), seam * .8); c.a = max(c.a, seam * .8 * uShow);
  gl_FragColor = c;
}`;

// An illustrated icon in the site's own two voices, exactly as the hero portrait is:
// left of the seam it is painted, right of it it is typed. Move the cursor across the
// icon and the seam follows, wiping one style over the other.
export class DuoIconView {
  constructor(el, name) {
    this.el = el; this.margin = 40;
    this.hoverEl = el.closest('[data-hover]') || el;
    ATLAS ??= makeGlyphAtlas();
    this.uniforms = {
      uMask: { value: makeMask(name) }, uAtlas: { value: ATLAS }, uCenter: { value: new THREE.Vector2() }, uLean: { value: new THREE.Vector2() },
      uSize: { value: 100 }, uTime: { value: 0 }, uDpr: { value: 1 }, uSplit: { value: 0 }, uSeed: { value: Math.random() * 20 },
      uShow: { value: 0 }, uHover: { value: 0 }, uGlitch: { value: 0 }, uMipSoft: { value: 0 },
    };
    this.scene = new THREE.Scene(); this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
      uniforms: this.uniforms, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthTest: false, depthWrite: false, toneMapped: false,
    }));
    quad.frustumCulled = false; this.scene.add(quad);
    this.show = 0; this.hover = 0; this.split = 0; this.glitch = 0; this.nextGlitch = 2 + Math.random() * 5;
    this.clock = Math.random() * 40;
  }

  onVisible(v) { if (v) this.show = 0; }

  update(dt, t, rect) {
    const u = this.uniforms, ptr = this.stage.pointer, dpr = this.stage.dpr, ease = (k) => 1 - Math.exp(-dt * k);
    const h = this.hoverEl.getBoundingClientRect();
    const over = ptr.x >= h.left && ptr.x <= h.right && ptr.y >= h.top && ptr.y <= h.bottom;
    const onIcon = ptr.x >= rect.left && ptr.x <= rect.right && ptr.y >= rect.top && ptr.y <= rect.bottom;
    this.hover += ((over ? 1 : 0) - this.hover) * ease(6);
    this.show += (1 - this.show) * ease(1.6);
    this.clock += dt;
    const cx = rect.left + rect.width / 2, cy = rect.top + rect.height / 2;
    // the seam rests on the centre line; over the icon it follows the cursor
    this.split += ((onIcon ? ptr.x - cx : 0) - this.split) * ease(onIcon ? 9 : 4);
    this.glitch *= Math.exp(-dt * 5);
    if ((this.nextGlitch -= dt * (1 + this.hover)) <= 0) { this.nextGlitch = 3 + Math.random() * 6; this.glitch = 1; }
    u.uTime.value = this.clock; u.uDpr.value = dpr; u.uShow.value = this.show; u.uHover.value = this.hover;
    u.uGlitch.value = this.glitch < 0.03 ? 0 : this.glitch;
    u.uCenter.value.set(cx * dpr, (this.stage.height - cy) * dpr);
    u.uSize.value = Math.min(rect.width, rect.height) * 0.45 * dpr * (1 + this.hover * 0.05);
    u.uSplit.value = (cx + this.split) * dpr;
    u.uLean.value.x += (THREE.MathUtils.clamp((ptr.x - cx) / this.stage.width, -1, 1) * 1.6 - u.uLean.value.x) * ease(4);
    u.uLean.value.y += (THREE.MathUtils.clamp((cy - ptr.y) / this.stage.height, -1, 1) * 1.6 - u.uLean.value.y) * ease(4);
  }

  render(renderer, rect) {
    if (!this.stage.setRect(rect)) return;
    renderer.render(this.scene, this.camera);
  }
}
