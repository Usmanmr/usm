export const TRAIL = 14;

export const heroVertex = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

export const heroFragment = /* glsl */ `
precision highp float;
#define TRAIL ${TRAIL}
varying vec2 vUv;
uniform sampler2D uPhoto, uMask, uAtlas, uGrid;
uniform vec2 uRes, uGridSize, uCell, uMouse, uParallax, uEar;
uniform vec3 uHead;              // yaw, pitch (−1..1), roll (radians)
uniform vec2 uGaze, uBlink;      // gaze −1..1 · lid closure per eye (A = image-left)
uniform float uBreath;
uniform vec4 uEyeA, uEyeB;       // corner midpoint xy, half-width, upper-lid height
uniform vec2 uPupilA, uPupilB, uFace, uNose;
uniform vec3 uPortrait;          // left, top, size (css px)
uniform vec3 uTrail[TRAIL];      // x, y, strength
uniform float uTime, uSplit, uSplitVel, uGlitch, uSeed, uIntro, uScroll;

const vec3 INK = vec3(0.066, 0.07, 0.086);
const vec3 NIGHT = vec3(0.027, 0.034, 0.047);

float hash21(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash21(i), hash21(i + vec2(1, 0)), f.x), mix(hash21(i + vec2(0, 1)), hash21(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) { float a = .5, s = 0.; for (int i = 0; i < 5; i++) { s += a * vnoise(p); p = p * 2.03 + vec2(17.1, 9.2); a *= .5; } return s; }

vec2 puv(vec2 p) { return (p - uPortrait.xy - uParallax * 9.0) / uPortrait.z; }
float inb(vec2 uv) { return step(0., uv.x) * step(uv.x, 1.) * step(0., uv.y) * step(uv.y, 1.); }
float maskAt(vec2 uv) { return texture2D(uMask, vec2(uv.x, 1. - uv.y)).r * inb(uv); }
vec3 photoAt(vec2 uv) { return texture2D(uPhoto, vec2(uv.x, 1. - uv.y)).rgb; }
float luma(vec3 c) { return dot(c, vec3(.299, .587, .114)); }

vec3 swatch(float i) {
  if (i < .5) return vec3(1., .302, .18);     // vermilion
  if (i < 1.5) return vec3(1., .70, .18);     // saffron
  if (i < 2.5) return vec3(.098, .76, .68);   // teal
  if (i < 3.5) return vec3(1., .78, .74);     // blush
  if (i < 4.5) return vec3(.18, .36, 1.);     // cobalt
  return vec3(.91, .25, .55);                 // magenta
}
vec3 pal(float t) {
  t = fract(t) * 6.; float i = floor(t);
  return mix(swatch(i), swatch(mod(i + 1., 6.)), smoothstep(.42, .58, fract(t)));
}

// ── the living portrait ─────────────────────────────────────────────────────
float maskSoft(vec2 uv) { return texture2D(uMask, vec2(uv.x, 1. - uv.y), 4.6).r * inb(uv); }

// How much a point belongs to loose hair: 0 at the roots, 1 at the tips.
float hairW(vec2 uv) {
  vec2 h = (uv - vec2(uFace.x, .5)) / vec2(.245, .30);
  return smoothstep(.9, 1.5, length(h)) * smoothstep(.62, .40, uv.y);
}

float depthAt(vec2 u) {
  vec2 e = (u - uFace) / vec2(.30, .41);
  float k = max(0., 1. - dot(e, e));
  vec2 n = (u - uNose) / vec2(.055, .075);
  return k * k + .5 * exp(-dot(n, n));                         // skull + a nose that leads the turn
}
float eyeHold(vec2 u, vec4 E) { return smoothstep(1., .5, length((u - E.xy) / vec2(E.z * 1.9, E.z * 1.3))); }

// Screen-space portrait uv → where to read the photo, after the head has turned,
// tilted and breathed. Each eye is carried as one rigid piece: it moves with the
// head but is never stretched, the skin around it takes up the difference.
vec2 warp(vec2 uv) {
  float hw = smoothstep(.95, .68, uv.y);                       // 1 on the head, 0 on the shoulders
  vec2 piv = vec2(uFace.x, .86), d = uv - piv;                 // roll about the neck
  float a = uHead.z * hw, cs = cos(a), sn = sin(a);
  uv = piv + vec2(cs * d.x - sn * d.y, sn * d.x + cs * d.y);
  float depth = depthAt(uv);
  depth = mix(depth, depthAt(uEyeA.xy), eyeHold(uv, uEyeA));
  depth = mix(depth, depthAt(uEyeB.xy), eyeHold(uv, uEyeB));
  uv -= uHead.xy * hw * (depth * vec2(.036, .027) + vec2(.007, .005));
  uv.y += uBreath * (1. - hw) * .0035;                         // shoulders rise with breath

  // the mass of the hair leans with the gusts (individual strands are real geometry, drawn on top)
  float hz = hairW(uv);
  if (hz > .001) {
    float t = uTime, gust = .5 + .5 * sin(t * .8 + 1.7 * sin(t * .27) - uv.x * 4.);
    float wave = sin(uv.y * 26. + uv.x * 9. - t * 2.6);
    uv += hz * (.3 + .7 * gust) * vec2(.007 + .005 * wave, .003 * wave);
  }
  return uv;
}

// Toward the inside of the figure, so its fringe can borrow tones from the figure
// itself instead of the bright studio wall behind it (which read as a white outline).
vec2 inward(vec2 uv, float m) {
  if (m > .97) return uv;
  vec2 g = vec2(maskSoft(uv + vec2(.02, 0.)) - maskSoft(uv - vec2(.02, 0.)), maskSoft(uv + vec2(0., .02)) - maskSoft(uv - vec2(0., .02)));
  return uv + normalize(g + 1e-5) * .03 * (1. - m);
}

// 1 inside the photo, falling to 0 toward its bottom and side edges (where the shoulders are cropped).
float figFade(vec2 uv) { return smoothstep(0., .17, uv.x) * smoothstep(1., .83, uv.x) * smoothstep(1., .78, uv.y); }

// What the eyes are doing at this pixel (set by portrait()).
float gOpen, gIris, gPupil, gGlint, gLash, gShade;
vec2 gIp;

// An eyeball set into the photo so the gaze can travel and the lids can close.
// It writes plain tones into the photo; each half then draws its own stylised eye from the g* values.
vec3 eyeball(vec3 col, vec2 uv, vec4 E, vec2 P, float blink) {
  vec2 q = (uv - E.xy) / E.zw;                                 // x: ±1 at the corners · y: −1 at the top of the lid
  if (abs(q.x) > 1.25 || q.y < -2.9 || q.y > 1.3) return col;
  float arch = max(0., 1. - q.x * q.x);
  float top = -arch, bot = arch * .44;
  float lid = mix(top, bot, blink), aa = .1;

  const float B = 1.6;                                         // closing: stretch the skin above the eye down over it
  if (blink > .002 && q.y > top - B && q.y < lid + aa) {
    float sy = top - B + (q.y - (top - B)) * B / (lid - top + B);
    col = photoAt(vec2(uv.x, E.y + sy * E.w));
  }

  float open = smoothstep(lid - aa, lid + aa, q.y) * smoothstep(bot + aa, bot - aa, q.y);
  vec2 ip = (uv - P - uGaze * vec2(E.z * .36, E.w * .3)) / (E.z * .42);    // r = 1 at the edge of the iris
  float r = length(ip);
  float iris = smoothstep(1.05, .9, r), pupil = smoothstep(.47, .38, r);
  float glint = smoothstep(.2, .09, length(ip - vec2(-.3, -.36) + uGaze * .14));
  float shade = smoothstep(.6, 0., q.y - lid);
  float lash = smoothstep(.26, .05, abs(q.y - lid)) * sqrt(arch) * step(abs(q.x), 1.);

  vec3 ball = vec3(.8) * (.6 + .4 * arch) * (1. - .4 * shade);
  ball = mix(ball, vec3(.2), iris); ball = mix(ball, vec3(.02), pupil); ball = mix(ball, vec3(1.), glint);
  col = mix(col, ball, open);
  col = mix(col, vec3(.045), lash * .88);

  gOpen = max(gOpen, open); gLash = max(gLash, lash);
  if (open > .001) { gIris = iris * open; gPupil = pupil * open; gGlint = glint * open; gShade = shade; gIp = ip; }
  return col;
}

vec3 portrait(vec2 uv) {
  gOpen = 0.; gIris = 0.; gPupil = 0.; gGlint = 0.; gLash = 0.; gShade = 0.; gIp = vec2(0.);
  vec3 c = photoAt(uv);
  c = eyeball(c, uv, uEyeA, uPupilA, uBlink.x);
  return eyeball(c, uv, uEyeB, uPupilB, uBlink.y);
}

vec3 designer(vec2 p) {
  float t = uTime;
  float grain = hash21(floor(p * 1.6));
  vec3 paper = vec3(.953, .929, .882) - .03 * grain - .035 * fbm(p * .005 + 3.);

  vec2 uv = warp(puv(p));

  float m = maskAt(uv), mb = maskSoft(uv);
  float lum = luma(portrait(inward(uv, m)));

  // slow flow field that carries the pigment
  vec2 q = uv * 2.3 + vec2(t * .045, 0.);
  vec2 w = vec2(fbm(q + vec2(0., t * .05)), fbm(q + vec2(5.2, 1.3 - t * .04)));
  float n = fbm(q * 1.3 + 2.2 * w);
  float fib = vnoise(vec2(uv.x * 16. + w.y * 7. + t * .3, uv.y * 190. + w.x * 40.));
  vec3 paint = pal(n * 1.6 + w.x * .6 + t * .018) * (.86 + .22 * fib);

  // stencil: ink for the darks, pigment for mid-tones, bare paper for highlights
  float ink = 1. - smoothstep(.215, .30, lum + (fib - .5) * .06);
  float hi = smoothstep(.50, .64, lum + (n - .5) * .22);
  float cover = smoothstep(.36, .5, fbm(q * 1.15 + w * 1.6 + 3.7) + .16 * (1. - hi));
  cover *= smoothstep(.0, .6, uIntro * 1.4 - fbm(uv * 5.) * .5);
  vec3 skin = mix(paper * (.74 + .5 * lum), paint, cover * (1. - hi * .8));
  skin *= mix(1., .62 + lum * .8, .5);
  vec3 face = mix(skin, INK, ink);

  // a painted eye: bare-paper white, a pigment iris laid in radial strokes, ink pupil and lashes
  if (gOpen + gLash > .001) {
    float ir = length(gIp), ia = atan(gIp.y, gIp.x);
    float bristle = vnoise(vec2(ia * 9., ir * 2.5 + t * .2));
    vec3 irisC = mix(vec3(.34, .19, .095), vec3(.12, .065, .035), smoothstep(.25, .85, ir + (bristle - .5) * .4)) * (.85 + .35 * bristle);   // dark brown, as in life
    vec3 eyeC = mix(paper * 1.03, paper * .78, gShade * .5);
    eyeC = mix(eyeC, irisC, gIris);
    eyeC = mix(eyeC, INK, max(gPupil, gIris * smoothstep(.8, .93, ir + (bristle - .5) * .12)));
    eyeC = mix(eyeC, paper * 1.04, gGlint);
    face = mix(face, eyeC, gOpen);
    face = mix(face, INK, gLash);
  }

  // the silhouette has no outline: its edge is torn like a dry brush and bleeds a wash into the paper
  float tornN = fbm(vec2(uv.x * 17., uv.y * 44.) + t * .04);
  float body = smoothstep(.36, .64, mix(m, mb, .5) + (tornN - .5) * .62 * (1. - smoothstep(.72, 1., mb)));
  // toward the cropped edges the brush runs dry: long strokes thin out into bare paper
  float fd = figFade(uv);
  float dry = vnoise(vec2(uv.x * 5. + t * .03, uv.y * 72.)) * .65 + vnoise(vec2(uv.x * 23., uv.y * 190.)) * .35;
  float keep = smoothstep(.28, .6, fd + (dry - .5) * 3. * fd * (1. - fd));
  float thinned = body * (1. - keep);
  body *= keep;

  // pigment streaming out of the silhouette, combed to the left (and a little to the right)
  float band = vnoise(vec2(uv.y * 24., 7.3)) * .65 + vnoise(vec2(uv.y * 71., 2.1)) * .35;
  float len = (.03 + .34 * band * band) * (.72 + .28 * sin(t * .55 + band * 9.)) * smoothstep(.1, .9, uIntro) * smoothstep(1.02, .78, uv.y);
  float wav = (vnoise(vec2(uv.x * 7. - t * .12, uv.y * 4.)) - .5) * .05;
  float near = (maskAt(uv + vec2(len, wav)) + maskAt(uv + vec2(len * .66, wav * .6)) + maskAt(uv + vec2(len * .33, wav * .3))) / 3.;
  float fray = vnoise(vec2(uv.x * 34. + t * .9, uv.y * 210.));
  float streak = smoothstep(.02, .14, near - fray * (1.06 - near));
  streak = max(streak, smoothstep(.25, .6, maskAt(uv - vec2(len * .38, wav)) - fray * .85) * .9);
  vec3 rowCol = pal(vnoise(vec2(uv.y * 24., 11.)) * 2.3 + t * .018);
  vec3 streakCol = mix(rowCol, paint, smoothstep(.55, 1., near) * .8) * (.84 + .26 * fray);   // starts as the skin's own colour

  float reveal = smoothstep(0., .35, uIntro * 1.5 - fbm(uv * 7.) * .6);
  vec3 c = paper;
  c = mix(c, mix(paper, paint, .5), smoothstep(.04, .6, mb) * (1. - body) * (.25 + .5 * tornN) * reveal * (1. - smoothstep(.0, .25, hairW(uv))));   // watercolour bleed (not round the hair)
  c = mix(c, streakCol, streak * .94 * (1. - body));
  c = mix(c, mix(paper, paint, .75) * (.88 + .24 * dry), thinned * smoothstep(.3, .75, dry) * .5 * fd * reveal);
  c = mix(c, face, body * reveal);

  // music leaving the ear
  vec2 ea2 = uv - uEar; float rr = length(ea2), ang = atan(ea2.y, -ea2.x);
  float sector = smoothstep(1.05, .45, abs(ang)) * smoothstep(.012, .03, rr);
  float waves = 0.;
  for (int k = 0; k < 4; k++) {
    float ph = fract(t * .32 + float(k) * .25), rad = .03 + ph * .2;
    float wob = .004 * sin(ang * 9. + t * 6. + float(k)) * ph;
    waves += smoothstep(.0042, .001, abs(rr - rad - wob)) * (1. - ph) * smoothstep(0., .1, ph);
  }
  c = mix(c, mix(INK, pal(t * .05 + rr * 3.), .35), clamp(waves, 0., 1.) * sector * .9 * uIntro);

  // paint dragged by the cursor
  float blob = 0., hue = 0.;
  for (int i = 0; i < TRAIL; i++) {
    vec2 dd = p - uTrail[i].xy;
    float b = uTrail[i].z * exp(-dot(dd, dd) / (46. * 46.));
    blob += b; hue += b * float(i);
  }
  float edge = smoothstep(.42, .56, blob + (fbm(p * .03 + t * .2) - .5) * .35);
  c = mix(c, pal(hue / max(blob, 1e-3) * .04 + t * .05) * (.9 + .2 * fib), edge * .92);
  return c;
}

vec3 tint(float k) {
  if (k < .5) return vec3(.80, .86, .92);
  if (k < 1.5) return vec3(.78, .56, 1.);
  if (k < 2.5) return vec3(1., .81, .40);
  if (k < 3.5) return vec3(1., .47, .36);
  if (k < 4.5) return vec3(.42, .64, .58);
  if (k < 5.5) return vec3(.35, .84, 1.);
  if (k < 6.5) return vec3(.56, .63, .74);
  if (k < 7.5) return vec3(.30, 1., .60);
  return vec3(1., .28, .62);
}

float glyphAt(vec2 pp, out float cls, out float flash, out vec2 cell) {
  vec2 cf = pp / uCell; cell = floor(cf); vec2 f = fract(cf);
  vec4 g = texture2D(uGrid, (cell + .5) / uGridSize);
  float ch = floor(g.r * 255. + .5); cls = floor(g.g * 255. + .5); flash = g.b;
  // cells near the cursor (and its trail) scramble
  vec2 cc = (cell + .5) * uCell; float scr = smoothstep(95., 15., length(cc - uMouse));
  for (int i = 0; i < TRAIL; i += 2) scr += uTrail[i].z * smoothstep(70., 10., length(cc - uTrail[i].xy)) * .6;
  float tick = floor(uTime * 16.);
  if (hash21(cell + tick * 7.13) < scr * .75) { ch = 33. + floor(hash21(cell * 1.7 + tick) * 93.); cls = 8.; flash = 1.; }
  float idx = clamp(ch - 32., 0., 95.);
  vec2 auv = (vec2(mod(idx, 16.), floor(idx / 16.)) + clamp(f, .03, .97)) / vec2(16., 6.);
  float gl = texture2D(uAtlas, vec2(auv.x, 1. - auv.y)).r;
  if (g.a > .9) gl = max(gl, step(.5, fract(uTime * 1.6)) * step(.08, f.x) * step(f.x, .92) * step(.1, f.y) * step(f.y, .92));
  return gl;
}

vec3 coder(vec2 p) {
  float t = uTime;
  // signal tearing while a glitch is live
  float band = floor(p.y / (uCell.y * 2.));
  float sel = step(.7, hash21(vec2(band, uSeed)));
  float tear = uGlitch * sel * (hash21(vec2(band, uSeed + 3.)) - .5) * 150.;
  vec2 pp = p + vec2(tear, 0.);

  float cls, flash; vec2 cell;
  float gl = glyphAt(pp, cls, flash, cell);

  vec2 uv = warp(puv(pp)), uvc = warp(puv((cell + .5) * uCell));
  float m = maskAt(uv), mb = maskSoft(uvc);
  vec2 uvi = inward(uv, m);
  float lumC = luma(portrait(inward(uvc, maskAt(uvc))));
  float lumP = luma(portrait(uvi));                            // (last call: the g* eye values belong to this pixel)
  float lumWide = luma(texture2D(uPhoto, vec2(uvi.x, 1. - uvi.y), 3.6).rgb);
  // mostly per-pixel tone, plus an unsharp pass so pores, lids, beard and hairline all hold
  float lum = clamp(mix(lumC, lumP, .86) + (lumP - lumWide) * 1.5 * m, 0., 1.);
  float tone = smoothstep(.07, .64, lum);

  // the eye keeps its real colouring: pale white, dark-brown iris, black pupil, one catch-light
  float ir = length(gIp), ring = gIris * smoothstep(.4, .58, ir);
  tone = mix(tone, .5, gOpen); tone = mix(tone, .5, ring); tone = mix(tone, 0., gPupil); tone = mix(tone, 1., gGlint);
  tone = mix(tone, .05, gLash * .7);

  // no outline: the figure breaks up cell by cell into the code around it
  float edgeBand = 1. - abs(2. * mb - 1.);
  float mm = mix(m, smoothstep(.3, .7, mb + (hash21(cell + 3.7) - .5) * .95), smoothstep(0., .25, edgeBand));
  float fdC = figFade(uvc);                                    // toward the cropped edges, cells drop out one by one
  mm *= smoothstep(.22, .5, fdC + (hash21(cell + 9.1) - .5) * 3.2 * fdC * (1. - fdC)) * mix(.55, 1., fdC);
  float face = mm * (.1 + .9 * pow(tone, 1.4)) * mix(.42, 1., m);
  // the type itself carries tone: hairlines in the shadows, heavy strokes in the light
  gl = mix(gl, smoothstep(.5 - .4 * tone, .66 - .3 * tone, gl), mm * .85);

  // shadows glow deep teal, mid-tones take the syntax colour, highlights burn white
  vec3 col = tint(cls);
  vec3 lit = mix(mix(vec3(.05, .42, .5), col, smoothstep(.0, .55, tone)), vec3(1.), smoothstep(.62, 1., tone) * .55);
  lit = mix(lit, vec3(.62, .34, .16), gIris * .95);
  vec3 c = NIGHT + vec3(.0, .012, .016) * (1. - length(vUv - vec2(.75, .5)));
  c += mix(col, lit, mm) * gl * (.09 + .1 * mb + face * 1.45 + flash * (.2 + .4 * mm));
  c += lit * mm * m * (.025 + tone * tone * .33);              // phosphor fill so the face reads between glyphs

  // chromatic split of the glyph layer during a glitch
  if (uGlitch > .01) {
    float c2, f2; vec2 ce2;
    float g2 = glyphAt(pp + vec2(uGlitch * 9., 0.), c2, f2, ce2);
    c.r += g2 * face * uGlitch * .9; c.b += gl * face * uGlitch * .5;
    c += vec3(1., .2, .55) * sel * uGlitch * .06;
  }
  c *= .93 + .07 * sin(p.y * 2.2);                              // scanlines
  c *= smoothstep(-.05, .25, uIntro);
  return c;
}

void main() {
  vec2 p = vec2(vUv.x, 1. - vUv.y) * uRes;
  float wob = uSplitVel * (fbm(vec2(p.y * .012, uTime * 1.5)) - .5) * 420.;
  float side = p.x - (uSplit * uRes.x + wob);
  vec3 c = side < 0. ? designer(p) : coder(p);
  c += vec3(.2, 1., .75) * exp(-max(side, 0.) / 5.) * .22 * step(0., side);   // seam glow on the code side
  c = mix(c, INK, smoothstep(1.2, 0., abs(side + .6)) * .9 * step(side, 0.)); // hairline on the paper side
  gl_FragColor = vec4(c, 1.);
}
`;
