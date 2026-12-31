// Light, air and photographed surfaces. The pictures were taken from real 3D shapes, one for each side the light can come from
// (art/*.py); here the sun of this hour says how much of each to take. The sky is a table made from an atmosphere that scatters
// light many times. Everything is in real units of light, then developed like film.
import * as THREE from 'three';
import { clamp, lerp, smooth } from './core.js';
import { SIGN } from './signs.js';

const P = 128, V3 = THREE.Vector3;
export const TREES = [['neem', 9.6, 11.46], ['mango', 8.6, 13.39], ['peepal', 12.8, 17.69], ['ashoka', 10, 10.2], ['gulmohar', 6.6, 15.38], ['eucalyptus', 13.8, 14.08], ['coconut', 12.6, 12.85], ['date', 7.8, 7.96], ['amaltas', 8, 10.61], ['bush', 1.7, 4.03], ['wheat', 1, 2.92], ['greens', .45, 2.76], ['cane', 2.6, 5], ['tea', .8, 3.02], ['marigold', .5, 2.85]].map(([n, h, w]) => ({ n, h: h / 14, w: w / 14 }));
export const G = { TAR: 0, SLAB: 1, PAVE: 2, LAWN: 3, DRY: 4, SOIL: 5, SAND: 6, CROP: 7, STONE: 8, ROOF: 9, WHITE: 10, TILE: 11, CLAY: 12, TIN: 13, BALLAST: 14, YARD: 15 };
const blank = () => { const t = new THREE.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1); t.needsUpdate = true; return t; }, blankA = () => { const t = new THREE.DataArrayTexture(new Uint8Array([128, 128, 128, 255]), 1, 1, 1); t.needsUpdate = true; return t; };
// what every material shares about this moment
export const LU = { uSky: { value: blank() }, uOpen: { value: blank() }, uOpenB: { value: new THREE.Vector4(1, 0, 0, 0) }, uNoise: { value: blank() }, uGround: { value: blankA() }, uFrontC: { value: blankA() }, uFrontL: { value: blankA() }, uFrontM: { value: blankA() }, uSigns: { value: blank() }, uTreeC: { value: blankA() }, uTreeL: { value: blankA() }, uTreeM: { value: blankA() },
  uSun: { value: new V3(0, 1, 0) }, uKey: { value: new V3(0, 1, 0) }, uSunC: { value: new V3(1, 1, 1) }, uNightK: { value: 0 }, uSH: { value: Array.from({ length: 9 }, () => new V3()) }, uHaze: { value: new THREE.Vector4(.001, .6, .3, 0) }, uClock: { value: 0 }, uWetK: { value: 0 }, uHour: { value: 12 }, uUp: { value: new V3() }, uFine: { value: 1 } };

