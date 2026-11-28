import * as THREE from 'three';
import { heroVertex, heroFragment, TRAIL } from './heroShader.js';
import { CodeGrid, makeGlyphAtlas } from './codeGrid.js';

const PAINT = [0xff4d2e, 0xffb22e, 0x19c2ae, 0xffc7bd, 0x2e5cff, 0xe83f8c];
const rand = (a, b) => a + Math.random() * (b - a);

// The hero: one full-bleed shader (painted half | code half) plus real 3D on top
// of it — origami birds, pigment particles and music notes.
export class HeroView {
  constructor(el, { photo, mask, maskImage, landmarks, birdGltf }) {
    this.el = el; this.margin = 0;
    this.midline = landmarks.median.center[0];
    // eyes, mouth and nose in portrait uv; "A" is the eye on the designer (image-left) half
    const pupils = [landmarks.pupilA.center, landmarks.pupilB.center].sort((a, b) => a[0] - b[0]);
    const eyeBox = (pts) => {
      const xs = pts.map((p) => p[0]), x0 = Math.min(...xs), x1 = Math.max(...xs);
      const cy = (pts[xs.indexOf(x0)][1] + pts[xs.indexOf(x1)][1]) / 2, topY = Math.min(...pts.map((p) => p[1]));
      return new THREE.Vector4((x0 + x1) / 2, cy, ((x1 - x0) / 2) * 1.06, ((cy - topY) / 0.8) * 1.1);
    };
    const eyeBoxes = [landmarks.eyeA.points, landmarks.eyeB.points].map(eyeBox).sort((a, b) => a.x - b.x);
    this.face = [this.midline, 0.5];
    this.life = {
      yaw: 0, pitch: 0, roll: 0, gx: 0, gy: 0, blink: [0, 0], blinkT: [-1, -1], nextBlink: 2.4, lastGx: 0, active: 0,
    };
    const contour = landmarks.contour.points.slice().sort((a, b) => a[0] - b[0]);
    this.ear = [contour[0][0] - 0.012, contour[0][1] + 0.12];
    this.split = 0.5; this.splitVel = 0; this.splitTarget = 0.5;
    this.glitch = 0; this.nextGlitch = 3.2; this.intro = 0; this.started = false;
    this.grid = new CodeGrid();
    this.trail = Array.from({ length: TRAIL }, () => new THREE.Vector3(-9999, -9999, 0));
    this.trailHead = 0; this.lastTrail = { x: 0, y: 0 };

    this.quadScene = new THREE.Scene();
    this.quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.uniforms = {
      uPhoto: { value: photo }, uMask: { value: mask }, uAtlas: { value: makeGlyphAtlas() }, uGrid: { value: this.grid.texture },
      uRes: { value: new THREE.Vector2(1, 1) }, uGridSize: { value: new THREE.Vector2(1, 1) }, uCell: { value: new THREE.Vector2(7, 12) },
      uMouse: { value: new THREE.Vector2(-9999, -9999) }, uParallax: { value: new THREE.Vector2() },
      uEar: { value: new THREE.Vector2(...this.ear) },
      uHead: { value: new THREE.Vector3() }, uGaze: { value: new THREE.Vector2() }, uBlink: { value: new THREE.Vector2() },
      uBreath: { value: 0 }, uEyeA: { value: eyeBoxes[0] }, uEyeB: { value: eyeBoxes[1] },
      uPupilA: { value: new THREE.Vector2(...pupils[0]) }, uPupilB: { value: new THREE.Vector2(...pupils[1]) },
      uFace: { value: new THREE.Vector2(...this.face) }, uNose: { value: new THREE.Vector2(this.midline, 0.548) },
      uPortrait: { value: new THREE.Vector3() }, uTrail: { value: this.trail },
      uTime: { value: 0 }, uSplit: { value: 0.5 }, uSplitVel: { value: 0 }, uGlitch: { value: 0 }, uSeed: { value: 0 }, uIntro: { value: 0 }, uScroll: { value: 0 },
    };
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
      vertexShader: heroVertex, fragmentShader: heroFragment, uniforms: this.uniforms, depthTest: false, depthWrite: false, toneMapped: false,
    }));
    quad.frustumCulled = false; this.quadScene.add(quad);

    // ── 3D overlay
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(32, 1, 10, 6000);
    this.scene.add(new THREE.HemisphereLight(0xffffff, 0x8a7f70, 2.4));
    const sun = new THREE.DirectionalLight(0xffffff, 1.6); sun.position.set(-300, 500, 600); this.scene.add(sun);
    this.wire = new THREE.MeshBasicMaterial({ color: 0x4dff9a, wireframe: true, toneMapped: false });
    this.buildBirds(birdGltf);
    this.buildPaint(maskImage);
    this.buildNotes();
    this.buildHair(photo.image, maskImage);
  }

  // ── hair: thousands of individual strands, rooted where the photo has hair and
  //    bent by wind in the vertex shader (gusts cross the head, tips whip, roots hold).
  //    They ride the same head turn / tilt as the portrait and are lit per strand.
  buildHair(photoImage, maskImage) {
    const N = 256, read = (img) => {
      const cv = document.createElement('canvas'); cv.width = cv.height = N;
      const ctx = cv.getContext('2d', { willReadFrequently: true }); ctx.drawImage(img, 0, 0, N, N);
      return ctx.getImageData(0, 0, N, N).data;
    };
    const P = read(photoImage), M = read(maskImage);
    const at = (x, y) => (Math.min(N - 1, Math.max(0, Math.floor(y * N))) * N + Math.min(N - 1, Math.max(0, Math.floor(x * N)))) * 4;
    const inMask = (x, y) => x > 0 && x < 1 && y > 0 && y < 1 && M[at(x, y)] > 128;
    const lum = (x, y) => { const i = at(x, y); return (P[i] * 0.299 + P[i + 1] * 0.587 + P[i + 2] * 0.114) / 255; };
    const fx = this.midline, COUNT = 6500;
    const root = new Float32Array(COUNT * 2), dir = new Float32Array(COUNT * 2), prm = new Float32Array(COUNT * 4);
    let n = 0;
    for (let tries = 0; n < COUNT && tries < 600000; tries++) {
      const x = Math.random(), y = Math.random() * 0.57;
      if (!inMask(x, y) || lum(x, y) > 0.33) continue;
      if (((x - fx) / 0.2) ** 2 + ((y - 0.52) / 0.27) ** 2 < 1) continue;          // face, brows
      // growth direction: up and swept over on top, lying down the sides
      const top = THREE.MathUtils.smoothstep(y, 0.2, 0.36), side = Math.sign(x - fx) || 1;
      let rx = x - fx, ry = y - 0.4; const rl = Math.hypot(rx, ry) || 1; rx = rx / rl + 0.42; ry = ry / rl - 0.12;
      let dx = rx * (1 - top) + side * 0.22 * top, dy = ry * (1 - top) + 0.95 * top;
      const jitter = rand(-0.35, 0.35), c = Math.cos(jitter), sn = Math.sin(jitter);
      [dx, dy] = [dx * c - dy * sn, dx * sn + dy * c];
      const dl = Math.hypot(dx, dy) || 1; dx /= dl; dy /= dl;
      let reach = 0; while (reach < 0.2 && inMask(x + dx * reach, y + dy * reach)) reach += 0.006;   // room before the silhouette ends
      let len = (top > 0.5 ? rand(0.035, 0.07) : rand(0.07, 0.15));
      len = Math.min(len, reach + rand(0.004, 0.018));
      if (Math.random() < 0.06) len += rand(0.02, 0.05);                              // flyaways
      root.set([x, y], n * 2); dir.set([dx, dy], n * 2);
      prm.set([len, Math.random(), rand(-0.5, 0.5), Math.random()], n * 4); n++;
    }
    const K = 11, base = new Float32Array(K * 2 * 3), idx = [];
    for (let k = 0; k < K; k++) {
      base.set([k / (K - 1), -1, 0, k / (K - 1), 1, 0], k * 6);
      if (k < K - 1) idx.push(k * 2, k * 2 + 1, k * 2 + 2, k * 2 + 1, k * 2 + 3, k * 2 + 2);
    }
    const geo = new THREE.InstancedBufferGeometry(); geo.instanceCount = n;
    geo.setAttribute('position', new THREE.BufferAttribute(base, 3)); geo.setIndex(idx);
    geo.setAttribute('aRoot', new THREE.InstancedBufferAttribute(root, 2));
    geo.setAttribute('aDir', new THREE.InstancedBufferAttribute(dir, 2));
    geo.setAttribute('aP', new THREE.InstancedBufferAttribute(prm, 4));
    const u = this.uniforms;
    this.hairUniforms = {
      uTime: u.uTime, uPortrait: u.uPortrait, uRes: u.uRes, uParallax: u.uParallax, uHead: u.uHead, uFace: u.uFace, uNose: u.uNose,
      uBreath: u.uBreath, uIntro: u.uIntro, uSplit: u.uSplit, uWidth: { value: 1 },
    };
    const mat = new THREE.ShaderMaterial({
      uniforms: this.hairUniforms, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, side: THREE.DoubleSide,
      vertexShader: /* glsl */ `
        attribute vec2 aRoot, aDir; attribute vec4 aP;       // aP: length, seed, curl, shade
        uniform vec3 uPortrait, uHead; uniform vec2 uRes, uParallax, uFace, uNose; uniform float uTime, uBreath, uWidth;
        varying float vS, vSide, vSeed, vShade, vSpec; varying vec2 vPx;
        float hwF(float y) { return smoothstep(.95, .68, y); }
        float depthAt(vec2 u) {
          vec2 e = (u - uFace) / vec2(.30, .41); float k = max(0., 1. - dot(e, e));
          vec2 n = (u - uNose) / vec2(.055, .075); return k * k + .5 * exp(-dot(n, n));
        }
        // photo space → screen, the inverse of the portrait's head warp
        vec2 toPx(vec2 u) {
          float hw = hwF(u.y);
          u.y -= uBreath * (1. - hw) * .0035;
          u += uHead.xy * hw * (depthAt(u) * vec2(.036, .027) + vec2(.007, .005));
          vec2 piv = vec2(uFace.x, .86), d = u - piv; float a = -uHead.z * hwF(u.y), cs = cos(a), sn = sin(a);
          u = piv + vec2(cs * d.x - sn * d.y, sn * d.x + cs * d.y);
          return uPortrait.xy + uParallax * 9. + u * uPortrait.z;
        }
        vec2 strand(float s) {
          float t = uTime, len = aP.x, seed = aP.y;
          vec2 d = aDir, nrm = vec2(-d.y, d.x);
          vec2 p = aRoot + d * len * s + nrm * aP.z * len * s * s;                 // rest shape: a gentle curl
          // wind: a slow gust front crossing the head, a sway each strand shares with its
          // neighbours, and a fast private flutter. All of it grows with s² — roots are pinned.
          float gust = .5 + .5 * sin(t * .8 + 1.7 * sin(t * .27) - aRoot.x * 4. + aRoot.y * 2.);
          gust = gust * gust * (3. - 2. * gust);
          float sway = sin(t * 2.1 + aRoot.x * 16. + aRoot.y * 9.) * .6 + sin(t * 3.4 - aRoot.x * 31. + seed * 3.) * .4;
          float flutter = sin(t * (6.5 + seed * 7.) + seed * 90. - s * 5.) * (.25 + .75 * gust);
          float bend = s * s * (.55 + .45 * seed);
          float reachy = min(len * 9., 1.);                                         // short hairs barely move
          p += bend * len * reachy * (vec2(-1., -.18) * (.18 + .62 * gust) + nrm * (sway * .3 + flutter * .16));
          return p;
        }
        void main() {
          float s = position.x;
          vec2 a = toPx(strand(s)), b = toPx(strand(s + .05));
          vec2 T = normalize(b - a + 1e-5), Nn = vec2(-T.y, T.x);
          float w = uWidth * (1. - .7 * s) * (.75 + .5 * aP.w);
          vec2 px = a + Nn * position.y * w;
          gl_Position = vec4(px.x / uRes.x * 2. - 1., 1. - px.y / uRes.y * 2., 0., 1.);
          vS = s; vSide = position.y; vSeed = aP.y; vShade = aP.w; vPx = px;
          // Kajiya–Kay: a strand shines where it lies across the half-vector
          vec2 H = normalize(vec2(-.35, -.94)); float th = dot(T, H);
          vSpec = pow(max(0., 1. - th * th), 9.);
        }`,
      fragmentShader: /* glsl */ `
        uniform float uIntro, uSplit; uniform vec2 uRes;
        varying float vS, vSide, vSeed, vShade, vSpec; varying vec2 vPx;
        void main() {
          float a = smoothstep(1., .25, abs(vSide)) * smoothstep(0., .1, vS) * (1. - smoothstep(.72, 1., vS)) * (.55 + .45 * vShade) * uIntro;
          if (a < .01) discard;
          float code = step(uSplit * uRes.x, vPx.x);
          float band = exp(-pow((vS - (.36 + .3 * vSeed)) / .16, 2.));               // primary sheen, shifted per strand
          float band2 = exp(-pow((vS - (.6 + .25 * vSeed)) / .1, 2.));               // secondary, tinted
          vec3 base = mix(vec3(.026, .021, .019), vec3(.105, .072, .05), vShade * vShade);
          vec3 warm = base + vec3(.62, .5, .4) * vSpec * band * .42 + vec3(.6, .3, .14) * vSpec * band2 * .22;
          vec3 cool = base * .8 + vec3(.25, .95, .72) * vSpec * band * .5 + vec3(.2, .55, 1.) * vSpec * band2 * .3;
          gl_FragColor = vec4(mix(warm, cool, code), a);
        }`,
    });
    this.hair = new THREE.Mesh(geo, mat); this.hair.frustumCulled = false;
    this.hairScene = new THREE.Scene(); this.hairScene.add(this.hair);
  }

  // ── birds: dry-brush ink with pigment wing-tips, each dragging a stroke of paint behind it.
  //    If one crosses into the code half it is redrawn there as a green wireframe.
  buildBirds(gltf) {
    this.birds = [];
    const NOISE = /* glsl */ `
      float h21(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
      float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
        return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }`;
    for (let i = 0; i < 7; i++) {
      const pigment = new THREE.Color().setHex(PAINT[(i * 2 + 1) % PAINT.length], THREE.NoColorSpace);
      const uniforms = { uPigment: { value: pigment }, uSeed: { value: Math.random() * 50 }, uOpacity: { value: 0 } };
      const brush = new THREE.ShaderMaterial({
        uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
        vertexShader: /* glsl */ `varying vec3 vP; void main() { vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
        fragmentShader: /* glsl */ `
          uniform vec3 uPigment; uniform float uSeed, uOpacity; varying vec3 vP; ${NOISE}
          void main() {
            float bristle = vn(vec2(vP.x * 2.5 + uSeed, vP.z * 38. + uSeed));          // streaks along the wing
            float blot = vn(vP.xz * 7. + uSeed);
            float a = smoothstep(.2, .42, bristle * .65 + blot * .55);                 // dry-brush gaps
            float tip = smoothstep(.12, .5, abs(vP.x) + (blot - .5) * .25);
            vec3 col = mix(vec3(.066, .07, .086), uPigment, tip * .9) * (.85 + .3 * bristle);
            gl_FragColor = vec4(col, a * uOpacity);
          }`,
      });
      const obj = gltf.scene.clone(true);
      obj.traverse((o) => { if (o.isMesh) o.material = brush; });
      const holder = new THREE.Group(); holder.add(obj); this.scene.add(holder);
      const mixer = new THREE.AnimationMixer(obj);
      const action = mixer.clipAction(gltf.animations[0]); action.play(); action.time = Math.random();

      // the stroke it leaves: a tapering ribbon through its recent positions
      const N = 26, geo = new THREE.BufferGeometry(), idx = [];
      const pos = new Float32Array(N * 2 * 3), along = new Float32Array(N * 2 * 2);
      for (let k = 0; k < N; k++) {
        along.set([k / (N - 1), 0, k / (N - 1), 1], k * 4);
        if (k < N - 1) idx.push(k * 2, k * 2 + 1, k * 2 + 2, k * 2 + 1, k * 2 + 3, k * 2 + 2);
      }
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
      geo.setAttribute('uv', new THREE.BufferAttribute(along, 2)); geo.setIndex(idx);
      const trail = new THREE.Mesh(geo, new THREE.ShaderMaterial({
        uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
        vertexShader: /* glsl */ `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
        fragmentShader: /* glsl */ `
          uniform vec3 uPigment; uniform float uSeed, uOpacity; varying vec2 vUv; ${NOISE}
          void main() {
            float bristle = vn(vec2(vUv.x * 3. + uSeed, vUv.y * 9. + uSeed));
            float body = smoothstep(.15 + vUv.x * .55, .5 + vUv.x * .5, bristle + .35 * (1. - abs(vUv.y * 2. - 1.)));
            float a = body * pow(1. - vUv.x, 1.3) * smoothstep(0., .06, vUv.x) * .8;
            gl_FragColor = vec4(uPigment * (.85 + .3 * bristle), a * uOpacity);
          }`,
      }));
      trail.frustumCulled = false; trail.layers.set(1); this.scene.add(trail);

      this.birds.push({
        holder, mixer, uniforms, trail, hist: Array.from({ length: N }, () => new THREE.Vector3()), primed: false,
        phase: Math.random() * Math.PI * 2, speed: rand(0.16, 0.3) * (i % 2 ? 1 : -1),
        // each bird has its own home anywhere across the hero and a slow drift that carries it over the seam
        cx: rand(-0.36, 0.36), cy: rand(0.1, 0.36), ax: rand(0.1, 0.22), ay: rand(0.04, 0.1), z: rand(-500, 120),
        size: rand(0.036, 0.062), flap: rand(1.1, 1.7), wander: rand(0.14, 0.34), drift: rand(0.19, 0.43),
      });
    }
  }

  // ── pigment particles leaving the skin
  buildPaint(maskImage) {
    const N = 64, cv = document.createElement('canvas'); cv.width = cv.height = N;
    const ctx = cv.getContext('2d', { willReadFrequently: true }); ctx.drawImage(maskImage, 0, 0, N, N);
    const px = ctx.getImageData(0, 0, N, N).data;
    const edges = [];
    for (let y = 2; y < N - 1; y++) {
      for (let x = 0; x < N * this.midline; x++) if (px[(y * N + x) * 4] > 128) { edges.push([x / N, y / N]); break; }
    }
    const count = 700;
    const spawn = new Float32Array(count * 3), seed = new Float32Array(count * 3), color = new Float32Array(count * 3);
    const col = new THREE.Color();
    for (let i = 0; i < count; i++) {
      const [ex, ey] = edges[Math.floor(Math.random() * edges.length)];
      spawn.set([ex + rand(0, 0.07), ey + rand(-0.01, 0.01), rand(-1, 1)], i * 3);
      seed.set([Math.random(), Math.random(), Math.random()], i * 3);
      col.setHex(PAINT[Math.floor(Math.random() * PAINT.length)], THREE.NoColorSpace);
      color.set([col.r, col.g, col.b], i * 3);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(spawn, 3));
    geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 3));
    geo.setAttribute('aColor', new THREE.BufferAttribute(color, 3));
    this.paintUniforms = { uTime: { value: 0 }, uPortrait: { value: new THREE.Vector3() }, uRes: { value: new THREE.Vector2() }, uDpr: { value: 1 }, uIntro: { value: 0 } };
    const matl = new THREE.ShaderMaterial({
      uniforms: this.paintUniforms, transparent: true, depthWrite: false, toneMapped: false,
      vertexShader: /* glsl */ `
        attribute vec3 aSeed, aColor; uniform float uTime, uDpr, uIntro; uniform vec3 uPortrait; uniform vec2 uRes;
        varying vec3 vColor; varying float vAlpha;
        void main() {
          float life = fract(uTime * (.045 + aSeed.x * .07) + aSeed.y);
          vec2 uv = position.xy;
          float reach = .16 + aSeed.z * .5;
          uv.x -= life * reach;
          uv.y += sin(life * (4. + aSeed.x * 6.) + aSeed.y * 30.) * .03 * life + (aSeed.z - .45) * .16 * life * life;
          vec3 world = vec3(uPortrait.x + uv.x * uPortrait.z - uRes.x * .5, uRes.y * .5 - (uPortrait.y + uv.y * uPortrait.z), position.z * 220.);
          vec4 mv = modelViewMatrix * vec4(world, 1.);
          gl_Position = projectionMatrix * mv;
          float size = (2. + pow(aSeed.y, 3.) * 13.) * (1. - life * .75);
          gl_PointSize = size * uDpr * (uRes.y / 900.) * (1300. / -mv.z);
          vColor = aColor; vAlpha = smoothstep(0., .08, life) * (1. - smoothstep(.55, 1., life)) * uIntro;
        }`,
      fragmentShader: /* glsl */ `
        varying vec3 vColor; varying float vAlpha;
        void main() {
          vec2 q = gl_PointCoord - .5; float r = length(q);
          float a = smoothstep(.5, .4, r) * vAlpha; if (a < .01) discard;
          gl_FragColor = vec4(vColor * (.92 + .16 * smoothstep(.1, .5, r)), a);
        }`,
    });
    this.paint = new THREE.Points(geo, matl); this.paint.frustumCulled = false; this.paint.layers.set(1);
    this.scene.add(this.paint);
  }

  // ── music notes drifting out of the ear
  buildNotes() {
    this.notes = [];
    const glyphs = ['♪', '♫', '♩', '♬'];
    const textures = glyphs.map((g) => {
      const cv = document.createElement('canvas'); cv.width = cv.height = 128;
      const ctx = cv.getContext('2d'); ctx.font = '96px "Apple Symbols", "Segoe UI Symbol", serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fff'; ctx.fillText(g, 64, 70);
      const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.NoColorSpace; return t;
    });
    for (let i = 0; i < 9; i++) {
      const dark = i % 3 !== 0;
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
        map: textures[i % textures.length], transparent: true, depthWrite: false, toneMapped: false,
        color: new THREE.Color().setHex(dark ? 0x14161b : PAINT[i % PAINT.length], THREE.NoColorSpace),
      }));
      sprite.layers.set(1); this.scene.add(sprite);
      this.notes.push({ sprite, phase: i / 9, speed: rand(0.1, 0.16), sway: rand(0.6, 1.6), rise: rand(0.08, 0.2), size: rand(0.03, 0.05), z: rand(-60, 160) });
    }
  }

  // ── the portrait's nervous system: look at the cursor, blink, breathe
  wink() { this.life.blinkT[Math.random() < 0.5 ? 0 : 1] = 0; }
  updateLife(dt, t, mx, my, inside) {
    const L = this.life, u = this.uniforms, ease = (k) => 1 - Math.exp(-dt * k);
    const clamp = THREE.MathUtils.clamp;
    const fx = this.px + this.face[0] * this.S, fy = this.py + 0.47 * this.S;
    L.active += ((inside ? 1 : 0) - L.active) * ease(3);
    // where to look: the cursor when it is here, otherwise an idle wander
    const ix = Math.sin(t * 0.31) * 0.32 + Math.sin(t * 0.83 + 1.7) * 0.14, iy = Math.sin(t * 0.23 + 0.6) * 0.16 - 0.04;
    const cx = inside ? clamp((mx - fx) / (this.W * 0.36), -1, 1) : 0, cy = inside ? clamp((my - fy) / (this.H * 0.46), -1, 1) : 0;
    const tx = ix * (1 - L.active) + cx * L.active, ty = iy * (1 - L.active) + cy * L.active;
    // eyes lead, the head follows, then the eyes settle back toward centre
    L.yaw += (tx - L.yaw) * ease(3.4); L.pitch += (ty - L.pitch) * ease(3.4);
    L.roll += (tx * 0.07 + Math.sin(t * 0.6) * 0.008 - L.roll) * ease(2.6);
    L.gx += (clamp((tx - L.yaw * 0.45) * 1.5, -1, 1) - L.gx) * ease(13);
    L.gy += (clamp((ty - L.pitch * 0.45) * 1.5, -1, 1) - L.gy) * ease(13);

    // blinking: on a timer, on big eye movements, sometimes twice
    L.nextBlink -= dt;
    if (L.nextBlink <= 0 || (Math.abs(L.gx - L.lastGx) > 0.75 && L.blinkT[0] < 0)) {
      L.blinkT[0] = L.blinkT[1] = 0; L.lastGx = L.gx;
      L.nextBlink = Math.random() < 0.18 ? 0.32 : 2.2 + Math.random() * 4.2;
    }
    if (Math.abs(L.gx - L.lastGx) < 0.2) L.lastGx += (L.gx - L.lastGx) * ease(1);
    for (let i = 0; i < 2; i++) {
      if (L.blinkT[i] < 0) { L.blink[i] = 0; continue; }
      const b = (L.blinkT[i] += dt);                       // 70ms down, 40ms shut, 150ms up
      L.blink[i] = b < 0.07 ? b / 0.07 : b < 0.11 ? 1 : Math.max(0, 1 - (b - 0.11) / 0.15);
      if (b > 0.26) L.blinkT[i] = -1;
    }

    u.uHead.value.set(L.yaw, L.pitch, L.roll); u.uGaze.value.set(L.gx, L.gy);
    u.uBlink.value.set(L.blink[0], L.blink[1]); u.uBreath.value = Math.sin(t * 1.25);
  }

  setHover(side) { this.splitTarget = side === 'designer' ? 1 : side === 'coder' ? 0 : 0.5; }
  start() { this.started = true; }

  resize() {
    const r = this.el.getBoundingClientRect(); const W = r.width, H = r.height;
    if (!W || !H) return;
    this.W = W; this.H = H;
    const S = Math.min(H * 0.82, W * 1.5, Math.max(W * 0.62, H * 0.6));
    this.S = S;
    this.px = W / 2 - this.midline * S; this.py = H - S;
    this.uniforms.uRes.value.set(W, H);
    this.uniforms.uPortrait.value.set(this.px, this.py, S);
    const cw = Math.max(4.7, Math.min(5.9, W / 245)), ch = cw / 0.6;
    this.uniforms.uCell.value.set(cw, ch);
    const cols = Math.ceil(W / cw) + 1, rows = Math.ceil(H / ch) + 1;
    this.grid.focus = {
      c0: Math.floor(W / 2 / cw), c1: Math.floor(Math.min(W, this.px + S * 0.86) / cw),
      r0: Math.max(0, Math.floor((this.py + S * 0.05) / ch)), r1: Math.min(rows, Math.floor((this.py + S) / ch)),
    };
    this.grid.resize(cols, rows);
    this.uniforms.uGrid.value = this.grid.texture;
    this.uniforms.uGridSize.value.set(cols, rows);
    this.camera.aspect = W / H;
    this.camera.position.set(0, 0, H / 2 / Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)));
    this.camera.updateProjectionMatrix();
    this.paintUniforms.uPortrait.value.set(this.px, this.py, S);
    this.paintUniforms.uRes.value.set(W, H);
    this.paintUniforms.uDpr.value = this.stage?.dpr ?? 1;
    if (this.hairUniforms) this.hairUniforms.uWidth.value = Math.max(0.7, S / 900);
  }

  // portrait uv → overlay world space
  world(u, v, z = 0, out = new THREE.Vector3()) {
    return out.set(this.px + u * this.S - this.W / 2, this.H / 2 - (this.py + v * this.S), z);
  }

  update(dt, t, rect) {
    if (Math.abs(rect.width - this.W) > 1 || Math.abs(rect.height - this.H) > 1) this.resize();
    const u = this.uniforms, ptr = this.stage.pointer;
    const mx = ptr.x - rect.left, my = ptr.y - rect.top;
    const inside = mx >= 0 && my >= 0 && mx <= rect.width && my <= rect.height;
    u.uTime.value = t;
    u.uMouse.value.set(inside ? mx : -9999, inside ? my : -9999);
    u.uParallax.value.x += (-ptr.nx - u.uParallax.value.x) * Math.min(1, dt * 4);
    u.uParallax.value.y += (-ptr.ny - u.uParallax.value.y) * Math.min(1, dt * 4);
    this.updateLife(dt, t, mx, my, inside && ptr.x > -9000);
    if (this.started) this.intro = Math.min(1, this.intro + dt / 2.2);
    u.uIntro.value = this.intro; this.paintUniforms.uIntro.value = this.intro;

    // critically-damped spring for the split line
    const k = 46, c = 12.5;
    this.splitVel += ((this.splitTarget - this.split) * k - this.splitVel * c) * dt;
    this.split += this.splitVel * dt;
    u.uSplit.value = this.split; u.uSplitVel.value = Math.min(1, Math.abs(this.splitVel) * 0.5);

    // cursor trail (paint on the left, scrambling on the right)
    for (const p of this.trail) p.z *= Math.exp(-dt * 1.5);
    if (inside && Math.hypot(mx - this.lastTrail.x, my - this.lastTrail.y) > 22) {
      this.trailHead = (this.trailHead + 1) % TRAIL;
      this.trail[this.trailHead].set(mx, my, 1); this.lastTrail = { x: mx, y: my };
    }

    // glitch scheduler
    this.glitch *= Math.exp(-dt * 5.5);
    if (this.started && (this.nextGlitch -= dt) <= 0) {
      this.nextGlitch = rand(2.2, 6.5); this.glitch = 1; u.uSeed.value = Math.random() * 100; this.grid.glitch(rand(0.6, 1.4));
    }
    u.uGlitch.value = this.glitch < 0.02 ? 0 : this.glitch;
    if (this.started) this.grid.update(dt);

    // overlay
    this.paintUniforms.uTime.value = t;
    this.camera.position.x = ptr.nx * -26; this.camera.position.y = ptr.ny * 18; this.camera.lookAt(0, 0, 0);
    const W = this.W, H = this.H, tmp = this._v || (this._v = new THREE.Vector3());
    for (const b of this.birds) {
      b.mixer.update(dt * b.flap);
      const a = t * b.speed + b.phase;
      const x = THREE.MathUtils.clamp(b.cx + Math.cos(a) * b.ax + Math.sin(a * b.drift) * b.wander, -0.47, 0.47) * W;
      const y = (b.cy + Math.sin(a * 2) * b.ay) * H + Math.sin(a * 5) * 6;
      const dx = (-Math.sin(a) * b.ax + Math.cos(a * b.drift) * b.drift * b.wander) * W * b.speed, dy = Math.cos(a * 2) * 2 * b.ay * H * b.speed;
      b.holder.position.set(x, y, b.z);
      tmp.set(x + dx, y + dy * 0.6, b.z + Math.cos(a) * 30); b.holder.lookAt(tmp);
      b.holder.rotateZ(Math.sin(a) * 0.35 * Math.sign(b.speed));
      b.holder.scale.setScalar(H * b.size);
      b.uniforms.uOpacity.value = this.intro;
      // feed the paint stroke
      const hist = b.hist, step = H * b.size * 0.22;
      if (!b.primed) { for (const h of hist) h.copy(b.holder.position); b.primed = true; }
      hist[0].copy(b.holder.position);
      if (hist[0].distanceTo(hist[1]) > step) { for (let k = hist.length - 1; k > 0; k--) hist[k].copy(hist[k - 1]); }
      const arr = b.trail.geometry.attributes.position.array, width = H * b.size * 0.16, n = hist.length;
      for (let k = 0; k < n; k++) {
        const a0 = hist[Math.max(0, k - 1)], a1 = hist[Math.min(n - 1, k + 1)];
        let nx = -(a0.y - a1.y), ny = a0.x - a1.x; const len = Math.hypot(nx, ny) || 1; nx /= len; ny /= len;
        const w = width * (0.35 + 0.65 * Math.sin((k / (n - 1)) * Math.PI) ** 0.6), h = hist[k];
        arr.set([h.x + nx * w, h.y + ny * w, h.z, h.x - nx * w, h.y - ny * w, h.z], k * 6);
      }
      b.trail.geometry.attributes.position.needsUpdate = true;
    }
    for (const n of this.notes) {
      const life = (t * n.speed + n.phase) % 1;
      // notes ride the head's tilt (same roll about the neck as the shader)
      const nu = this.ear[0] - 0.02 - life * 0.3 + Math.sin(life * 9 * n.sway) * 0.015 - this.face[0];
      const nv = this.ear[1] - life * n.rise - Math.sin(life * Math.PI) * 0.05 - 0.86;
      const ra = -this.life.roll, rc = Math.cos(ra), rs = Math.sin(ra);
      this.world(this.face[0] + rc * nu - rs * nv, 0.86 + rs * nu + rc * nv, n.z, n.sprite.position);
      n.sprite.scale.setScalar(this.S * n.size * (0.5 + life * 0.9));
      n.sprite.material.opacity = Math.sin(life * Math.PI) ** 0.6 * this.intro * 0.95;
      n.sprite.material.rotation = Math.sin(life * 7 * n.sway) * 0.35;
    }
  }

  render(renderer, rect) {
    const stage = this.stage;
    if (!stage.setRect(rect)) return;
    renderer.render(this.quadScene, this.quadCam);
    renderer.render(this.hairScene, this.quadCam);          // strands place themselves in pixels; the camera is unused
    const s = THREE.MathUtils.clamp(this.split, 0, 1);
    renderer.clearDepth();
    if (s > 0.001 && stage.setRect(rect, 0, s)) {          // paper side: everything, lit
      this.camera.layers.enableAll(); this.scene.overrideMaterial = null;
      renderer.render(this.scene, this.camera);
    }
    if (s < 0.999 && stage.setRect(rect, s, 1)) {          // code side: birds only, as wireframes
      this.camera.layers.set(0); this.scene.overrideMaterial = this.wire;
      renderer.render(this.scene, this.camera);
      this.scene.overrideMaterial = null;
    }
  }
}
