import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshSurfaceSampler } from 'three/examples/jsm/math/MeshSurfaceSampler.js';

const loader = new GLTFLoader();
const cache = new Map();
export function loadModel(name) {
  if (!cache.has(name)) cache.set(name, loader.loadAsync(`${import.meta.env.BASE_URL}models/${name}.glb`));
  return cache.get(name);
}

// Turns a model into particles. Every mesh is replaced by points scattered over its surface, coloured
// from its material and parented to it, so the points ride the same joints and baked animation as the
// mesh did. Returns the uniforms that drive them.
function particleize(model) {
  const uniforms = { uTime: { value: 0 }, uPx: { value: 600 }, uAppear: { value: 0 } };
  const material = new THREE.ShaderMaterial({
    uniforms, toneMapped: false,
    vertexShader: /* glsl */ `
      attribute vec3 color; attribute vec4 aSeed; attribute float aGlow;      // aSeed.w = diameter in model units
      uniform float uTime, uPx, uAppear; varying vec3 vCol; varying float vShow;
      void main() {
        vec3 n = normal, p = position; float t = uTime;
        vec4 mv0 = modelViewMatrix * vec4(p, 1.);
        // a band of light climbs the scene every few seconds; particles lift off the surface as it passes
        float wave = exp(-pow((mv0.y - (mod(t * .42 + .5, 3.4) - 1.7)) / .13, 2.));
        p += n * (.003 * sin(t * 1.7 + aSeed.x * 40.) + .009 * wave);
        // one particle in twenty is loose: it peels away along the surface normal, drifts up and returns
        float loose = step(.955, aSeed.y), life = fract(t * (.1 + aSeed.z * .09) + aSeed.x);
        p += loose * (n * (.012 + .075 * life) + vec3(sin(t * .8 + aSeed.x * 20.) * .02, .07 * life, 0.) * life);
        // arriving: the figure condenses out of a loose cloud
        float k = clamp(uAppear * 1.7 - aSeed.x * .7, 0., 1.); k = k * k * (3. - 2. * k);
        p = mix(p + (aSeed.xyz - .5) * 1.1 + n * .35, p, k);
        vec4 mv = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mv;
        float sc = length(modelViewMatrix[0].xyz);                             // follows the mesh's own animated scale
        float px = aSeed.w * sc * uPx / -mv.z * (1. - loose * life * .7) * (.55 + .45 * k) * (1. + .5 * wave);
        gl_PointSize = px; vShow = step(.7, px);
        vec3 N = normalize(normalMatrix * n), V = normalize(-mv.xyz);
        float diff = max(dot(N, normalize(vec3(.35, .7, .6))), 0.), rim = pow(1. - max(dot(N, V), 0.), 2.6);
        float tw = .86 + .14 * sin(t * (2. + aSeed.z * 3.) + aSeed.x * 50.);
        vec3 c = color * (.6 + .6 * diff) * tw + vec3(.018, .02, .03) + rim * vec3(.07, .11, .2);
        c = mix(vec3(dot(c, vec3(.3, .59, .11))), c, 1.18);                    // keep the clothes their own colour
        c += (color * .4 + .06) * wave;
        vCol = mix(c, color * 1.3 * tw, aGlow);
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vCol; varying float vShow;
      void main() {
        float d = length(gl_PointCoord - .5);
        if (d > .5 || vShow < .5) discard;
        gl_FragColor = vec4(vCol * (1. - .4 * smoothstep(.15, .5, d)), 1.);
        #include <colorspace_fragment>
      }`,
  });
  model.updateWorldMatrix(true, true);
  const meshes = []; model.traverse((o) => { if (o.isMesh) meshes.push(o); });
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), pos = new THREE.Vector3(), nrm = new THREE.Vector3(), col = new THREE.Color();
  for (const mesh of meshes) {
    const m = mesh.material;
    if (m.transparent && m.opacity < 0.5) continue;                            // the contact shadow stays a soft disc
    let head = false, body = false;
    for (let q = mesh.parent; q; q = q.parent) { if (q.name === 'av_head') head = true; if (q.name?.startsWith('av_')) body = true; }
    // surface area as it sits in the scene decides how many particles the mesh gets
    const g = mesh.geometry, P = g.attributes.position, I = g.index; let area = 0;
    for (let i = 0, n = I ? I.count : P.count; i < n; i += 3) {
      a.fromBufferAttribute(P, I ? I.getX(i) : i).applyMatrix4(mesh.matrixWorld);
      b.fromBufferAttribute(P, I ? I.getX(i + 1) : i + 1).applyMatrix4(mesh.matrixWorld);
      c.fromBufferAttribute(P, I ? I.getX(i + 2) : i + 2).applyMatrix4(mesh.matrixWorld);
      area += b.sub(a).cross(c.sub(a)).length() / 2;
    }
    const density = head ? 24000 : body ? 9500 : 5200, size = head ? 0.0118 : body ? 0.0185 : 0.019;
    const count = Math.max(head ? 70 : 30, Math.min(9000, Math.round(area * density)));
    const sampler = new MeshSurfaceSampler(mesh).build();
    const p3 = new Float32Array(count * 3), n3 = new Float32Array(count * 3), c3 = new Float32Array(count * 3), s4 = new Float32Array(count * 4), gl = new Float32Array(count);
    const glow = m.emissive && m.emissiveIntensity > 0 && (m.emissive.r + m.emissive.g + m.emissive.b) > 0.05 ? 1 : 0;
    for (let i = 0; i < count; i++) {
      sampler.sample(pos, nrm);
      p3.set([pos.x, pos.y, pos.z], i * 3); n3.set([nrm.x, nrm.y, nrm.z], i * 3);
      col.copy(m.color); if (glow) col.lerp(m.emissive, 0.5);
      const v = 0.9 + Math.random() * 0.2; c3.set([col.r * v, col.g * v, col.b * v], i * 3);
      s4.set([Math.random(), Math.random(), Math.random(), size * (0.75 + Math.random() * 0.5)], i * 4); gl[i] = glow;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(p3, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(n3, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(c3, 3)); geo.setAttribute('aSeed', new THREE.BufferAttribute(s4, 4));
    geo.setAttribute('aGlow', new THREE.BufferAttribute(gl, 1));
    const pts = new THREE.Points(geo, material); pts.frustumCulled = false; mesh.add(pts);
    mesh.material = HIDDEN;                                                     // the mesh still carries the animation; only its points draw
  }
  return uniforms;
}
const HIDDEN = new THREE.MeshBasicMaterial({ visible: false });

// An animated GLB living inside a DOM placeholder. It plays its baked clip, leans
// toward the cursor, speeds up on hover, spins with scroll and when clicked.
export class IconView {
  constructor(el, gltf, env) {
    this.el = el; this.margin = 40;
    this.hoverEl = el.closest('[data-hover]') || el;
    this.scene = new THREE.Scene(); this.scene.environment = env; this.scene.environmentIntensity = 0.9;
    const key = new THREE.DirectionalLight(0xfff1dc, 2.6); key.position.set(2.5, 4, 5); this.scene.add(key);
    const rim = new THREE.DirectionalLight(0x6fa8ff, 2.2); rim.position.set(-4, 1.5, -3); this.scene.add(rim);
    this.camera = new THREE.PerspectiveCamera(26, 1, 0.1, 50);

    const model = gltf.scene.clone(true);
    const box = new THREE.Box3().setFromObject(model), size = box.getSize(new THREE.Vector3());
    model.position.sub(box.getCenter(new THREE.Vector3()));
    this.fit = new THREE.Group(); this.fit.add(model); this.fit.scale.setScalar(2 / (Math.max(size.x, size.y, size.z) * 1.12));
    this.pivot = new THREE.Group(); this.pivot.add(this.fit); this.scene.add(this.pivot);
    this.mixer = new THREE.AnimationMixer(model);
    if (gltf.animations[0]) this.mixer.clipAction(gltf.animations[0]).play();
    if ('particles' in el.dataset) this.particles = particleize(model);

    this.hover = 0; this.spin = 0; this.spinVel = 0; this.lean = new THREE.Vector2(); this.appear = 0;
    this.baseTilt = parseFloat(el.dataset.tilt ?? '0.12'); this.phase = Math.random() * 10;
    this.still = 'still' in el.dataset;                    // character scenes: lean toward the cursor, never spin
    this.zoom = parseFloat(el.dataset.zoom ?? '1');
    if (!this.still) this.hoverEl.addEventListener('click', () => { this.spinVel += 14; });
  }

  update(dt, t, rect) {
    const ptr = this.stage.pointer, h = this.hoverEl.getBoundingClientRect();
    const over = ptr.x >= h.left && ptr.x <= h.right && ptr.y >= h.top && ptr.y <= h.bottom;
    this.hover += ((over ? 1 : 0) - this.hover) * Math.min(1, dt * 7);
    this.appear += (1 - this.appear) * Math.min(1, dt * (this.particles ? 1.1 : 3));
    this.mixer.update(dt * (this.still ? 1 : 1 + this.hover * 1.8));

    const cx = rect.left + rect.width / 2, cy = rect.top + rect.height / 2;
    const lx = THREE.MathUtils.clamp((ptr.x - cx) / this.stage.width, -1, 1), ly = THREE.MathUtils.clamp((ptr.y - cy) / this.stage.height, -1, 1);
    this.lean.x += (lx - this.lean.x) * Math.min(1, dt * 5); this.lean.y += (ly - this.lean.y) * Math.min(1, dt * 5);
    if (!this.still) this.spinVel += this.stage.scroll.v * dt * 0.02;
    this.spinVel *= Math.exp(-dt * 2.6); this.spin += this.spinVel * dt;

    if (this.still) {
      this.pivot.rotation.set(this.baseTilt + this.lean.y * 0.12, -0.12 + this.lean.x * 0.42, 0);
    } else {
      this.pivot.rotation.set(this.baseTilt + this.lean.y * 0.4, this.spin + this.lean.x * 0.6 + Math.sin(t * 0.5 + this.phase) * 0.1, 0);
      this.pivot.position.y = Math.sin(t * 1.1 + this.phase) * 0.035;
    }
    const e = this.particles ? 1 : 1 - (1 - this.appear) ** 3;
    if (this.particles) {
      this.particles.uTime.value = t; this.particles.uAppear.value = this.appear;
      this.particles.uPx.value = (rect.height * this.stage.dpr) / (2 * Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)));
    }
    this.pivot.scale.setScalar(e * (1 + this.hover * (this.still ? 0.03 : 0.1)));

    const aspect = rect.width / rect.height;
    if (aspect !== this.aspect) {
      this.aspect = this.camera.aspect = aspect;
      const fit = 1.1 / Math.sin(THREE.MathUtils.degToRad(this.camera.fov / 2));
      this.camera.position.set(0, 0, fit / Math.min(1, aspect) / this.zoom); this.camera.updateProjectionMatrix();
    }
  }

  onVisible(v) { if (v) this.appear = Math.min(this.appear, this.particles ? 0 : 0.2); }

  render(renderer, rect) {
    if (!this.stage.setRect(rect)) return;
    renderer.clearDepth();
    renderer.render(this.scene, this.camera);
  }
}
