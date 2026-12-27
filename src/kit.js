// Renderer, materials, geometry helpers and particles.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { clamp, damp } from './core.js';

const col = new THREE.Color();
export const paint = (g, c) => { col.set(c); const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = col.r; a[i * 3 + 1] = col.g; a[i * 3 + 2] = col.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
export const merge = (l) => { const r = mergeGeometries(l.map((g) => { const k = g.index ? g.toNonIndexed() : g; for (const n of Object.keys(k.attributes)) if (!['position', 'normal', 'color'].includes(n)) k.deleteAttribute(n); return k; })); return r; };
export const at = (g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { if (rx) g.rotateX(rx); if (ry) g.rotateY(ry); if (rz) g.rotateZ(rz); return g.translate(x, y, z); };
export const box = (w, h, d, r = .04, s = 3) => new RoundedBoxGeometry(w, h, d, s, Math.min(r, w / 2, h / 2, d / 2));
export const cyl = (a, b, h, s = 28) => new THREE.CylinderGeometry(a, b, h, s);
export const ball = (r, w = 24, h = 16) => new THREE.SphereGeometry(r, w, h);
export const cap = (r, l, s = 12) => new THREE.CapsuleGeometry(r, l, 6, s);
export const lathe = (pts, s = 40) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), s);
export const std = (color, rough = .7, metal = 0, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...o });
export const M = {
  vc: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .72 }), vs: new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .38, clearcoat: .5, clearcoatRoughness: .25 }),
  steel: std('#e4e7ea', .2, 1), brass: std('#d8a441', .24, 1), iron: std('#33363b', .48, .75), copper: std('#c9764a', .28, 1), wood: std('#8a5a38', .62), clay: std('#b8643c', .88), leaf: std('#7c8f3c', .7, 0, { side: THREE.DoubleSide }), cloth: std('#b3202c', .92), white: std('#fbf8f1', .5),
  glass: new THREE.MeshPhysicalMaterial({ color: '#eaf6ff', transparent: true, opacity: .14, roughness: .04, metalness: 0, clearcoat: 1, side: THREE.DoubleSide, depthWrite: false }),
};
export const mesh = (g, m, o = {}) => { const r = new THREE.Mesh(g, m); r.castShadow = o.cast !== false; r.receiveShadow = o.receive !== false; if (o.at) r.position.set(...o.at); return r; };
export const canvasTex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
export const glowTex = canvasTex(128, 128, (g) => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.22, 'rgba(255,255,255,.5)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); });
export const dotTex = canvasTex(64, 64, (g) => { const r = g.createRadialGradient(32, 32, 18, 32, 32, 31); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });
export const glow = (c, s, x, y, z, o = .5) => { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: c, transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false })); m.scale.setScalar(s); m.position.set(x, y, z); return m; };
export const signTex = (text, bg, fg, w = 512, h = 128, border = fg) => canvasTex(w, h, (g) => { g.fillStyle = bg; g.fillRect(0, 0, w, h); g.strokeStyle = border; g.lineWidth = h * .045; g.strokeRect(h * .07, h * .07, w - h * .14, h - h * .14); g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; let s = h * .56; do { g.font = `700 ${s}px "Anek Devanagari", "Noto Sans Devanagari", sans-serif`; s -= 2; } while (g.measureText(text).width > w * .86 && s > 10); g.fillText(text, w / 2, h * .54); });

// ---- a liquid surface that keeps the last six ripples
export function liquid(color, r, o = {}) {
  const g = new THREE.RingGeometry(.0001, r, 44, 16).rotateX(-Math.PI / 2), m = new THREE.MeshPhysicalMaterial({ color, roughness: .08, metalness: 0, clearcoat: 1, clearcoatRoughness: .04, envMapIntensity: 1.3, transparent: !!o.opacity, opacity: o.opacity || 1 }), U = { rp: { value: Array.from({ length: 6 }, () => new THREE.Vector4(0, 0, -9, 0)) }, lt: { value: 0 }, sw: { value: new THREE.Vector2() } }; let k = 0;
  m.onBeforeCompile = (s) => { Object.assign(s.uniforms, U); s.vertexShader = `uniform vec4 rp[6]; uniform float lt; uniform vec2 sw;
    vec3 rip(vec2 p){ vec3 r = vec3(0.); for(int i=0;i<6;i++){ float t = lt-rp[i].z; if(t<2.2){ vec2 d=p-rp[i].xy; float l=length(d)+.0001, w=(l-t*.75)*26., e=exp(-t*2.4)*exp(-pow((l-t*.75)*6.,2.))*rp[i].w; r.x+=sin(w)*e; r.yz+=d/l*cos(w)*26.*e; } } float a=lt*1.7; r.x+=(sin(p.x*9.+a)+cos(p.y*11.-a*1.2))*.0016; r.yz+=vec2(cos(p.x*9.+a)*9.,-sin(p.y*11.-a*1.2)*11.)*.0016; r.x+=dot(p,sw); r.yz+=sw; return r; }\n` + s.vertexShader.replace('#include <beginnormal_vertex>', 'vec3 rr = rip(position.xz); vec3 objectNormal = normalize(vec3(-rr.y, 1., -rr.z));').replace('#include <begin_vertex>', 'vec3 transformed = position + vec3(0., rr.x, 0.);'); };
  const w = new THREE.Mesh(g, m); w.receiveShadow = true; w.drop = (x, z, a = .02) => { U.rp.value[k].set(x, z, U.lt.value, a); k = (k + 1) % 6; }; w.tick = (dt) => { U.lt.value += dt; }; w.sway = U.sw.value; return w;
}

