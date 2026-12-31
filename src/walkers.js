// People on the street. Each one is on the way from home to the shop they chose, along the same roads the model uses.
import * as THREE from 'three';
import { paint, merge } from './kit.js';
import { real } from './photo.js';

const SHIRT = ['#c8452f', '#2f6fb5', '#e0a92e', '#3f8f5b', '#8a4f9e', '#f1ede2', '#d9708a', '#3b4657', '#e67e35', '#5aa7a0'], D = new THREE.Object3D(), C = new THREE.Color();
const smooth = (p) => { for (let k = 0; k < 2; k++) { const o = [p[0]]; for (let i = 1; i < p.length; i++) { const a = p[i - 1], b = p[i]; o.push([a[0] * .75 + b[0] * .25, a[1] * .75 + b[1] * .25], [a[0] * .25 + b[0] * .75, a[1] * .25 + b[1] * .75]); } o.push(p[p.length - 1]); p = o; } return p; };
export class Walkers {
  constructor(scene) {
    this.max = 110; this.n = 0; this.w = []; const body = merge([paint(new THREE.CapsuleGeometry(.036, .075, 3, 7).translate(0, .125, 0), '#ffffff'), paint(new THREE.CylinderGeometry(.026, .03, .085, 6).translate(0, .045, 0), '#4a4f5c')]), head = merge([paint(new THREE.SphereGeometry(.03, 8, 6).translate(0, .235, 0), '#b9835a'), paint(new THREE.SphereGeometry(.032, 8, 5, 0, 6.3, 0, 1.6).translate(0, .24, -.004), '#1f1a1c')]);
    const m = real(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8 }), { key: 'folk', color: '' }); this.B = new THREE.InstancedMesh(body, m, this.max); this.H = new THREE.InstancedMesh(head, m, this.max); for (const I of [this.B, this.H]) { I.frustumCulled = false; I.castShadow = false; I.count = 0; scene.add(I); } for (let i = 0; i < this.max; i++) this.B.setColorAt(i, C.set(SHIRT[i % SHIRT.length]));
  }
  clear() { this.w = []; this.B.count = this.H.count = 0; this.g = null; }
  // what the engine knows: shops near the camera and who is walking to them
  spawn(g, c, x, z, rad) {
    const S = g.S, N = g.net(c), P = N.m.plots, t = S.cities[c], ty = this.ty || (this.ty = ['kirana', 'chemist', 'sweet', 'fashion', 'hard', 'dhaba', 'elec']); for (let k = 0; k < 6; k++) { const T = ty[Math.random() * ty.length | 0], m = g.market(c, T), near = m.L.filter((s) => Math.hypot(P[s.i].x - x, P[s.i].z - z) < rad + 9); if (!near.length) continue; const s = near[Math.random() * near.length | 0], y = g.dyn(c), l = []; let sum = 0; for (let b = 0; b < N.L.length; b++) { let v = 0; for (let q = 0; q < 3; q++) v += y.pop[b] * N.L[b].mix[q] * Math.exp(g.pull(s, b, q, N)) / m.den[b * 3 + q]; sum += v; l.push(v); } let u = Math.random() * sum, h = 0, p = null; while (h < l.length - 1 && (u -= l[h]) > 0) h++;
      // someone from that neighbourhood who really would choose this shop
      for (let q = 0; q < 5 && !p; q++) { const o = g.someone(c, 100 + (Math.random() * 1e6 | 0), h), z = g.choice(o, T, c); if (z && z.a.s.i === s.i) p = o; }
      let r = N.path(h, s.q); if (!r || r.length < 5) continue; r = smooth(r.slice(-46)); let L = 0; const d = [0]; for (let i = 1; i < r.length; i++) d.push(L += Math.hypot(r[i][0] - r[i - 1][0], r[i][1] - r[i - 1][1])); const back = Math.random() < .35, pl = P[s.i]; return { r, d, L, s: back ? L : Math.random() * L * .8, v: (.3 + Math.random() * .16) * (back ? -1 : 1), side: (Math.random() < .5 ? 1 : -1) * (.16 + Math.random() * .1), i: 1, f: 0, p, T, c, x: pl.x, z: pl.z, ph: Math.random() * 6 }; }
    return null;
  }
  tick(dt, t, g, c, x, z, R, life) {
    const on = g && R < 52 && life > 0, want = on ? Math.min(this.max, Math.round((R < 24 ? 46 : 80) * life)) : 0; if (!on) { this.B.count = this.H.count = 0; return; } if (this.w.length > want) this.w.length = want; const rad = R * .5; let born = 0;
    for (let i = this.w.length - 1; i >= 0; i--) { const w = this.w[i]; w.s += w.v * dt; if (w.s <= 0 || w.s >= w.L || Math.hypot(w.px - x, w.pz - z) > rad * 2.4 + 6) { this.w[i] = this.w[this.w.length - 1]; this.w.pop(); } } while (this.w.length < want && born++ < 2) { const w = this.spawn(g, c, x, z, rad); if (w) this.w.push(w); }
    let k = 0; for (const w of this.w) { while (w.i < w.r.length - 1 && w.d[w.i] < w.s) w.i++; while (w.i > 1 && w.d[w.i - 1] > w.s) w.i--; const a = w.r[w.i - 1], b = w.r[w.i], L = w.d[w.i] - w.d[w.i - 1] || 1, u = (w.s - w.d[w.i - 1]) / L, dx = (b[0] - a[0]) / L, dz = (b[1] - a[1]) / L; w.f = Math.min(1, w.f + dt * 2); w.px = a[0] + (b[0] - a[0]) * u - dz * w.side; w.pz = a[1] + (b[1] - a[1]) * u + dx * w.side; const bob = Math.abs(Math.sin(t * 9 + w.ph)) * .012, sc = w.f * Math.min(1, (w.L - Math.min(w.s, w.L - .01)) * 3) * 1.25; D.position.set(w.px, bob, w.pz); D.rotation.set(0, Math.atan2(dx * Math.sign(w.v), dz * Math.sign(w.v)), Math.sin(t * 9 + w.ph) * .05); D.scale.setScalar(Math.max(.01, sc)); D.updateMatrix(); this.B.setMatrixAt(k, D.matrix); this.H.setMatrixAt(k, D.matrix); w.k = k++; }
    this.B.count = this.H.count = k; this.B.instanceMatrix.needsUpdate = this.H.instanceMatrix.needsUpdate = true;
  }
}
// ---------- light on the streets: how many people pass, or where a shop's customers live
export class Glow {
  constructor(scene) { this.scene = scene; this.m = null; this.k = 0; }
  set(o) {
    if (this.m) { this.scene.remove(this.m); this.m.geometry.dispose(); this.m.material.map.dispose(); this.m.material.dispose(); this.m = null; } if (!o) return; const N = o.net.N, n = N * N, A = new Uint8Array(n * 4);
    if (o.k === 'flow') { let hi = 1; const s = Array.from(o.v).sort((a, b) => b - a); hi = s[Math.floor(n * .006)] || 1; for (let i = 0; i < n; i++) { const u = Math.min(1, Math.pow(o.v[i] / hi, .5)); A[i * 4] = 120 + 135 * Math.min(1, u * 1.6); A[i * 4 + 1] = 30 + 170 * u * u; A[i * 4 + 2] = 20 + 40 * u; A[i * 4 + 3] = u < .06 ? 0 : 40 + 215 * Math.min(1, u * 1.5); } }
    else { const j = o.sh.L.findIndex((x) => x.me === o.id), sh = j >= 0 && o.sh.sh[j], L = o.net.L; if (!sh) return; const v = L.map((b, k) => sh[k * 3] * b.mix[0] + sh[k * 3 + 1] * b.mix[1] + sh[k * 3 + 2] * b.mix[2]), hi = Math.max(...v, .01), H = o.net.half, c = 2 * H / N; for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) { const px = (x + .5) * c - H, pz = (z + .5) * c - H; let s = 0, w = 0; for (let k = 0; k < L.length; k++) { const d = (L[k].x - px) ** 2 + (L[k].z - pz) ** 2; if (d > 700) continue; const e = 1 / (d + 12); s += v[k] * e; w += e; } const u = w ? s / w / hi : 0, i = (z * N + x) * 4; A[i] = 176; A[i + 1] = 22; A[i + 2] = 40; A[i + 3] = Math.round(Math.pow(u, .8) * 205); } }
    const t = new THREE.DataTexture(A, N, N, THREE.RGBAFormat); t.colorSpace = THREE.SRGBColorSpace; t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; const g = new THREE.PlaneGeometry(2 * o.net.half, 2 * o.net.half).rotateX(-Math.PI / 2), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i));
    const m = new THREE.MeshBasicMaterial({ map: t, depthTest: false, depthWrite: false, fog: false, toneMapped: false, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor }); this.m = new THREE.Mesh(g, m); this.m.renderOrder = -8; this.m.frustumCulled = false; this.scene.add(this.m);
  }
}