export const GLSL = `
uniform sampler2D uSky, uOpen, uNoise; uniform mediump sampler2DArray uGround; uniform vec4 uOpenB, uHaze; uniform vec3 uSun, uKey, uSunC, uSH[9]; uniform float uNightK, uClock, uWetK, uHour, uFine;
float h2(vec2 p){ p = fract(p * vec2(.1031, .1973)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x * 7.13); }
// the light that falls on a surface from all of the sky
vec3 irrad(vec3 q){ vec3 n = vec3(q.x, q.z, q.y); return max(uSH[0] + uSH[1] * n.y + uSH[2] * n.z + uSH[3] * n.x + uSH[4] * (n.x * n.y) + uSH[5] * (n.y * n.z) + uSH[6] * (3. * n.z * n.z - 1.) + uSH[7] * (n.x * n.z) + uSH[8] * (n.x * n.x - n.y * n.y), vec3(0.)); }
vec3 skyAt(vec3 d){ vec2 h = normalize(d.xz + 1e-5), s = normalize(uSun.xz + 1e-5); float el = asin(clamp(d.y, 0., 1.)), az = acos(clamp(dot(h, s), -1., 1.)); return texture2D(uSky, vec2(pow(az / 3.14159, .66667), sqrt(el / 1.5708)) * (31. / 32.) + .5 / 32.).rgb; }
// how much of the sky a place can see, from the heights of the buildings around it
float openAt(vec3 p){ vec4 o = texture2D(uOpen, p.xz * uOpenB.x + .5) * uOpenB.y; float a = max(o.r - p.y, 0.), b = max(o.g - p.y, 0.); return 1. / (1. + a * 1.1 + b * .85); }
float cloudAt(vec3 p){ return 1. - uHaze.z * smoothstep(.47, .66, texture2D(uNoise, p.xz * .0045 + vec2(uClock * .0011, uClock * .0004)).b); }
vec3 around(vec3 p, vec3 n, float ao){ float v = openAt(p) * ao; vec3 bounce = (uSunC * max(uSun.y, 0.) * .55 + uSH[0]) * vec3(.24, .21, .17); return irrad(n) * v + bounce * (.5 - .5 * n.y) * (.35 + .65 * v) + bounce * .10; }
// the air between here and there takes some light away and adds its own
vec3 airTo(vec3 c, vec3 p){ vec3 r = p - cameraPosition; float d = length(r), T = exp(-uHaze.x * d); return c * T + skyAt(normalize(vec3(r.x, d * .07, r.z))) * uHaze.y * (1. - T); }
// land photographed from above, at two sizes and two angles so that no pattern repeats
vec3 land(float l, vec2 p){ vec3 a = texture(uGround, vec3(p * .6667, l)).rgb; if (uFine < .5) return a; vec3 b = texture(uGround, vec3(mat2(.8, .6, -.6, .8) * p * .131 + .37, l)).rgb; return sqrt(a * b); }
`;
const FILM = `vec3 CustomToneMapping( vec3 color ) {
  const mat3 I = mat3( vec3( 0.856627153315983, 0.137318972929847, 0.11189821299995 ), vec3( 0.0951212405381588, 0.761241990602591, 0.0767994186031903 ), vec3( 0.0482516061458583, 0.101439036467562, 0.811302368396859 ) );
  const mat3 O = mat3( vec3( 1.1271005818144368, - 0.1413297634984383, - 0.14132976349843826 ), vec3( - 0.11060664309660323, 1.157823702216272, - 0.11060664309660294 ), vec3( - 0.016493938717834573, - 0.016493938717834257, 1.2519364065950405 ) );
  color = I * ( LINEAR_SRGB_TO_LINEAR_REC2020 * ( color * toneMappingExposure ) ); color = clamp( ( log2( max( color, 1e-10 ) ) + 12.47393 ) / 16.5, 0.0, 1.0 ); color = agxDefaultContrastApprox( color );
  color = pow( max( color, 0.0 ), vec3( 1.32 ) ) * 1.07; float l = dot( color, vec3( 0.2126, 0.7152, 0.0722 ) ); color = max( vec3( 0.0 ), l + ( color - l ) * 1.42 ); // a little more contrast and colour, as on slide film
  color = pow( max( vec3( 0.0 ), O * color ), vec3( 2.2 ) ); return clamp( LINEAR_REC2020_TO_LINEAR_SRGB * color, 0.0, 1.0 ); }`;
export const film = () => { const c = THREE.ShaderChunk; if (!c.tonemapping_pars_fragment.includes('slide film')) c.tonemapping_pars_fragment = c.tonemapping_pars_fragment.replace('vec3 CustomToneMapping( vec3 color ) { return color; }', FILM); };

