import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

// One fixed, full-viewport WebGL canvas. Every 3D thing on the page is a "view":
// a DOM element whose on-screen rectangle becomes a scissored viewport.
export class Stage {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.autoClear = false;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.views = [];
    this.pointer = { x: -9999, y: -9999, nx: 0, ny: 0, down: false, speed: 0 };
    this.scroll = { y: 0, v: 0 };
    this.last = performance.now();
    this.time = 0;

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

    this.resize = this.resize.bind(this);
    this.frame = this.frame.bind(this);
    window.addEventListener('resize', this.resize);
    window.addEventListener('pointermove', (e) => {
      const p = this.pointer;
      p.speed = Math.min(1, p.speed + Math.hypot(e.clientX - p.x, e.clientY - p.y) / 240);
      p.x = e.clientX; p.y = e.clientY;
      p.nx = (e.clientX / window.innerWidth) * 2 - 1;
      p.ny = (e.clientY / window.innerHeight) * 2 - 1;
    }, { passive: true });
    window.addEventListener('pointerdown', () => { this.pointer.down = true; });
    window.addEventListener('pointerup', () => { this.pointer.down = false; });
    this.resize();
  }

  add(view) { this.views.push(view); view.stage = this; view.resize?.(this.width, this.height, this.dpr); return view; }

  resize() {
    this.width = window.innerWidth; this.height = window.innerHeight;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.renderer.setPixelRatio(this.dpr);
    this.renderer.setSize(this.width, this.height, false);
    for (const v of this.views) v.resize?.(this.width, this.height, this.dpr);
  }

  // Sets viewport + scissor for a DOM rect (optionally only a horizontal slice of it).
  setRect(rect, from = 0, to = 1) {
    const { renderer, height, width } = this;
    const y = height - rect.bottom;
    renderer.setViewport(rect.left, y, rect.width, rect.height);
    const x0 = Math.max(0, rect.left + rect.width * from);
    const x1 = Math.min(width, rect.left + rect.width * to);
    const y0 = Math.max(0, y), y1 = Math.min(height, y + rect.height);
    if (x1 <= x0 || y1 <= y0) return false;
    renderer.setScissor(x0, y0, x1 - x0, y1 - y0);
    return true;
  }

  frame() {
    const now = performance.now();
    const dt = Math.min((now - this.last) / 1000, 0.05); this.last = now;
    try { this.beforeFrame?.(now); } catch (err) { console.error(err); }
    this.time += dt;
    const r = this.renderer;
    this.pointer.speed *= 0.92;
    r.setScissorTest(false);
    r.clear();
    r.setScissorTest(true);
    for (const view of this.views) {
      const rect = view.el.getBoundingClientRect();
      const margin = view.margin ?? 80;
      const visible = rect.bottom > -margin && rect.top < this.height + margin && rect.width > 0 && rect.height > 0;
      if (visible !== view.visible) { view.visible = visible; view.onVisible?.(visible); }
      if (!visible || view.broken) continue;
      // one view failing must not stop the frame loop for everything else on the page
      try { view.update(dt, this.time, rect); view.render(r, rect); }
      catch (err) { view.broken = true; console.error('3D view disabled after an error:', err); }
    }
  }

  start() { this.renderer.setAnimationLoop(this.frame); }
}