// ---- drops, crumbs, steam, sparks. One instanced mesh for solids, one point cloud for soft things
export class FX {
  constructor(scene, n = 260) {
    this.n = n; this.I = new THREE.InstancedMesh(ball(1, 8, 6), new THREE.MeshStandardMaterial({ roughness: .25 }), n); this.I.frustumCulled = false; this.I.castShadow = true; this.p = Array.from({ length: n }, () => ({ l: 0, x: 0, y: -9, z: 0, vx: 0, vy: 0, vz: 0, s: 0, g: 9, f: 0 })); this.k = 0; for (let i = 0; i < n; i++) this.I.setColorAt(i, col.set('#fff')); this.m = new THREE.Matrix4().makeScale(0, 0, 0); for (let i = 0; i < n; i++) this.I.setMatrixAt(i, this.m); scene.add(this.I);
    const N = this.N = 160, g = new THREE.BufferGeometry(); this.sp = new Float32Array(N * 3).fill(-99); this.sa = new Float32Array(N * 4); this.ss = new Float32Array(N); g.setAttribute('position', new THREE.BufferAttribute(this.sp, 3)); g.setAttribute('tint', new THREE.BufferAttribute(this.sa, 4)); g.setAttribute('size', new THREE.BufferAttribute(this.ss, 1)); this.q = Array.from({ length: N }, () => ({ l: 0 })); this.j = 0;
    this.px = { value: 900 }; this.P = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: { map: { value: glowTex }, px: this.px }, transparent: true, depthWrite: false, vertexShader: 'attribute vec4 tint; attribute float size; varying vec4 t; uniform float px; void main(){ t=tint; vec4 m=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*m; gl_PointSize=size*px/-m.z; }', fragmentShader: 'uniform sampler2D map; varying vec4 t; void main(){ float d=length(gl_PointCoord-.5)*2., k=1.-smoothstep(0.,1.,d); gl_FragColor=vec4(t.rgb, t.a*k); }' })); this.P.frustumCulled = false; this.P.renderOrder = 5; scene.add(this.P); this.floor = 0;
  }
  bit(x, y, z, vx, vy, vz, s, c, l = .7, g = 9) { const i = this.k = (this.k + 1) % this.n, p = this.p[i]; p.x = x; p.y = y; p.z = z; p.vx = vx; p.vy = vy; p.vz = vz; p.s = s; p.l = p.L = l; p.g = g; this.I.setColorAt(i, col.set(c)); this.dirty = true; }
  burst(v, c, n = 10, sp = 1.6, s = .02, up = 1.6) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, r = Math.random() * sp; this.bit(v.x, v.y, v.z, Math.cos(a) * r, up * (.5 + Math.random()), Math.sin(a) * r, s * (.5 + Math.random()), Array.isArray(c) ? c[Math.random() * c.length | 0] : c, .5 + Math.random() * .5); } }
  puff(x, y, z, o = {}) { const i = this.j = (this.j + 1) % this.N, q = this.q[i]; Object.assign(q, { x, y, z, vx: 0, vy: .35, vz: 0, s: .16, gr: .5, l: 1.4, L: 1.4, a: .16, r: 1, g: 1, b: 1 }, o); q.L = q.l; }
  steam(x, y, z, k = 1) { this.puff(x + (Math.random() - .5) * .2, y, z + (Math.random() - .5) * .2, { a: .1 * k, vy: .3 + Math.random() * .25, vx: (Math.random() - .5) * .08, s: .16, gr: .4, l: 1.6 }); }
  heart(v) { for (let i = 0; i < 5; i++) this.puff(v.x + (Math.random() - .5) * .3, v.y + .2, v.z + .2, { r: 1, g: .35, b: .45, a: .7, s: .07, gr: -.02, vy: .5 + Math.random() * .4, vx: (Math.random() - .5) * .5, l: .9 }); }
  tick(dt) {
    let any = false; for (let i = 0; i < this.n; i++) { const p = this.p[i]; if (p.l <= 0) { if (p.f) { p.f = 0; this.m.makeScale(0, 0, 0); this.I.setMatrixAt(i, this.m); any = true; } continue; } any = true; p.f = 1; p.l -= dt; p.vy -= p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.y < this.floor + p.s && p.vy < 0 && p.z > -.75) { p.y = this.floor + p.s * .5; p.vy *= -.22; p.vx *= .5; p.vz *= .5; } const s = p.s * Math.min(1, p.l * 5); this.m.makeScale(s, s, s); this.m.setPosition(p.x, p.y, p.z); this.I.setMatrixAt(i, this.m); }
    if (any) this.I.instanceMatrix.needsUpdate = true; if (this.dirty) { this.I.instanceColor.needsUpdate = true; this.dirty = false; }
    for (let i = 0; i < this.N; i++) { const q = this.q[i]; if (q.l <= 0) { this.sa[i * 4 + 3] = 0; continue; } q.l -= dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; q.s += q.gr * dt; const u = q.l / q.L; this.sp[i * 3] = q.x; this.sp[i * 3 + 1] = q.y; this.sp[i * 3 + 2] = q.z; this.sa[i * 4] = q.r; this.sa[i * 4 + 1] = q.g; this.sa[i * 4 + 2] = q.b; this.sa[i * 4 + 3] = q.a * Math.min(1, (1 - u) * 6) * u; this.ss[i] = Math.max(0, q.s); }
    const a = this.P.geometry.attributes; a.position.needsUpdate = a.tint.needsUpdate = a.size.needsUpdate = true;
  }
}