// Turns a standard material into one that lives in this light. color: how its colour is found. ao, sunK, mirror, glow may be set in there
export function real(m, o = {}) {
  m.fog = false; m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, LU, o.uniforms || {}); s.vertexShader = `${o.vpars || ''}varying vec3 vWp;\n` + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n${o.vmain || ''}`).replace('#include <project_vertex>', '#include <project_vertex>\nvec4 wq = vec4(transformed, 1.);\n#ifdef USE_INSTANCING\nwq = instanceMatrix * wq;\n#endif\nvWp = (modelMatrix * wq).xyz;');
    const L = THREE.ShaderChunk.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );', 'getDirectionalLightInfo( directionalLight, directLight ); directLight.color *= sunK * cloudAt(vWp);');
    s.fragmentShader = `${GLSL}${o.pars || ''}varying vec3 vWp;\n` + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>\nfloat ao = 1., sunK = 1., mirror = 0.; vec3 glow = vec3(0.), Nw = normalize(inverseTransformDirection(normalize(vNormal), viewMatrix)), Vw = normalize(cameraPosition - vWp);\n#ifdef DOUBLE_SIDED\nif (!gl_FrontFacing) Nw = -Nw;\n#endif\n${o.color || ''}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n${o.rough || ''}`)
      .replace('#include <lights_fragment_begin>', `${L}\n irradiance = around(vWp, Nw, ao);\n { vec3 Rw = reflect(-Vw, Nw); Rw.y = abs(Rw.y); float up = openAt(vWp); if (mirror > .01) { float F = .045 + .955 * pow(1. - max(dot(Nw, Vw), 0.), 5.); totalEmissiveRadiance += min(skyAt(Rw), vec3(7.)) * F * mirror * (.35 + .65 * up); } totalEmissiveRadiance += glow; }`)
      .replace('#include <opaque_fragment>', 'outgoingLight = airTo(outgoingLight, vWp);\n#include <opaque_fragment>'); };
  m.customProgramCacheKey = () => o.key || (o.color || '').length + (o.pars || '').length + '' + (o.vmain || '').length; return m;
}