// ---- renderer. The street is drawn small, blurred like a real lens, then the counter is drawn sharp on top
const BLUR = `uniform sampler2D t; uniform vec2 px; uniform float r; varying vec2 u; void main(){ vec3 s=vec3(0.); float w=0.; for(int i=0;i<26;i++){ float k=float(i)+.5, d=sqrt(k/26.), a=k*2.39996; vec3 c=texture2D(t,u+vec2(cos(a),sin(a))*d*r*px).rgb; float l=1.+dot(c,vec3(.6)); s+=c*l; w+=l; } gl_FragColor=vec4(s/w,1.); }`;
const FIN = `uniform sampler2D t; varying vec2 u; void main(){ gl_FragColor=vec4(texture2D(t,u).rgb,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`;
export class Gfx {
  constructor(canvas, prefs) {
    this.prefs = prefs; const gl = this.gl = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = 1; gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFShadowMap; gl.autoClear = false;
    const pm = new THREE.PMREMGenerator(gl); this.env = pm.fromScene(new RoomEnvironment(), .03).texture; this.bg = new THREE.Scene(); this.fg = new THREE.Scene(); this.bg.environment = this.fg.environment = this.env; this.bg.environmentIntensity = .35; this.fg.environmentIntensity = .3; this.cam = new THREE.PerspectiveCamera(36, 1, .1, 90);
    const mk = () => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType }); this.a = mk(); this.b = mk(); this.qs = new THREE.Scene(); this.qc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); const vs = 'varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.,1.); }', sm = (f, u) => new THREE.ShaderMaterial({ vertexShader: vs, fragmentShader: f, uniforms: u, depthTest: false, depthWrite: false });
    this.blur = sm(BLUR, { t: { value: null }, px: { value: new THREE.Vector2() }, r: { value: 9 } }); this.fin = sm(FIN, { t: { value: null } }); this.fin.toneMapped = true; this.q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.blur); this.q.frustumCulled = false; this.qs.add(this.q);
    this.scale = 1; this.ft = 16; this.resize(); addEventListener('resize', () => this.resize());
  }
  resize() { const w = innerWidth, h = innerHeight; this.w = w; this.h = h; const q = { low: 1, auto: 1.75, high: 2 }[this.prefs.quality] || 1.75, d = Math.min(devicePixelRatio || 1, q) * this.scale; this.gl.setPixelRatio(d); this.gl.setSize(w, h, false); const bw = Math.round(Math.min(720, w * .5)), bh = Math.round(bw * h / w); this.a.setSize(bw, bh); this.b.setSize(bw, bh); this.blur.uniforms.px.value.set(1 / bw, 1 / bh); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); this.onresize && this.onresize(); }
  adapt(ms) { if (this.prefs.quality !== 'auto') return; this.ft = damp(this.ft, clamp(ms, 4, 80), 1.2, ms / 1000); this.tk = (this.tk || 0) + 1; if (this.tk < 100) return; if (this.ft > 23 && this.scale > .55) { this.scale -= .12; this.tk = 0; this.resize(); } else if (this.ft < 17.2 && this.scale < 1) { this.scale = Math.min(1, this.scale + .06); this.tk = 40; this.resize(); } }
  street(r = 9) { const gl = this.gl; gl.shadowMap.enabled = false; const tm = gl.toneMapping; gl.toneMapping = THREE.NoToneMapping; gl.setRenderTarget(this.a); gl.clear(); gl.render(this.bg, this.cam); this.q.material = this.blur; this.blur.uniforms.t.value = this.a.texture; this.blur.uniforms.r.value = r * this.a.width / 640; gl.setRenderTarget(this.b); gl.render(this.qs, this.qc); this.blur.uniforms.t.value = this.b.texture; this.blur.uniforms.r.value *= .34; gl.setRenderTarget(this.a); gl.render(this.qs, this.qc); gl.setRenderTarget(null); gl.toneMapping = tm; gl.shadowMap.enabled = true; gl.clear(); this.q.material = this.fin; this.fin.uniforms.t.value = this.a.texture; gl.render(this.qs, this.qc); gl.clearDepth(); }
  draw(r) { this.street(r); this.gl.render(this.fg, this.cam); }
  sharp(scene, cam) { this.gl.clear(); this.gl.render(scene, cam); }
}