// ---------- the sky
const ELS = [-9, -5, -2, 0, 3, 7, 13, 22, 35, 52, 70, 88], N = 16, RAD = Math.PI / 180, M = 32;
export class Light {
  constructor() { this.key = 1e9; this.map = new Uint16Array(M * M * 4); const t = this.t = new THREE.DataTexture(this.map, M, M, THREE.RGBAFormat, THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; LU.uSky.value = t; this.sunC = new THREE.Color(); this.dir = new V3(0, 1, 0); this.amb = 1; }
  table(buf) { const u = new Uint16Array(buf); this.T = Float32Array.from(u, (v) => v / 65535 * 30 - 20); this.key = 1e9; } // logarithms
  // hr: 0 to 24. Moves the sun, and the moon after dark
  at(hr, haze = 1) {
    const a = (hr - 6.1) / 12.3 * Math.PI, d = new V3(Math.cos(a), Math.sin(a) * .86, Math.abs(Math.sin(a)) * .5 + .1).normalize(), up = Math.asin(d.y) / RAD, night = 1 - smooth((up + 5) / 9), moon = new V3(-.42, .72, .5).normalize(); this.night = night; this.up = up;
    const sun = d.clone(); if (up < -1) sun.copy(moon); this.dir.copy(sun); LU.uKey.value.copy(sun); LU.uSun.value.copy(up < -1 ? d.clone().setY(Math.max(d.y, .02)).normalize() : d); LU.uHour.value = hr; LU.uNightK.value = night;
    if (Math.abs(this.key - up) > .35 && this.T) { this.key = up; this.fill(clamp(up, -9, 88), LU.uSun.value); }
    // what is left of the sun after its way through the air
    const e = Math.max(up, .2), m = 1 / (Math.sin(e * RAD) + .15 * Math.pow(e + 3.885, -1.253)), S = [.21, .275, .43].map((k) => 112 * Math.exp(-m * k)), on = smooth((up + .8) / 2.4), mo = up < -1 ? night * .55 : 0, X = this.ex; const c = up < -1 ? [.42 * mo, .60 * mo, 1.05 * mo] : S.map((v) => v * on); this.sunC.setRGB(c[0] * X, c[1] * X, c[2] * X); LU.uSunC.value.set(c[0] * X, c[1] * X, c[2] * X); LU.uHaze.value.set((.00085) * haze * lerp(1, .6, night), lerp(.62, .5, night), .34 * (1 - night) * smooth(up / 14), 0);
  }
  fill(up, sun) {
    const T = this.T; let k = 0; while (k < ELS.length - 2 && up > ELS[k + 1]) k++; const f = (up - ELS[k]) / (ELS[k + 1] - ELS[k]), A = k * N * N * 3, B = A + N * N * 3, g = new Float32Array(N * N * 3); for (let i = 0; i < g.length; i++) g[i] = lerp(T[A + i], T[B + i], f);
    const at = (el, az) => { const y = Math.sqrt(clamp(el / 90, 0, 1)) * 15, x = Math.pow(clamp(az / 180, 0, 1), 1 / 1.5) * 15, i = Math.min(14, y | 0), j = Math.min(14, x | 0), v = y - i, u = x - j; return [0, 1, 2].map((c) => { const q = (p, r) => g[(p * N + r) * 3 + c]; return Math.pow(2, (q(i, j) * (1 - u) + q(i, j + 1) * u) * (1 - v) + (q(i + 1, j) * (1 - u) + q(i + 1, j + 1) * u) * v); }); };
    // after dark: a moonlit blue, and the city's own glow low in the haze
    const nt = 1 - smooth((up + 6) / 8), see = (el, az) => { const s = at(el, az), w = nt * Math.exp(-el / 13); s[0] = Math.min(s[0], 60) + nt * .055 + w * .20; s[1] = Math.min(s[1], 60) + nt * .085 + w * .125; s[2] = Math.min(s[2], 60) + nt * .19 + w * .075; return s; };
    const sh = Array.from({ length: 9 }, () => [0, 0, 0]), R = 16, C = 24, h = Math.hypot(sun.x, sun.z) || 1, sx = sun.x / h, sz = sun.z / h; let E = 0; const K0 = .0795775 * Math.PI, K1 = .238733 * 2.094395, K2 = .785398, kk = [K0, K1, K1, K1, 1.193662 * K2, 1.193662 * K2, .0994722 * K2, 1.193662 * K2, .298416 * K2];
    for (let i = 0; i < R; i++) for (let j = 0; j < C; j++) { const y = (i + .5) / R, r = Math.sqrt(1 - y * y), a = (j + .5) / C * 2 * Math.PI, x = r * Math.cos(a), z = r * Math.sin(a), s = see(Math.asin(y) / RAD, Math.acos(clamp((x * sx + z * sz) / r, -1, 1)) / RAD), w = 2 * Math.PI / (R * C), b = [1, z, y, x, x * z, z * y, 3 * y * y - 1, x * y, x * x - z * z]; for (let n = 0; n < 9; n++) for (let c = 0; c < 3; c++) sh[n][c] += kk[n] * b[n] * s[c] * w; E += (s[0] * .25 + s[1] * .65 + s[2] * .1) * y * w; }
    const e = Math.max(up, .2), m = 1 / (Math.sin(e * RAD) + .15 * Math.pow(e + 3.885, -1.253)), sunE = up > 0 ? 112 * Math.exp(-m * .27) * Math.sin(up * RAD) : 0, X = this.ex = (up > 0 ? 1.42 + .55 * smooth(up / 16) : 1.42) / Math.pow(E + sunE + .12, .83); this.amb = E * X; // the eye gets used to the dark, but not all the way
    sh.forEach((v, i) => LU.uSH.value[i].set(v[0] * X, v[1] * X, v[2] * X)); const H = THREE.DataUtils.toHalfFloat; for (let y = 0; y < M; y++) for (let x = 0; x < M; x++) { const s = see(90 * Math.pow(y / (M - 1), 2), 180 * Math.pow(x / (M - 1), 1.5)), o = (y * M + x) * 4; for (let c = 0; c < 3; c++) this.map[o + c] = H(Math.min(s[c] * X, 900)); this.map[o + 3] = H(1); } this.t.needsUpdate = true;
  }
}

// ---------- loading the photographs
const picture = async (f) => { for (let i = 0; ; i++) try { const r = await fetch(f); if (!r.ok) throw new Error(`${f} ${r.status}`); return await createImageBitmap(await r.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }); } catch (e) { if (i > 2) throw e; await new Promise((q) => setTimeout(q, 400 * (i + 1))); } };
const points = (im) => { const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0); const d = g.getImageData(0, 0, im.width, im.height).data; return { d, w: im.width }; };
const stack = (n, s, f, aniso, srgb) => { const a = new Uint8Array(s * s * 4 * n); for (let l = 0; l < n; l++) f(a.subarray(l * s * s * 4, (l + 1) * s * s * 4), l); const t = new THREE.DataArrayTexture(a, s, s, n); t.format = THREE.RGBAFormat; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = aniso; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; };
let loading = null;
export const loadArt = (light) => loading || (loading = (async () => {
  const [fc, fd, tc, td, gr, no, sky] = await Promise.all([...['front_c', 'front_d', 'tree_c', 'tree_d', 'ground', 'noise'].map((n) => picture(`art/${n}.webp`)), (async () => { const r = await fetch('art/sky.json'); if (!r.ok) throw new Error('sky'); return Uint8Array.from(atob((await r.json()).d), (c) => c.charCodeAt(0)).buffer; })()]); light.table(sky);
  // rows are turned over, so that up in the picture is up on the wall
  const pull = (S, ox, oy, s, o, ch, from = 0) => { for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) { const i = ((oy + s - 1 - y) * S.w + ox + x) * 4, k = (y * s + x) * 4 + ch; if (from < 0) { o[k] = S.d[i]; o[k + 1] = S.d[i + 1]; o[k + 2] = S.d[i + 2]; } else o[k] = S.d[i]; } };
  const C = points(fc), D = points(fd), g = 6, at = (l) => [(l % g) * P, (l / g | 0) * P], ch = (l, c) => { const [x, y] = at(l); return [(c % 3) * g * P + x, (c / 3 | 0) * g * P + y]; };   // tint L R / T F sky / glass light sign
  LU.uFrontC.value = stack(36, P, (o, l) => { pull(C, ...at(l), P, o, 0, -1); pull(D, ...ch(l, 0), P, o, 3); }, 4, true); LU.uFrontL.value = stack(36, P, (o, l) => [1, 2, 3, 4].forEach((c, i) => pull(D, ...ch(l, c), P, o, i)), 2); LU.uFrontM.value = stack(36, P, (o, l) => [5, 6, 7, 8].forEach((c, i) => pull(D, ...ch(l, c), P, o, i)), 2);
  const A = points(tc), B = points(td), K = TREES.length, tw = (f) => { const t = stack(K * 3, P, f, 1); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t; }, tch = (l, c) => [(l / 3 | 0) * P, (c * 3 + l % 3) * P]; // cover sky L R T F B
  LU.uTreeC.value = tw((o, l) => { pull(A, (l / 3 | 0) * P, (l % 3) * P, P, o, 0, -1); pull(B, ...tch(l, 0), P, o, 3); }); LU.uTreeC.value.colorSpace = THREE.SRGBColorSpace; LU.uTreeL.value = tw((o, l) => [2, 3, 4, 5].forEach((c, i) => pull(B, ...tch(l, c), P, o, i))); LU.uTreeM.value = tw((o, l) => [1, 6].forEach((c, i) => pull(B, ...tch(l, c), P, o, i)));
  const Q = points(gr); LU.uGround.value = stack(16, 256, (o, l) => { pull(Q, (l % 4) * 256, (l / 4 | 0) * 256, 256, o, 0, -1); for (let i = 3; i < o.length; i += 4) o[i] = 255; }, 4, true);
  const t = new THREE.Texture(no); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.needsUpdate = true; LU.uNoise.value = t; LU.uSigns.value = signs(); return true;
})());

// ---------- shop signs. All names are made up from common words and surnames
const S1 = ['Sharma', 'Gupta', 'Verma', 'Singh', 'Khan', 'Patel', 'Reddy', 'Nair', 'Das', 'Iyer', 'Joshi', 'Mehta', 'Yadav', 'Bose', 'Pillai', 'Kaur'], S2 = ['General Store', 'Sweets', 'Medicos', 'Electricals', 'Tailors', 'Mobile Point', 'Book Depot', 'Hardware', 'Jewellers', 'Bakery', 'Opticals', 'Footwear', 'Dairy', 'Auto Parts', 'Cloth House', 'Cyber Cafe'], HI = ['किराना स्टोर', 'मिठाई की दुकान', 'चाय नाश्ता', 'दवाखाना', 'वस्त्र भंडार', 'पुस्तक केंद्र', 'फल सब्ज़ी', 'जूता घर'];
export const ROWS = 48; // four signs across, each 256 by 42 points
function signs() {
  const c = document.createElement('canvas'), h = 42; c.width = 1024; c.height = ROWS * h; const g = c.getContext('2d'), sc = [['#b3202c', '#ffffff'], ['#f3c21b', '#b3202c'], ['#1d4f9e', '#ffffff'], ['#ffffff', '#b3202c'], ['#177245', '#ffffff'], ['#ffffff', '#1d4f9e'], ['#f07f13', '#ffffff'], ['#5b1f63', '#ffd95a'], ['#0f1a2b', '#ffd95a'], ['#e9f2f7', '#177245']], typed = Object.values(SIGN);
  for (let i = 0; i < 64 + typed.length; i++) { const T = typed[i - 64], x = (i % 4) * 256, y = (i / 4 | 0) * h, [b, f] = T ? T.slice(1) : sc[(i * 7 + 3) % 10], hi = i % 4 === 3, t = T ? T[0] : hi ? HI[(i >> 2) % 8] : `${S1[(i * 5) % 16]} ${S2[(i * 3 + (i >> 4)) % 16]}`; g.fillStyle = b; g.fillRect(x, y, 256, h); g.fillStyle = f; if (!T && i % 3 === 0) g.fillRect(x, y + h - 6, 256, 3); g.textAlign = 'center'; g.textBaseline = 'middle'; let s = 30; do { g.font = `700 ${s}px "Anek Latin", "Anek Devanagari", "Noto Sans Devanagari", "Mangal", sans-serif`; s -= 1; } while (g.measureText(t).width > 238 && s > 10); g.fillText(t, x + 128, y + h / 2 + 1); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

// ---------- how open each place is to the sky: the heights of all buildings, blurred twice
export function openMap(blds, half) {
  const S = 512, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d', { willReadFrequently: true }), k = S / (2 * half); let top = 1; for (const b of blds) top = Math.max(top, b.h); g.fillStyle = '#000'; g.fillRect(0, 0, S, S); g.globalCompositeOperation = 'lighten'; for (const b of blds) { if (b.k === 5) continue; const v = Math.round(clamp(b.h / top, 0, 1) * 255); g.fillStyle = `rgb(${v},${v},${v})`; g.beginPath(); b.p.forEach(([x, z], i) => g[i ? 'lineTo' : 'moveTo']((x + half) * k, (z + half) * k)); if (b.hole) { b.hole.forEach(([x, z], i) => g[i ? 'lineTo' : 'moveTo']((x + half) * k, (z + half) * k)); } g.fill('evenodd'); }
  const d = g.getImageData(0, 0, S, S).data, a = new Float32Array(S * S); for (let i = 0; i < a.length; i++) a[i] = d[i * 4]; const blur = (s, r) => { const w = 2 * r + 1, go = (s, dx, dy) => { const o = new Float32Array(S * S); for (let l = 0; l < S; l++) { let v = 0; const at = (i) => s[clamp(i, 0, S - 1) * dx + clamp(i, 0, S - 1) * 0 + l * dy]; for (let i = -r; i <= r; i++) v += at(i); for (let i = 0; i < S; i++) { o[i * dx + l * dy] = v / w; v += at(i + r + 1) - at(i - r); } } return o; }; return go(go(s, 1, S), S, 1); }, b1 = blur(blur(a, 1), 1), b2 = blur(blur(a, 4), 4), o = new Uint8Array(S * S * 4); for (let i = 0; i < a.length; i++) { o[i * 4] = b1[i]; o[i * 4 + 1] = b2[i]; o[i * 4 + 2] = a[i]; o[i * 4 + 3] = 255; }
  const t = new THREE.DataTexture(o, S, S); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; if (LU.uOpen.value) LU.uOpen.value.dispose(); LU.uOpen.value = t; LU.uOpenB.value.set(1 / (2 * half), top, 0, 0);
}
