(function(){
'use strict';
const PI = Math.PI, TAU = Math.PI * 2, HPI = Math.PI / 2;
const clamp = (x, a, b) => x < a ? a : (x > b ? b : x);
const sat = x => x < 0 ? 0 : (x > 1 ? 1 : x);
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = sat((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const damp = (a, b, l, dt) => b + (a - b) * Math.exp(-l * dt);
const easeOut = t => 1 - Math.pow(1 - sat(t), 3);
const easeIn = t => { t = sat(t); return t * t * t; };
const easeInOut = t => { t = sat(t); return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
const easeOutBack = t => { t = sat(t); const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); };
function angDiff(a, b) { let d = (b - a) % TAU; if (d > PI) d -= TAU; if (d < -PI) d += TAU; return d; }
function angDamp(a, b, l, dt) { return a + angDiff(a, b) * (1 - Math.exp(-l * dt)); }

function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  const f = () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  f.range = (a, b) => a + (b - a) * f();
  f.int = (a, b) => Math.floor(a + (b - a + 1) * f());
  f.pick = arr => arr[Math.floor(f() * arr.length)];
  f.sign = () => f() < .5 ? -1 : 1;
  f.chance = p => f() < p;
  return f;
}
const rnd = makeRng(0xC1DE5);
const rr = (a, b) => a + (b - a) * rnd();

function h2(x, y, s) {
  let h = (Math.imul(x | 0, 0x27d4eb2d) ^ Math.imul(y | 0, 0x165667b1) ^ Math.imul(s | 0, 0x9e3779b1)) | 0;
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b); h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function vnoise(x, y, s = 0) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = h2(xi, yi, s), b = h2(xi + 1, yi, s), c = h2(xi, yi + 1, s), d = h2(xi + 1, yi + 1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm(x, y, s = 0, oct = 4) {
  let a = .5, f = 1, sum = 0, n = 0;
  for (let i = 0; i < oct; i++) { sum += a * vnoise(x * f, y * f, s + i * 17); n += a; a *= .5; f *= 2.03; }
  return sum / n;
}
function pnoise(x, y, per, s = 0) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const m = k => ((k % per) + per) % per;
  const a = h2(m(xi), m(yi), s), b = h2(m(xi + 1), m(yi), s), c = h2(m(xi), m(yi + 1), s), d = h2(m(xi + 1), m(yi + 1), s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function pfbm(x, y, per, s = 0, oct = 3) {
  let a = .5, f = 1, sum = 0, n = 0;
  for (let i = 0; i < oct; i++) { sum += a * pnoise(x * f, y * f, per * f, s + i * 31); n += a; a *= .5; f *= 2; }
  return sum / n;
}
function n1(t, s = 0) { return vnoise(t, s * 7.31, 91) * 2 - 1; }

const _tc = new THREE.Color();
function C(hex, mul = 1) { _tc.set(hex); return [_tc.r * mul, _tc.g * mul, _tc.b * mul]; }
function mixC(a, b, t) { return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]; }
function mulC(a, k) { return [a[0] * k, a[1] * k, a[2] * k]; }

function dist2(ax, az, bx, bz) { const dx = ax - bx, dz = az - bz; return dx * dx + dz * dz; }
function swapRemove(arr, i) { const last = arr.pop(); if (i < arr.length) arr[i] = last; }

const HASH = (() => {
  const o = {};
  try {
    for (const kv of location.hash.replace(/^#/, '').split('&')) { if (!kv) continue; const [k, v] = kv.split('='); o[k] = v === undefined ? '1' : decodeURIComponent(v); }
  } catch (e) {}
  return o;
})();


const L_DIRT = 0, L_ROCK = 1, L_MASON = 2, L_WOOD = 3, L_COBBLE = 4, L_METAL = 5, L_SLATE = 6, L_CLOTH = 7, L_PLAIN = 8, L_BONE = 9, L_THATCH = 10;
const TEX_LAYERS = 11, TEX_N = 64;

function pnoise2(x, y, perX, perY, s = 0) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const mx = k => ((k % perX) + perX) % perX, my = k => ((k % perY) + perY) % perY;
  const a = h2(mx(xi), my(yi), s), b = h2(mx(xi + 1), my(yi), s), c = h2(mx(xi), my(yi + 1), s), d = h2(mx(xi + 1), my(yi + 1), s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

function makeDetailTextures() {
  const N = TEX_N, data = new Uint8Array(N * N * 4 * TEX_LAYERS);
  const put = (layer, x, y, r, g, b, h) => {
    const i = ((layer * N + y) * N + x) * 4;
    data[i] = clamp(r * 127.5, 0, 255); data[i + 1] = clamp(g * 127.5, 0, 255); data[i + 2] = clamp(b * 127.5, 0, 255); data[i + 3] = clamp(h * 255, 0, 255);
  };
  const CG = 8, CS = N / CG, sites = [];
  for (let j = 0; j < CG; j++) for (let i = 0; i < CG; i++) sites.push([(i + .2 + .6 * h2(i, j, 11)) * CS, (j + .2 + .6 * h2(i, j, 12)) * CS, h2(i, j, 13), h2(i, j, 14)]);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    {
      const n = pfbm(x / 8, y / 8, 8, 1, 4), sp = h2(x, y, 3), n2 = pfbm(x / 16, y / 16, 4, 5, 2);
      let m = .78 + .34 * n + (n2 - .5) * .2, h = .35 + .35 * n;
      if (sp > .985) { m += .14; h += .4; } else if (sp < .03) { m -= .1; h -= .12; }
      put(L_DIRT, x, y, m * 1.02, m, m * .97, h);
    }
    {
      const n = pfbm(x / 8, y / 8, 8, 21, 4), n2 = pfbm(x / 16, y / 16, 4, 23, 3), n3 = pfbm(x / 16 + 9, y / 16 + 3, 4, 27, 3);
      const crack = (Math.abs(n2 - .5) < .022 || Math.abs(n3 - .52) < .016) ? 1 : 0;
      const strata = Math.sin((y + n2 * 26) * TAU / 16) * .05;
      const m = .74 + .42 * n + strata - crack * .34 + (h2(x, y, 29) - .5) * .08, h = .3 + .6 * n - crack * .4;
      put(L_ROCK, x, y, m, m, m * 1.03, h);
    }
    {
      const row = Math.floor(y / 8), ox = (row & 1) ? 8 : 0, bx = Math.floor((x + ox) / 16), lx = (x + ox) % 16, ly = y % 8;
      const id = h2(bx % 4, row, 31), id2 = h2(bx % 4, row, 32);
      const mortar = (ly === 0 || lx === 0);
      const n = pnoise2(x / 2, y / 2, 32, 32, 33) - .5;
      let m = .8 + .32 * id + n * .2, h = .66 + .2 * id2 + n * .15;
      if (id2 > .86) { m -= .12; h -= .22; }
      if (ly === 1 || lx === 1) { m += .09; }
      if (ly === 7 || lx === 15) { m -= .1; }
      let r = m * (1 + (id - .5) * .06), g = m, b = m * (1 - (id - .5) * .08);
      if (mortar) { r = g = b = .46 + n * .1; h = .12; }
      put(L_MASON, x, y, r, g, b, h);
    }
    {
      const pl = Math.floor(x / 8), lx = x % 8, id = h2(pl, 0, 41);
      const grain = pnoise2(x * 1.25, y / 7, 80, 9, 42 + pl), g2 = pnoise2(x * 2.5, y / 3, 160, 21, 44);
      let m = .8 + .28 * id + (grain - .5) * .34 + (g2 - .5) * .12, h = .55 + grain * .25;
      const joint = Math.floor(8 + id * 48);
      if (lx === 0 || y === joint) { m = .42; h = .1; }
      else if (lx === 1) m += .06; else if (lx === 7) m -= .08;
      if ((y === (joint + 3) % N || y === (joint + N - 3) % N) && (lx === 2 || lx === 6)) { m = .38; h = .8; }
      const knot = dist2(lx, y, 4, (joint + 29) % N); if (knot < 5 && id > .5) { m -= .2 * (1 - knot / 5); }
      put(L_WOOD, x, y, m * 1.03, m, m * .95, h);
    }
    {
      let d1 = 1e9, d2 = 1e9, s1 = null;
      for (const s of sites) {
        let dx = Math.abs(x + .5 - s[0]), dy = Math.abs(y + .5 - s[1]); if (dx > N / 2) dx = N - dx; if (dy > N / 2) dy = N - dy;
        const d = Math.sqrt(dx * dx * .85 + dy * dy * 1.15);
        if (d < d1) { d2 = d1; d1 = d; s1 = s; } else if (d < d2) d2 = d;
      }
      const edge = d2 - d1, n = pnoise2(x / 2, y / 2, 32, 32, 51) - .5;
      let m, h, r, g, b;
      if (edge < 1.15) { m = .36 + n * .1; h = .04; r = m * 1.04; g = m; b = m * .95; }
      else {
        const dome = smooth(1.15, 4.2, edge);
        m = .7 + .42 * s1[2] + n * .16 + dome * .1; h = .25 + .7 * dome + n * .1;
        const warm = (s1[3] - .5) * .12; r = m * (1 + warm); g = m; b = m * (1 - warm);
        if (s1[2] > .9) { r *= .8; g *= .8; b *= .82; h *= .7; }
      }
      put(L_COBBLE, x, y, r, g, b, h);
    }
    {
      const st = pnoise2(x / 3, y * 1.5, 21, 96, 61) - .5, rust = pfbm(x / 16, y / 16, 4, 63, 3), pit = h2(x, y, 65);
      let m = .92 + st * .22, r = m, g = m, b = m * 1.03, h = .5 + st * .12;
      if (rust > .58) { const k = smooth(.58, .72, rust); r = lerp(r, m * 1.05, k); g = lerp(g, m * .74, k); b = lerp(b, m * .55, k); h -= .08 * k; }
      if (pit < .03) { r *= .7; g *= .7; b *= .7; h -= .2; }
      if ((x % 16 === 2 || x % 16 === 13) && (y % 16 === 2 || y % 16 === 13)) { r *= 1.25; g *= 1.25; b *= 1.25; h = 1; }
      put(L_METAL, x, y, r, g, b, h);
    }
    {
      const row = Math.floor(y / 8), ox = (row & 1) ? 4 : 0, bx = Math.floor((x + ox) / 8), lx = (x + ox) % 8, ly = y % 8;
      const id = h2(bx % 8, row, 71), n = pnoise2(x / 2, y / 2, 32, 32, 73) - .5;
      let m = .78 + .34 * id + n * .14, h = .3 + .55 * (ly / 7);
      if (ly === 7) { m += .1; } if (ly === 0) { m -= .3; h = .1; } if (lx === 0) { m -= .2; h -= .2; }
      put(L_SLATE, x, y, m * .98, m, m * 1.05, h);
    }
    {
      const w = ((x + y) & 1) ? 1.05 : .95, n = pfbm(x / 16, y / 16, 4, 81, 3), st = pfbm(x / 8 + 3, y / 8, 8, 83, 2);
      let m = w * (.84 + .3 * n); if (st > .66) m *= .78;
      put(L_CLOTH, x, y, m, m, m, .5 + (w - 1) * .8);
    }
    { const n = pnoise2(x / 2, y / 2, 32, 32, 91) - .5; put(L_PLAIN, x, y, 1 + n * .07, 1 + n * .07, 1 + n * .07, .5 + n * .1); }
    {
      const st = pnoise2(x / 2, y / 6, 32, 11, 95) - .5, pit = h2(x, y, 97);
      let m = .96 + st * .2; if (pit < .04) m -= .22;
      put(L_BONE, x, y, m * 1.02, m, m * .94, .5 + st * .25);
    }
    {
      const st = pnoise2(x * 1.6, y / 5, 103, 13, 101), row = (y % 16);
      let m = .76 + .42 * st; if (row === 0) m -= .3; if (row === 1) m += .08;
      put(L_THATCH, x, y, m * 1.04, m, m * .88, .3 + st * .5 + (row / 16) * .2);
    }
  }
  const mk = (linear) => {
    const t = new THREE.DataArrayTexture(data, N, N, TEX_LAYERS);
    t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.magFilter = linear ? THREE.LinearFilter : THREE.NearestFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
    t.generateMipmaps = true; t.colorSpace = THREE.NoColorSpace; t.needsUpdate = true; return t;
  };
  return { albedo: mk(false), height: mk(true) };
}

THREE.ShaderChunk.lights_pars_begin = THREE.ShaderChunk.lights_pars_begin.replace('max( pow( lightDistance, decayExponent ), 0.01 )', '( pow( lightDistance, decayExponent ) + 1.6 )');
THREE.ShaderChunk.lights_fragment_begin = THREE.ShaderChunk.lights_fragment_begin.split('RE_Direct( directLight,').join('if ( directLight.visible ) RE_Direct( directLight,');
const SH = {
  uTime: { value: 0 }, uTexA: { value: null }, uTexH: { value: null }, uBump: { value: 0.055 },
  uSky: { value: new THREE.Color(0.012, 0.022, 0.045) }, uWind: { value: 1 },
  uCover: { value: new THREE.Vector4(0, 0.55, 0.3, 0.5) }, uCoverCol: { value: new THREE.Vector3(1, 1, 1) }, uCoverP: { value: new THREE.Vector4(0.7, 0.6, 0.0, 0.0) },
  uWat: { value: new THREE.Vector4(0, 1, 1, 0) }, uWatA: { value: new THREE.Vector3(0.012, 0.02, 0.03) }, uWatB: { value: new THREE.Vector3(0.3, 0.4, 0.5) },
};

function litMaterial(kind, params = {}) {
  const mat = new THREE.MeshStandardMaterial(Object.assign({ vertexColors: kind !== 'water', roughness: 1, metalness: 0 }, params));
  const inst = kind === 'inst', water = kind === 'water', world = !inst && !water;
  mat.customProgramCacheKey = () => 'cw-' + kind;
  mat.onBeforeCompile = sh => {
    sh.uniforms.uTime = SH.uTime; sh.uniforms.uTexA = SH.uTexA; sh.uniforms.uTexH = SH.uTexH; sh.uniforms.uBump = SH.uBump; sh.uniforms.uSky = SH.uSky; sh.uniforms.uWind = SH.uWind;
    sh.uniforms.uCover = SH.uCover; sh.uniforms.uCoverCol = SH.uCoverCol; sh.uniforms.uCoverP = SH.uCoverP; sh.uniforms.uWat = SH.uWat; sh.uniforms.uWatA = SH.uWatA; sh.uniforms.uWatB = SH.uWatB;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
attribute vec4 aSurf; varying vec4 vSurf; varying vec2 vTuv; uniform float uTime; uniform float uWind;
${world ? 'varying vec3 vWpos;' : ''}
${inst ? 'attribute float aFlash; varying float vFlash;' : ''}`)
      .replace('#include <project_vertex>', `#include <project_vertex>
${world ? 'vWpos = (modelMatrix * vec4(transformed, 1.0)).xyz;' : ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
vSurf = aSurf; vTuv = uv;
${inst ? 'vFlash = aFlash;' : ''}
${world ? `if (aSurf.z > 0.0) {
  float ph = uTime * 1.6 + position.x * 0.9 + position.z * 0.7;
  float g = sin(ph) * 0.6 + sin(ph * 2.3 + 1.7) * 0.4;
  transformed.x += g * 0.07 * aSurf.z * uWind; transformed.z += cos(ph * 0.8) * 0.05 * aSurf.z * uWind; transformed.y += sin(ph * 1.9) * 0.02 * aSurf.z * uWind;
}` : ''}
${kind === 'songSilk' ? `
  // Both faces of the embroidery follow the silk, with the hem free and the crossbar fixed.
  float along = (position.x + position.z) * 0.70710678;
  float across = abs(position.x - position.z) * 0.70710678;
  float clothFree = clamp((5.18 - position.y) / 3.3, 0.0, 1.0);
  float plumeFree = clamp((along + 0.10) / 1.1, 0.0, 1.0) * smoothstep(5.8, 6.1, position.y);
  float gust = clamp(uWind, 0.7, 2.9);
  float roll = sin(position.y * 3.1 + across * 1.3 - uTime * 6.9);
  float push = clothFree * (0.22 + 0.17 * roll) * gust;
  push += 0.21 * plumeFree * sin(along * 8.0 - uTime * 9.0) * gust;
  transformed.xz += vec2(push * 0.70710678);
  transformed.y += (0.19 + 0.18 * roll) * clothFree * clothFree * gust;
  transformed.y += 0.14 * plumeFree * cos(along * 9.0 - uTime * 9.0) * gust;
` : ''}`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
precision highp sampler2DArray;
uniform sampler2DArray uTexA; uniform sampler2DArray uTexH; uniform float uBump; uniform float uTime; uniform vec3 uSky;
uniform vec4 uCover; uniform vec3 uCoverCol; uniform vec4 uCoverP; uniform vec4 uWat; uniform vec3 uWatA; uniform vec3 uWatB;
varying vec4 vSurf; varying vec2 vTuv;
${world ? 'varying vec3 vWpos;' : ''}
${inst ? 'varying float vFlash;' : ''}
vec3 cwBump(vec3 P, vec3 N, float dBx, float dBy, float sc) {
  vec3 dPdx = dFdx(P), dPdy = dFdy(P);
  vec3 R1 = cross(dPdy, N), R2 = cross(N, dPdx);
  float det = dot(dPdx, R1);
  vec3 grad = sign(det) * (dBx * R1 + dBy * R2);
  return normalize(abs(det) * N - sc * grad);
}
float cwH(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float cwN(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(cwH(i), cwH(i + vec2(1.0, 0.0)), f.x), mix(cwH(i + vec2(0.0, 1.0)), cwH(i + vec2(1.0, 1.0)), f.x), f.y); }
float cwRipple(vec2 p, float t, float flow) {
  float a = cwN(vec2(p.x * 2.6, p.y * 1.3 - t * flow * 1.0));
  float b = cwN(vec2(p.x * 5.2 + 3.7, p.y * 2.6 - t * (0.15 + flow * 1.4)));
  float c = cwN(vec2(p.x * 13.0 - t * 0.12, p.y * 9.0 - t * (0.2 + flow * 2.1)));
  return a * 1.0 + b * 0.9 + c * 0.15;
}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
float cwL = floor(vSurf.x + 0.5);
${water ? `vec4 cwT = vec4(0.5);
float wMask = 0.0, wHeat = 0.0, wFlow = uTime * uWat.y;
float wn1 = cwN(vTuv * vec2(1.6, 0.8) + 3.0), wn2 = cwN(vTuv * vec2(5.0, 2.6) + 11.0);
diffuseColor.rgb = uWatA;
if (uWat.x > 0.5 && uWat.x < 1.5) {
  float frost = smoothstep(0.4, 0.74, wn1 * 0.65 + wn2 * 0.35);
  float ck = smoothstep(0.035, 0.0, abs(cwN(vTuv * vec2(2.3, 1.2) + 40.0) - 0.5)) + smoothstep(0.03, 0.0, abs(cwN(vTuv * vec2(1.2, 2.7) + 71.0) - 0.48));
  wMask = clamp(frost * 0.85 + ck * 0.7, 0.0, 1.0);
  diffuseColor.rgb = mix(uWatA * (0.7 + 0.6 * wn2), uWatB, wMask);
} else if (uWat.x > 1.5 && uWat.x < 2.5) {
  float t = wFlow * (0.16 + 0.34 * min(vSurf.z, 1.0));
  float c1 = cwN(vec2(vTuv.x * 2.1, vTuv.y * 1.1 - t)), c2 = cwN(vec2(vTuv.x * 4.6 + 7.0, vTuv.y * 2.4 - t * 1.7)), c3 = cwN(vec2(vTuv.x * 9.0 - 3.0, vTuv.y * 5.0 - t * 2.3));
  float ra = 1.0 - abs(2.0 * c1 - 1.0), rb = 1.0 - abs(2.0 * c2 - 1.0);
  float crack = max(pow(ra, 3.2), pow(rb, 4.4) * 0.8), pool = smoothstep(0.56, 0.74, c1 * 0.55 + c3 * 0.45);
  wHeat = clamp(crack * 0.85 + pool, 0.0, 1.0); wMask = 1.0 - smoothstep(0.38, 0.7, wHeat);
  diffuseColor.rgb = mix(uWatA, uWatB * (0.6 + 0.8 * c3), wMask);
} else if (uWat.x > 2.5) {
  wMask = smoothstep(0.56, 0.68, wn1 * 0.55 + wn2 * 0.45 + 0.12 * (1.0 - min(vSurf.z, 1.0))) * step(0.01, vSurf.z);
  diffuseColor.rgb = mix(uWatA, uWatB * (0.75 + 0.5 * wn2), wMask);
}` : 'vec4 cwT = texture(uTexA, vec3(vTuv, cwL)); diffuseColor.rgb *= cwT.rgb * 2.0;'}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
roughnessFactor = clamp(vSurf.y * (1.15 - 0.3 * cwT.a), 0.045, 1.0);
${water ? `if (uWat.x > 0.5 && uWat.x < 1.5) roughnessFactor = mix(0.09, 0.62, wMask);
else if (uWat.x > 1.5 && uWat.x < 2.5) roughnessFactor = mix(0.55, 0.96, wMask);
else if (uWat.x > 2.5) roughnessFactor = mix(roughnessFactor, 0.9, wMask);` : ''}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
${water ? `{
  float h0 = cwRipple(vTuv, wFlow, vSurf.z) + wMask * uWat.w;
  normal = cwBump(-vViewPosition, normal, dFdx(h0), dFdy(h0), (0.03 + 0.11 * min(vSurf.z, 1.0)) * uWat.z);
}` : `float cwH0 = texture(uTexH, vec3(vTuv, cwL)).a;
{
  vec2 cdx = dFdx(vTuv), cdy = dFdy(vTuv);
  float hx = texture(uTexH, vec3(vTuv + cdx, cwL)).a - cwH0;
  float hy = texture(uTexH, vec3(vTuv + cdy, cwL)).a - cwH0;
  normal = cwBump(-vViewPosition, normal, hx, hy, uBump);
}
${world && kind !== 'songSilk' ? `if (uCover.x > 0.001) {
  vec3 wn = inverseTransformDirection(normal, viewMatrix);
  float n1 = cwN(vWpos.xz * 0.8 + 17.0), n2 = cwN(vWpos.xz * 3.4 + vWpos.y * 1.3), nn = n1 * 0.62 + n2 * 0.38;
  float cv = smoothstep(uCover.y, uCover.y + 0.2, wn.y + (nn - 0.5) * uCover.z);
  if (cwL > 3.5 && cwL < 4.5) cv *= uCover.w * smoothstep(0.8, 0.25, cwH0 - (n1 - 0.5) * 0.9);
  // Negative sway marks a road surface; retain cover at the shoulders.
  cv *= uCover.x * (1.0 - clamp(vSurf.w * 40.0, 0.0, 1.0)) * (1.0 + min(vSurf.z, 0.0));
  diffuseColor.rgb = mix(diffuseColor.rgb, uCoverCol * (0.9 + 0.2 * n1), cv);
  roughnessFactor = mix(roughnessFactor, uCoverP.x, cv);
  normal = normalize(mix(normal, nonPerturbedNormal, cv * uCoverP.y));
  float ch = nn * uCoverP.z + sin(dot(vWpos.xz, vec2(5.1, 3.3)) + n1 * 7.0) * uCoverP.w;
  normal = cwBump(-vViewPosition, normal, dFdx(ch), dFdy(ch), cv);
}` : ''}`}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
totalEmissiveRadiance += diffuseColor.rgb * vSurf.w * 6.0;
${water ? 'if (uWat.x > 1.5 && uWat.x < 2.5) totalEmissiveRadiance += mix(vec3(0.7, 0.07, 0.008), vec3(1.45, 0.42, 0.05), wHeat * wHeat) * (1.0 - wMask) + vec3(0.1, 0.012, 0.0) * wMask * (0.3 + wn2);' : ''}
${inst ? 'totalEmissiveRadiance += vec3(1.0, 0.8, 0.55) * vFlash * 0.55;' : ''}`)
      .replace('#include <opaque_fragment>', `${water ? 'outgoingLight += uSky * (0.4 + 4.0 * pow(1.0 - clamp(normal.z, 0.0, 1.0), 2.0)) * (1.5 - 0.6 * min(vSurf.z, 1.0)) * (1.0 - wMask * 0.8);' : ''}
#include <opaque_fragment>`);
  };
  return mat;
}

const ZERO3 = [0, 0, 0], WHITE = [1, 1, 1];
const GEO_CACHE = {};
function baseGeo(key, make) {
  let e = GEO_CACHE[key];
  if (!e) { let g = make(); if (g.index) g = g.toNonIndexed(); e = GEO_CACHE[key] = { pos: g.attributes.position.array, nrm: g.attributes.normal.array }; }
  return e;
}
const gBox = () => baseGeo('box', () => new THREE.BoxGeometry(1, 1, 1));
const gCyl = (n = 8, rt = 1, open = false) => baseGeo('cyl' + n + '_' + rt + (open ? 'o' : ''), () => new THREE.CylinderGeometry(rt, 1, 1, n, 1, open));
const gIco = (d = 1) => baseGeo('ico' + d, () => new THREE.IcosahedronGeometry(1, d));
const gSph = (w = 8, h = 6) => baseGeo('sph' + w + '_' + h, () => new THREE.SphereGeometry(1, w, h));
const gDome = (w = 8, h = 4) => baseGeo('dome' + w + '_' + h, () => new THREE.SphereGeometry(1, w, h, 0, TAU, 0, HPI));
const gOct = () => baseGeo('oct', () => new THREE.OctahedronGeometry(1, 0));
const gTorus = (n = 10, t = 0.2, m = 5) => baseGeo('tor' + n + '_' + t + '_' + m, () => new THREE.TorusGeometry(1, t, m, n));

const _sv = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()], _sn = new THREE.Vector3(), _snv = new THREE.Vector3();
const _sq = new THREE.Quaternion(), _se = new THREE.Euler(), _sa = new THREE.Vector3(), _sb = new THREE.Vector3(), _ss = new THREE.Vector3(), _sm = new THREE.Matrix4(), _sp = new THREE.Vector3();
let soupRng = makeRng(777);

class Soup {
  constructor() { this.P = []; this.N = []; this.K = []; this.U = []; this.S = []; }
  get verts() { return this.P.length / 3; }
  clear() { this.P.length = this.N.length = this.K.length = this.U.length = this.S.length = 0; return this; }
  v(x, y, z, nx, ny, nz, r, g, b, u, w, layer, rough, sway = 0, emis = 0) {
    this.P.push(x, y, z); this.N.push(nx, ny, nz); this.K.push(r, g, b); this.U.push(u, w); this.S.push(layer, rough, sway, emis);
  }
  tri(a, b, c, col, layer, rough, o) {
    _sa.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); _sb.set(c[0] - a[0], c[1] - a[1], c[2] - a[2]); _sn.crossVectors(_sa, _sb);
    const len = _sn.length(); if (len < 1e-10) return; _sn.multiplyScalar(1 / len);
    const ax = Math.abs(_sn.x), ay = Math.abs(_sn.y), az = Math.abs(_sn.z), mode = (ay >= ax && ay >= az) ? 0 : (ax >= az ? 1 : 2);
    const sw = o && o.sway || 0, em = o && o.emis || 0, uvs = o && o.uvs || 0.25;
    for (const p of [a, b, c]) {
      const u = mode === 0 ? p[0] : (mode === 1 ? p[2] : p[0]), w = mode === 0 ? p[2] : p[1];
      const cc = p.length > 3 ? p[3] : col;
      this.v(p[0], p[1], p[2], _sn.x, _sn.y, _sn.z, cc[0], cc[1], cc[2], u * uvs, w * uvs, layer, rough, sw, em);
    }
  }
  quad(a, b, c, d, col, layer, rough, o) { this.tri(a, b, c, col, layer, rough, o); this.tri(a, c, d, col, layer, rough, o); }
  add(src, o) {
    const sp = src.pos, sn = src.nrm, n = sp.length;
    let sx = 1, sy = 1, sz = 1; const s = o.s;
    if (s !== undefined) { if (typeof s === 'number') sx = sy = sz = s; else { sx = s[0]; sy = s[1]; sz = s[2]; } }
    const q = _sq; if (o.q) q.copy(o.q); else if (o.r) q.setFromEuler(_se.set(o.r[0], o.r[1], o.r[2], o.ro || 'XYZ')); else q.identity();
    const p = o.p || ZERO3, px = p[0], py = p[1], pz = p[2];
    const c = o.c || WHITE, jit = o.jit === undefined ? 0.07 : o.jit, k = 1 + (soupRng() * 2 - 1) * jit;
    const cr = c[0] * k, cg = c[1] * k, cb = c[2] * k;
    const layer = o.l === undefined ? L_PLAIN : o.l, rough = o.rough === undefined ? 0.92 : o.rough, sway = o.sway || 0, emis = o.emis || 0;
    const uvs = o.uvs === undefined ? 0.25 : o.uvs, uo = Math.floor(soupRng() * 64) / 16, vo = Math.floor(soupRng() * 64) / 16;
    const smoothN = !!o.smooth, deform = o.deform, grad = o.grad, cf = o.cf, swayf = o.swayf, c2 = o.c2;
    const P = this.P, N = this.N, K = this.K, U = this.U, S = this.S, start = P.length;
    for (let i = 0; i < n; i += 9) {
      for (let j = 0; j < 3; j++) { const v = _sv[j]; v.set(sp[i + j * 3] * sx, sp[i + j * 3 + 1] * sy, sp[i + j * 3 + 2] * sz); if (deform) deform(v); }
      _sa.subVectors(_sv[1], _sv[0]); _sb.subVectors(_sv[2], _sv[0]); _sn.crossVectors(_sa, _sb);
      const len = _sn.length(); if (len < 1e-12) continue; _sn.multiplyScalar(1 / len);
      const ax = Math.abs(_sn.x), ay = Math.abs(_sn.y), az = Math.abs(_sn.z), mode = (ay >= ax && ay >= az) ? 0 : (ax >= az ? 1 : 2);
      for (let j = 0; j < 3; j++) {
        const v = _sv[j];
        const u = mode === 0 ? v.x : (mode === 1 ? v.z : v.x), w = mode === 0 ? v.z : v.y;
        U.push(u * uvs + uo, w * uvs + vo);
        let g = 1; if (grad) g = lerp(grad[2], 1, smooth(grad[0], grad[1], v.y));
        if (cf) g *= cf(v);
        if (c2) { const t = c2[3](v); K.push(lerp(cr, c2[0], t) * g, lerp(cg, c2[1], t) * g, lerp(cb, c2[2], t) * g); }
        else K.push(cr * g, cg * g, cb * g);
        S.push(layer, rough, swayf ? swayf(v) : sway, emis);
        if (smoothN) _snv.set(sn[i + j * 3] / sx, sn[i + j * 3 + 1] / sy, sn[i + j * 3 + 2] / sz).normalize().applyQuaternion(q);
        else _snv.copy(_sn).applyQuaternion(q);
        N.push(_snv.x, _snv.y, _snv.z);
        v.applyQuaternion(q);
        P.push(v.x + px, v.y + py, v.z + pz);
      }
    }
    if (o.dbl) this._double(start);
    return this;
  }
  _double(start) {
    const P = this.P, N = this.N, K = this.K, U = this.U, S = this.S, end = P.length;
    for (let i = start; i < end; i += 9) {
      for (const j of [0, 2, 1]) {
        const a = i + j * 3, vi = a / 3;
        P.push(P[a], P[a + 1], P[a + 2]); N.push(-N[a], -N[a + 1], -N[a + 2]); K.push(K[a], K[a + 1], K[a + 2]);
        U.push(U[vi * 2], U[vi * 2 + 1]); S.push(S[vi * 4], S[vi * 4 + 1], S[vi * 4 + 2], S[vi * 4 + 3]);
      }
    }
  }
  box(w, h, d, x, y, z, c, o = {}) { o.s = [w, h, d]; o.p = [x, y, z]; o.c = c; return this.add(gBox(), o); }
  cyl(r, h, x, y, z, c, o = {}) { o.s = [r, h, o.rz === undefined ? r : o.rz]; o.p = [x, y, z]; o.c = c; return this.add(gCyl(o.n || 8, o.rt === undefined ? 1 : o.rt, o.open), o); }
  cone(r, h, x, y, z, c, o = {}) { o.s = [r, h, r]; o.p = [x, y, z]; o.c = c; return this.add(gCyl(o.n || 6, 0), o); }
  ico(r, x, y, z, c, o = {}) { o.s = o.sc ? [r * o.sc[0], r * o.sc[1], r * o.sc[2]] : r; o.p = [x, y, z]; o.c = c; return this.add(gIco(o.d === undefined ? 1 : o.d), o); }
  sph(r, x, y, z, c, o = {}) { o.s = o.sc ? [r * o.sc[0], r * o.sc[1], r * o.sc[2]] : r; o.p = [x, y, z]; o.c = c; if (o.smooth === undefined) o.smooth = true; return this.add(gSph(o.w || 8, o.h || 6), o); }
  rock(r, x, y, z, c, o = {}) {
    const sd = soupRng() * 100, f = 1.5 / r, sq = o.sq === undefined ? 0.75 : o.sq;
    o.deform = v => { const k = .72 + .56 * vnoise(v.x * f + v.y * f * .7 + sd, v.z * f - v.y * f * .6 + sd, 7); v.multiplyScalar(k); v.y *= sq; };
    if (o.l === undefined) o.l = L_ROCK; if (o.r === undefined) o.r = [soupRng() * .5, soupRng() * TAU, soupRng() * .5];
    o.s = r; o.p = [x, y, z]; o.c = c; return this.add(gIco(o.d === undefined ? 1 : o.d), o);
  }
  merge(o2, opt = {}) {
    const p = opt.p || ZERO3, s = opt.s === undefined ? 1 : opt.s, q = _sq;
    if (opt.q) q.copy(opt.q); else if (opt.r) q.setFromEuler(_se.set(opt.r[0], opt.r[1], opt.r[2])); else q.setFromEuler(_se.set(0, opt.ry || 0, 0));
    const tint = opt.tint, ao = opt.ao, nv = o2.P.length;
    const P = this.P, N = this.N, K = this.K;
    for (let i = 0; i < nv; i += 3) {
      const ly = o2.P[i + 1];
      _sp.set(o2.P[i] * s, ly * s, o2.P[i + 2] * s).applyQuaternion(q); P.push(_sp.x + p[0], _sp.y + p[1], _sp.z + p[2]);
      _sp.set(o2.N[i], o2.N[i + 1], o2.N[i + 2]).applyQuaternion(q); N.push(_sp.x, _sp.y, _sp.z);
      let g = 1; if (ao) g = lerp(ao[2], 1, smooth(ao[0], ao[1], ly));
      if (tint) K.push(o2.K[i] * tint[0] * g, o2.K[i + 1] * tint[1] * g, o2.K[i + 2] * tint[2] * g); else K.push(o2.K[i] * g, o2.K[i + 1] * g, o2.K[i + 2] * g);
    }
    for (let i = 0; i < o2.U.length; i++) this.U.push(o2.U[i]);
    for (let i = 0; i < o2.S.length; i++) this.S.push(o2.S[i]);
    return this;
  }
  mirrorXZ() {
    const P = this.P, N = this.N, K = this.K, U = this.U, S = this.S;
    for (let i = 0; i < P.length; i += 3) { let t = P[i]; P[i] = P[i + 2]; P[i + 2] = t; t = N[i]; N[i] = N[i + 2]; N[i + 2] = t; }
    const sw = (arr, a, b, n) => { for (let k = 0; k < n; k++) { const t = arr[a + k]; arr[a + k] = arr[b + k]; arr[b + k] = t; } };
    for (let v = 0; v < P.length / 3; v += 3) { sw(P, (v + 1) * 3, (v + 2) * 3, 3); sw(N, (v + 1) * 3, (v + 2) * 3, 3); sw(K, (v + 1) * 3, (v + 2) * 3, 3); sw(U, (v + 1) * 2, (v + 2) * 2, 2); sw(S, (v + 1) * 4, (v + 2) * 4, 4); }
    return this;
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.P), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(this.N), 3));
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(this.K), 3));
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(this.U), 2));
    g.setAttribute('aSurf', new THREE.BufferAttribute(new Float32Array(this.S), 4));
    g.computeBoundingSphere(); g.computeBoundingBox();
    return g;
  }
}

const COL = {
  stone: C(0x767b88), stoneD: C(0x4c505c), stoneL: C(0x9499a4), basalt: C(0x30323c), basaltL: C(0x454856),
  earth: C(0x54473c), earthD: C(0x352d27), grass: C(0x55583f), grassD: C(0x3f4231), moss: C(0x48553a),
  road: C(0x8a8176), roadD: C(0x5e574e), mud: C(0x43362b),
  wood: C(0x7a5c40), woodD: C(0x4e3a26), woodL: C(0x9a7a54), bark: C(0x3a3029), rope: C(0x8a7754),
  iron: C(0x3c4049), ironL: C(0x646b78), steel: C(0x8a93a2), brass: C(0x9a7b3a), bronze: C(0x7a5a34), gold: C(0xe2aa3c),
  bone: C(0xe0d7c0), boneD: C(0xa39a84), clothR: C(0x7c2c24), clothB: C(0x2f4c6c), clothD: C(0x2a2622), clothT: C(0x8a8068),
  slate: C(0x424a5a), thatch: C(0x8a7646), black: C(0x08090c), ember: C(0xff7a2a), crystal: C(0x7fc4ff),
  tuftA: C(0x55583f), tuftB: C(0x8a7646), snow: C(0xdfe8f4), ice: C(0x9fcfee), leaf: C(0x33492c), leafL: C(0x58703a), sand: C(0xb9976a), ash: C(0x4a4648),
  slime: C(0x4a6a44), slimeD: C(0x28402c), rat: C(0x51453c), ratD: C(0x372e28), bat: C(0x2e2a36), ogre: C(0x93a076), ogreD: C(0x63704e), leather: C(0x5a4030), skin: C(0xb98a6a),
};


const R = {
  renderer: null, scene: null, cam: null, canvas: null,
  dw: 2, dh: 2, iw: 2, ih: 2, maxIH: 620, maxPix: 690000, quality: 1, cssW: 2, cssH: 2, safe: [0, 0, 0, 0], lite: 0, opt: !HASH.noopt,
  viewH: 27, fitW: 45, fitTall: 33, shiftY: 0, px: 0.04,
  sub: new THREE.Vector2(), ditherOfs: new THREE.Vector2(),
  focusZ: 60, fade: 0, exposure: 1.0,
  rt: {}, mats: {}, fsScene: null, fsCam: null, fsMesh: null,
  NL: 12, lightPos: [], lightCol: [],
};

const USE_DOF = HASH.dof === '1' && !HASH.nodof;

const FS_VERT = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const GLSL_BAYER = `
float bayer2(vec2 a){ a = floor(a); return fract(a.x / 2.0 + a.y * a.y * 0.75); }
float bayer4(vec2 a){ return bayer2(0.5 * a) * 0.25 + bayer2(a); }
float bayer8(vec2 a){ return bayer4(0.5 * a) * 0.25 + bayer2(a); }
float hash12(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
`;

function fsMat(frag, uniforms) {
  return new THREE.ShaderMaterial({ vertexShader: FS_VERT, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false, toneMapped: false });
}

function initRenderer() {
  const canvas = R.canvas = document.getElementById('gl');
  const r = R.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, stencil: false, powerPreference: 'high-performance' });
  r.setPixelRatio(1);
  r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
  r.toneMapping = THREE.NoToneMapping;
  r.setClearColor(new THREE.Color(0.0035, 0.005, 0.011), 1);
  r.info.autoReset = false;
  R.scene = new THREE.Scene();
  R.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 220);
  R.scene.add(R.cam);
  for (let i = 0; i < R.NL; i++) { R.lightPos.push(new THREE.Vector3()); R.lightCol.push(new THREE.Vector3()); }

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 2, 0, 0, 2]), 2));
  R.fsScene = new THREE.Scene(); R.fsCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  R.fsMesh = new THREE.Mesh(g, null); R.fsMesh.frustumCulled = false; R.fsScene.add(R.fsMesh);

  const M = R.mats;
  M.atmo = fsMat(`
precision highp float;
varying vec2 vUv;
uniform sampler2D tColor; uniform sampler2D tDepth;
uniform mat4 uInvVP; uniform vec3 uCamDir; uniform vec2 uPx; uniform float uTime;
uniform vec3 uLightPos[${R.NL}]; uniform vec3 uLightCol[${R.NL}];
uniform vec3 uMistAmb; uniform vec4 uMist;
uniform vec3 uAO;
uniform vec2 uDither; uniform vec2 uWind;
${GLSL_BAYER}
vec3 wpos(vec2 uv, float d){ vec4 p = uInvVP * vec4(uv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0); return p.xyz / p.w; }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash12(i), hash12(i + vec2(1, 0)), f.x), mix(hash12(i + vec2(0, 1)), hash12(i + vec2(1, 1)), f.x), f.y); }
void main(){
  vec3 col = texture2D(tColor, vUv).rgb;
  float d = texture2D(tDepth, vUv).x;
  if (d < 0.9999) {
    vec3 P = wpos(vUv, d);
    float dr = texture2D(tDepth, vUv + vec2(uPx.x, 0.0)).x, dl = texture2D(tDepth, vUv - vec2(uPx.x, 0.0)).x;
    float du = texture2D(tDepth, vUv + vec2(0.0, uPx.y)).x, dd = texture2D(tDepth, vUv - vec2(0.0, uPx.y)).x;
    vec3 ddx = abs(dr - d) < abs(d - dl) ? wpos(vUv + vec2(uPx.x, 0.0), dr) - P : P - wpos(vUv - vec2(uPx.x, 0.0), dl);
    vec3 ddy = abs(du - d) < abs(d - dd) ? wpos(vUv + vec2(0.0, uPx.y), du) - P : P - wpos(vUv - vec2(0.0, uPx.y), dd);
    vec3 N = normalize(cross(ddx, ddy)); if (dot(N, uCamDir) > 0.0) N = -N;
    float occ = 0.0, ang = bayer4(gl_FragCoord.xy + uDither) * 6.2831853;
    for (int i = 0; i < 10; i++) {
      float fi = (float(i) + 0.5) / 10.0, a = ang + float(i) * 2.39996;
      vec2 suv = vUv + vec2(cos(a), sin(a)) * uAO.y * sqrt(fi) * uPx;
      vec3 V = wpos(suv, texture2D(tDepth, suv).x) - P;
      float vv = dot(V, V);
      occ += max(0.0, dot(V, N) - 0.035) / (vv + 0.03) * step(vv, uAO.z);
    }
    float ao = clamp(1.0 - occ * uAO.x * 0.1, 0.0, 1.0);
    col *= ao;
    float n = vn(P.xz * 0.16 + uWind) * 0.65 + vn(P.xz * 0.47 - uWind * 1.7) * 0.35;
    float tau = min(uMist.z * exp(-(max(P.y, -1.0) - uMist.x) / uMist.y), 1.25) * smoothstep(0.34, 0.86, n) * smoothstep(-2.4, -1.1, P.y);
    float f = 1.0 - exp(-tau);
    vec3 L = uMistAmb; vec3 Pm = P + vec3(0.0, 0.35, 0.0);
    for (int i = 0; i < ${R.NL}; i++) { vec3 dv = uLightPos[i] - Pm; L += uLightCol[i] / (dot(dv, dv) + 2.0); }
    col = mix(col, L * uMist.w, f);
  }
  gl_FragColor = vec4(col, 1.0);
}`, {
    tColor: { value: null }, tDepth: { value: null }, uInvVP: { value: new THREE.Matrix4() }, uCamDir: { value: new THREE.Vector3() }, uPx: { value: new THREE.Vector2() }, uTime: SH.uTime,
    uLightPos: { value: R.lightPos }, uLightCol: { value: R.lightCol }, uMistAmb: { value: new THREE.Vector3(0.05, 0.08, 0.14) }, uMist: { value: new THREE.Vector4(-0.3, 0.42, 0.75, 0.1) },
    uAO: { value: new THREE.Vector3(1.0, 18, 0.7) }, uDither: { value: R.ditherOfs }, uWind: { value: new THREE.Vector2() },
  });

  M.dof = fsMat(`
precision highp float;
varying vec2 vUv;
uniform sampler2D tColor; uniform sampler2D tDepth; uniform vec2 uPx;
uniform vec4 uDof; uniform vec4 uNear;
uniform vec2 uDither;
${GLSL_BAYER}
float cocAt(float d){ float z = d - uDof.x; return z > 0.0 ? clamp((z - uDof.y) / uDof.z, 0.0, 1.0) * uDof.w : clamp((-z - uNear.x) / uNear.y, 0.0, 1.0) * uDof.w * uNear.z; }
void main(){
  float dc = texture2D(tDepth, vUv).x, cc = cocAt(dc);
  vec3 col = texture2D(tColor, vUv).rgb; float tot = 1.0;
  if (cc < uNear.w) {
    float near = 0.0;
    for (int i = 0; i < 8; i++) {
      float a = float(i) * 0.7853982; vec2 o = vec2(cos(a), sin(a)) * uPx * uDof.w * (mod(float(i), 2.0) < 0.5 ? 0.95 : 0.5);
      float sd = texture2D(tDepth, vUv + o).x; if (sd < dc) near = max(near, cocAt(sd));
    }
    if (near < 0.5) { gl_FragColor = vec4(col, 1.0); return; }
  }
  float rad = 0.75, ang = bayer4(gl_FragCoord.xy + uDither) * 6.2831853;
  for (int i = 0; i < 40; i++) {
    ang += 2.39996323;
    vec2 tc = vUv + vec2(cos(ang), sin(ang)) * uPx * rad;
    float sd = texture2D(tDepth, tc).x, sc = cocAt(sd);
    if (sd > dc) sc = clamp(sc, 0.0, cc * 2.0);
    float m = smoothstep(rad - 0.5, rad + 0.5, sc);
    col += mix(col / tot, texture2D(tColor, tc).rgb, m); tot += 1.0;
    rad += 1.35 / rad; if (rad > uDof.w) break;
  }
  gl_FragColor = vec4(col / tot, 1.0);
}`, { tColor: { value: null }, tDepth: { value: null }, uPx: { value: new THREE.Vector2() }, uDof: { value: new THREE.Vector4(0.3, 0.02, 0.06, 9) }, uNear: { value: new THREE.Vector4(0.05, 0.04, 0.5, 0.25) }, uDither: { value: R.ditherOfs } });

  M.bright = fsMat(`
precision highp float; varying vec2 vUv; uniform sampler2D tColor; uniform vec2 uPx; uniform vec2 uThr;
void main(){
  vec3 c = texture2D(tColor, vUv + uPx * vec2(-0.5, -0.5)).rgb + texture2D(tColor, vUv + uPx * vec2(0.5, -0.5)).rgb + texture2D(tColor, vUv + uPx * vec2(-0.5, 0.5)).rgb + texture2D(tColor, vUv + uPx * vec2(0.5, 0.5)).rgb;
  c *= 0.25; float l = max(c.r, max(c.g, c.b));
  c *= smoothstep(uThr.x, uThr.x + uThr.y, l);
  gl_FragColor = vec4(min(c, vec3(24.0)), 1.0);
}`, { tColor: { value: null }, uPx: { value: new THREE.Vector2() }, uThr: { value: new THREE.Vector2(1.1, 1.6) } });
  M.blur = fsMat(`
precision highp float; varying vec2 vUv; uniform sampler2D tColor; uniform vec2 uDir;
void main(){
  vec3 c = texture2D(tColor, vUv).rgb * 0.227027;
  c += (texture2D(tColor, vUv + uDir * 1.3846).rgb + texture2D(tColor, vUv - uDir * 1.3846).rgb) * 0.316216;
  c += (texture2D(tColor, vUv + uDir * 3.2308).rgb + texture2D(tColor, vUv - uDir * 3.2308).rgb) * 0.070270;
  gl_FragColor = vec4(c, 1.0);
}`, { tColor: { value: null }, uDir: { value: new THREE.Vector2() } });

  M.comp = fsMat(`
precision highp float; varying vec2 vUv;
uniform sampler2D tColor; uniform sampler2D tBloomA; uniform sampler2D tBloomB;
uniform vec4 uGrade;
uniform vec3 uBloom;
uniform vec3 uLift; uniform vec2 uDither; uniform vec2 uRes;
${GLSL_BAYER}
vec3 filmic(vec3 x){ x = max(x, 0.0); return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
void main(){
  vec3 c = texture2D(tColor, vUv).rgb;
  c += texture2D(tBloomA, vUv).rgb * uBloom.x + texture2D(tBloomB, vUv).rgb * uBloom.y;
  c *= uGrade.x;
  vec2 q = (vUv - 0.5) * vec2(1.0, 0.92);
  float vig = smoothstep(0.9, 0.3, length(q) * 1.25);
  c *= mix(1.0 - uGrade.z, 1.0, vig);
  c = filmic(c);
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = mix(vec3(l), c, uGrade.y);
  c += uLift * (1.0 - smoothstep(0.0, 0.3, l)) * mix(0.55, 1.0, vig);
  c = pow(c, vec3(1.0 / 2.2)) * uGrade.w;
  float b = bayer8(gl_FragCoord.xy + uDither);
  c = floor(c * uBloom.z + b) / uBloom.z;
  gl_FragColor = vec4(c, 1.0);
}`, {
    tColor: { value: null }, tBloomA: { value: null }, tBloomB: { value: null },
    uGrade: { value: new THREE.Vector4(1.0, 0.92, 0.55, 1.0) }, uBloom: { value: new THREE.Vector3(0.35, 0.5, 28) },
    uLift: { value: new THREE.Vector3(0.010, 0.016, 0.030) }, uDither: { value: R.ditherOfs }, uRes: { value: new THREE.Vector2() },
  });

  M.up = fsMat(`
precision highp float; varying vec2 vUv;
uniform sampler2D tColor; uniform vec2 uTex; uniform vec2 uOut; uniform vec2 uSub; uniform float uGrain; uniform float uSeed;
${GLSL_BAYER}
void main(){
  vec2 texel = vUv * uTex + uSub, scale = max(uOut / uTex, vec2(1.0));
  vec2 tf = floor(texel), f = texel - tf, region = 0.5 - 0.5 / scale, cen = f - 0.5;
  vec2 off = (cen - clamp(cen, -region, region)) * scale + 0.5;
  vec3 c = texture2D(tColor, (tf + off) / uTex).rgb;
  float g = hash12(gl_FragCoord.xy + uSeed) - 0.5;
  c += g * uGrain * (0.35 + 0.65 * (1.0 - dot(c, vec3(0.333))));
  gl_FragColor = vec4(c, 1.0);
}`, { tColor: { value: null }, uTex: { value: new THREE.Vector2() }, uOut: { value: new THREE.Vector2() }, uSub: { value: R.sub }, uGrain: { value: 0.035 }, uSeed: { value: 0 } });
}

function resizeRenderer() {
  const dpr = Math.min(window.devicePixelRatio || 1, 3);
  const dw = Math.max(8, Math.floor(window.innerWidth * dpr)), dh = Math.max(8, Math.floor(window.innerHeight * dpr));
  R.dw = dw; R.dh = dh; R.dpr = dpr; R.cssW = dw / dpr; R.cssH = dh / dpr;
  { const el = document.getElementById('safe'), cs = el ? getComputedStyle(el) : null, v = k => cs ? Math.round((parseFloat(cs[k]) || 0) * dpr) : 0; R.safe = [v('paddingLeft'), v('paddingTop'), v('paddingRight'), v('paddingBottom')]; }
  R.renderer.setSize(dw, dh, false);
  const texel = Math.max(2, Math.sqrt(dw * dh / R.maxPix), Math.min(dw, dh) / R.maxIH);
  let ih = Math.round(dh / texel * R.quality);
  ih = Math.max(ih, Math.min(dh, 240));
  let iw = Math.max(8, Math.round(dw * ih / dh));
  if (iw > 1500) { ih = Math.round(ih * 1500 / iw); iw = 1500; }
  R.iw = iw; R.ih = ih;
  for (const k in R.rt) { R.rt[k].dispose(); if (R.rt[k].depthTexture) R.rt[k].depthTexture.dispose(); }
  const mk = (w, h, type, filter, depth) => {
    const t = new THREE.WebGLRenderTarget(w, h, { type, format: THREE.RGBAFormat, minFilter: filter, magFilter: filter, depthBuffer: !!depth, stencilBuffer: false, generateMipmaps: false });
    if (depth) { t.depthTexture = new THREE.DepthTexture(w, h); t.depthTexture.type = THREE.UnsignedIntType; }
    return t;
  };
  const HF = THREE.HalfFloatType, NE = THREE.NearestFilter, LI = THREE.LinearFilter;
  R.rt.scene = mk(iw, ih, HF, NE, true);
  R.rt.atmo = mk(iw, ih, HF, NE, false);
  if (USE_DOF) R.rt.dof = mk(iw, ih, HF, LI, false);
  const bw = Math.max(4, iw >> 1), bh = Math.max(4, ih >> 1), cw = Math.max(2, iw >> 2), ch = Math.max(2, ih >> 2);
  R.rt.bA = mk(bw, bh, HF, LI, false); R.rt.bA2 = mk(bw, bh, HF, LI, false);
  R.rt.bB = mk(cw, ch, HF, LI, false); R.rt.bB2 = mk(cw, ch, HF, LI, false);
  R.rt.final = mk(iw, ih, THREE.UnsignedByteType, LI, false);
  const hud = document.getElementById('hud'); hud.width = dw; hud.height = dh;
}

function fsPass(mat, target) {
  R.fsMesh.material = mat; R.renderer.setRenderTarget(target); R.renderer.render(R.fsScene, R.fsCam);
}

const _ivp = new THREE.Matrix4();
function renderFrame() {
  const r = R.renderer, M = R.mats, T = R.rt, cam = R.cam;
  r.info.reset();
  scheduleShadows(G.phase === 'crumble' || G.phase === 'rise');
  r.setRenderTarget(T.scene); r.render(R.scene, cam);
  const px = M.atmo.uniforms.uPx.value.set(1 / R.iw, 1 / R.ih);
  let u = M.atmo.uniforms;
  u.tColor.value = T.scene.texture; u.tDepth.value = T.scene.depthTexture;
  _ivp.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).invert(); u.uInvVP.value.copy(_ivp);
  cam.getWorldDirection(u.uCamDir.value);
  u.uAO.value.y = 0.85 / R.px;
  u.uWind.value.set(SH.uTime.value * 0.05, SH.uTime.value * 0.021);
  fsPass(M.atmo, T.atmo);
  let color = T.atmo.texture;
  if (USE_DOF && !R.lite) {
    u = M.dof.uniforms; u.tColor.value = color; u.tDepth.value = T.scene.depthTexture; u.uPx.value.copy(px);
    const zr = cam.far - cam.near, dsc = R.dofScale || 1, nd = R.dofD || 20;
    u.uDof.value.set((R.focusZ - cam.near) / zr, 3.2 * dsc / zr, 11.5 * dsc / zr, Math.max(2, Math.min(R.ih, R.iw * 1.6) * 0.0145));
    u.uNear.value.set(Math.max(4 * dsc, 0.55 * nd) / zr, Math.max(6, nd) / zr, 0.6, R.opt ? 0.25 : -1);
    fsPass(M.dof, T.dof);
    color = T.dof.texture;
  }
  u = M.bright.uniforms; u.tColor.value = color; u.uPx.value.copy(px); fsPass(M.bright, T.bA);
  u = M.blur.uniforms;
  u.tColor.value = T.bA.texture; u.uDir.value.set(1 / T.bA.width, 0); fsPass(M.blur, T.bA2);
  u.tColor.value = T.bA2.texture; u.uDir.value.set(0, 1 / T.bA.height); fsPass(M.blur, T.bA);
  u.tColor.value = T.bA.texture; u.uDir.value.set(1 / T.bB.width, 0); fsPass(M.blur, T.bB2);
  u.tColor.value = T.bB2.texture; u.uDir.value.set(0, 1 / T.bB.height); fsPass(M.blur, T.bB);
  u.tColor.value = T.bB.texture; u.uDir.value.set(1.6 / T.bB.width, 0); fsPass(M.blur, T.bB2);
  u.tColor.value = T.bB2.texture; u.uDir.value.set(0, 1.6 / T.bB.height); fsPass(M.blur, T.bB);
  u = M.comp.uniforms; u.tColor.value = color; u.tBloomA.value = T.bA.texture; u.tBloomB.value = T.bB.texture;
  u.uGrade.value.x = R.exposure; u.uGrade.value.w = R.fade; u.uRes.value.set(R.iw, R.ih);
  fsPass(M.comp, T.final);
  u = M.up.uniforms; u.tColor.value = T.final.texture; u.uTex.value.set(R.iw, R.ih); u.uOut.value.set(R.dw, R.dh); u.uSeed.value = (SH.uTime.value * 60 % 1000) * 7.13;
  fsPass(M.up, null);
}


// Earth, grass, tuft base/tips, foliage base/tips, and surface cover (sRGB).
// Each climate keeps its own substrate even when the same season is selected.
const SEASON_PALETTES = {
  spring: {
    ashen: [0x514e3b, 0x788548, 0x688641, 0xd0ab95, 0x62753d, 0xcda594, 0x829356],
    frost: [0x64543a, 0x83914a, 0x799244, 0xe1c28c, 0x6b8348, 0xd6b893, 0x91a259],
    fen:   [0x393d2b, 0x577d37, 0x5d8b3c, 0xb4c675, 0x3b6d36, 0x9ac068, 0x5d8342],
    ember: [0x444940, 0x546947, 0x566d4b, 0x9fa973, 0x375e49, 0x7f9a6a, 0x70865d],
    dunes: [0xaa8d62, 0xb3aa65, 0x899648, 0xdacb77, 0x477440, 0xa0b95a, 0xb7aa6c],
  },
  summer: {
    ashen: [0x625943, 0x657c32, 0x53792c, 0x9ead4d, 0x357131, 0x74a242, 0x83934b],
    frost: [0x80683c, 0xa59b42, 0x869239, 0xdfc36b, 0x4f792e, 0x92a240, 0xb4aa60],
    fen:   [0x41442a, 0x54752b, 0x5b8528, 0xa6b641, 0x2c6528, 0x6d9e32, 0x59722f],
    ember: [0x484f40, 0x556b45, 0x5b7350, 0x9baf73, 0x3a6244, 0x829d6b, 0x768d5e],
    dunes: [0xc5a170, 0xcfad73, 0xaa8d3d, 0xe2bd5a, 0x45692d, 0x86a145, 0xdabd87],
  },
  autumn: {
    ashen: [0x635044, 0x966239, 0x97582c, 0xdba255, 0x9e482c, 0xe5a04a, 0xb97b43],
    frost: [0x75583e, 0xa47947, 0xa96e2e, 0xddad55, 0x9a4c28, 0xd99941, 0xc49050],
    fen:   [0x494033, 0x7e6034, 0x8d682e, 0xc8974a, 0x85552d, 0xc68c41, 0x986e3e],
    ember: [0x4c4c43, 0x64634c, 0x716344, 0xa18d5b, 0x526452, 0x819367, 0x88805b],
    dunes: [0xad855d, 0xc49559, 0xa9742d, 0xdfa25b, 0x7a6939, 0xc6a356, 0xc7985c],
  },
  winter: {
    ashen: [0x4d4f53, 0x6e7979, 0x818b89, 0xc3d4d4, 0x526267, 0xaebfc6, 0xd8e9f0],
    frost: [0x5a514b, 0x7e847f, 0x8e9894, 0xd4dddd, 0x697673, 0xb4c8cc, 0xe2eef3],
    fen:   [0x343b35, 0x566761, 0x687970, 0xacbeb6, 0x454f49, 0xa2b7af, 0xc7d9d5],
    ember: [0x40393f, 0x59565d, 0x726d75, 0xa9afb8, 0x47434a, 0x9fa7b5, 0xbfc9d4],
    dunes: [0x8f806d, 0xab9f8f, 0x8b8973, 0xc5c4ad, 0x526760, 0xa3b3a1, 0xd3dbdf],
  },
};

const SEASON_LOOKS = {
  spring: {
    light: [0xb6d8cc, 0x686649, 0xdae5d0, 0x89b3ab], tint: .43, atmosphere: [.105, .157, .147],
    cover: [.32, .72, 1.1, .20], surface: [.63, .26, .37, 0], mist: [.01, .11, .08, .01], grade: [.07, .025], sway: 1.24,
    weather: [.31, [.92, -4.6, .58], [.06, .65], [.032, .062], [.77, .88, .93, .42], [.47, 0, .76], [-1, 12]],
    accent: [.13, [.45, -.34, .31], [.8, .72], [.045, .085], [.95, .57, .69, .46], [.55, 0, .23], [0, 6.5]],
  },
  summer: {
    light: [0x9dbcdf, 0x817039, 0xffe0a0, 0x86acf0], tint: .46, atmosphere: [.105, .113, .155],
    cover: [.25, .78, .97, .16], surface: [.98, .15, .48, .035], mist: [-.06, -.11, -.12, -.025], grade: [.12, .08], sway: .76,
    weather: [.19, [.32, .11, .22], [1.1, .96], [.035, .065], [1.7, 1.36, .34, 0], [.66, 1.25, 0], [.1, 4.4]],
    accent: [.10, [.66, .05, .28], [.52, .52], [.04, .063], [.92, .82, .5, .67], [.42, 0, .13], [-.4, 6.3]],
  },
  autumn: {
    light: [0xbba6ad, 0x855133, 0xffbd79, 0x9687a0], tint: .53, atmosphere: [.194, .116, .084],
    cover: [.57, .72, 1.36, .31], surface: [.93, .17, .56, .025], mist: [-.1, .07, .13, .035], grade: [.14, .04], sway: 1.57,
    weather: [.29, [1.45, -.59, .78], [1.2, 1.12], [.05, .102], [1.15, .46, .15, .43], [.72, 0, .24], [-.5, 8.7]],
    accent: [.13, [1.9, -.38, .49], [.85, 1.32], [.037, .072], [1.16, .79, .28, .48], [.58, 0, .25], [-.5, 5.4]],
  },
  winter: {
    light: [0xc0d7ef, 0x647588, 0xd6e9ff, 0x8bb5e3], tint: .61, atmosphere: [.135, .183, .242],
    cover: [.93, .53, 1.52, .21], surface: [.84, .72, .16, 0], mist: [.04, .08, .06, .035], grade: [-.13, .035], sway: 1.31,
    weather: [.40, [.69, -.98, .43], [.70, .78], [.037, .087], [.9, .98, 1.12, .35], [.72, 0, .15], [-1, 12.5]],
    accent: [.20, [1.42, -.50, .53], [.49, .67], [.025, .057], [.75, .91, 1.1, .46], [.62, 0, .26], [-.7, 8.8]],
  },
};

const _seasonColor = new THREE.Color(), _seasonTarget = new THREE.Color();
function seasonHex(a, b, t) { return _seasonColor.set(a).lerp(_seasonTarget.set(b), t).getHex(); }

function seasonalWeather(b, s, season) {
  const [nA, velA, swayA, sizeA, colA, alA, yA] = s.weather;
  const mountainRain = !b.noRain && b.battlefield === 'yaoshan' && season !== 'winter';
  const accent = mountainRain ? WEATHER_PROFILES.rain.a
    : b.battlefield === 'huolu' && season !== 'winter' ? WEATHER_PROFILES.wind.b : s.accent;
  const [nB, velB, swayB, sizeB, colB, alB, yB] = accent;
  const density = b.noRain && season === 'spring' ? 0 : mountainRain ? .22 : b.battlefield === 'huolu' ? .70 : 1;
  return { n: [nA * density, nB * (mountainRain ? .84 : 1)], velA, swayA, sizeA, colA, alA, yA,
    velB, swayB, sizeB, colB, alB, yB, amb: mixC(b.wx.amb, s.atmosphere, .46) };
}

function makeSeasonalBiome(b, season) {
  const s = SEASON_LOOKS[season];
  const paletteKey = b.paletteKey ?? b.key;
  const [earth, grass, tuftA, tuftB, leaf, leafL, coverHex] = SEASON_PALETTES[season][paletteKey];
  const col = {
    ...b.col, earth, grass, tuftA, tuftB, leaf, leafL,
    earthD: seasonHex(b.col.earthD, earth, .27), grassD: seasonHex(b.col.grassD, grass, .60),
    bark: seasonHex(b.col.bark, leaf, b.key === 'ember' ? .23 : .13),
  };
  const t = b.battlefield === 'yaoshan' && season !== 'winter' ? s.tint * .38 : s.tint, a = s.atmosphere;
  const cover = s.cover.slice();
  if (season === 'winter') cover[0] *= ({ ashen: 1, frost: 1.03, fen: .80, ember: .52, dunes: .59 })[paletteKey];
  else if (b.cover[0]) cover[0] = lerp(cover[0], b.cover[0], .43);
  // Seasonal boards share the base biome's routes, encounters, props and liquid settings.
  return {
    ...b, season, col, cover, coverCol: C(coverHex), coverP: s.surface,
    hemi: [seasonHex(b.hemi[0], s.light[0], t), seasonHex(b.hemi[1], s.light[1], t), b.hemi[2]],
    moon: [seasonHex(b.moon[0], s.light[2], t), b.moon[1]], fill: [seasonHex(b.fill[0], s.light[3], t * .7), b.fill[1]],
    clear: mixC(b.clear, a, .085), mistAmb: mixC(b.mistAmb, a, .45),
    mist: b.mist.map((v, i) => v + s.mist[i]), sky: mixC(b.sky, a, .35), lift: mixC(b.lift, a, .105),
    sat: b.sat + s.grade[0], expo: b.expo + s.grade[1], sprAmb: mixC(b.sprAmb, a, .24),
    sway: b.sway * s.sway, wx: seasonalWeather(b, s, season),
  };
}


const COL0 = Object.assign({}, COL);
const BIOMES = [
  {
    key: 'ashen', name: '河滩守关', song: true, objective: '守关城楼', enemyStart: { kind: 'camp', name: '金军渡口营寨' },
    col: { stone: 0x686765, stoneD: 0x413e3b, stoneL: 0x8a8579, earth: 0x64574a, earthD: 0x4c4035, grass: 0x565c4a, grassD: 0x3e473b, road: 0x8c7865, roadD: 0x615043, mud: 0x504437, wood: 0x735641, woodD: 0x483b31, woodL: 0x9c7852, bark: 0x443e36, tuftA: 0x747457, tuftB: 0x9b8c65 },
    strata: [0x81776b, 0x4c4b48, 0x65574b, 0x777873, 0x66564a, 0x585651, 0x898476, 0x564c41],
    hemi: [0xa5b8c9, 0x4b463d, 1.25], moon: [0xc7d6df, 1.4], fill: [0x74939d, .44], moonPos: [14, 44, -34],
    clear: [.009, .015, .020], mistAmb: [.12, .155, .19], mist: [.1, .68, 1.25, .16], sky: [.035, .052, .065], lift: [.018, .025, .032], sat: .84, expo: 1.06, sprAmb: [.078, .095, .11],
    cover: [0, .55, .3, .5], coverCol: [1, 1, 1], coverP: [.7, .6, 0, 0],
    wat: [0, 1, 1, 0], watA: [.027, .054, .068], watB: [.31, .44, .52], fall: [0, 1, 1, 0], fallA: [.035, .065, .082], fallB: [.22, .33, .43], spray: 'water',
    relief: [1.7, .5, .26, 0], puddles: 11, ponds: 1, sway: 1, wind: 1, beacon: .70, beaconSize: 1.22,
    wx: { n: [.05, 0], velA: [.35, -.12, .18], swayA: [.5, .5], sizeA: [.03, .055], colA: [.75, .8, .95, 1], alA: [.5, 0, 0], yA: [-1, 9], velB: [0, 0, 0], swayB: [0, 0], sizeB: [.05, .05], colB: [1, 1, 1, 1], alB: [0, 0, 0], yB: [0, 1], amb: [.1, .14, .22] },
    roster: ['skel', 'knight', 'rat', 'jinHeavy', 'jinIron'],
    waveLead: [null, 'knight', 'rat', 'jinHeavy', 'jinIron'],
    mobs: {}, early: {}, boss: ['giant', 'ogre'],
    trees: [['willow', 7, 2.5, 3.8], ['tree', 4, 2.3, 3.5]], stumps: 3, rocks: 49, tufts: 320, webs: 0,
  },
  {
    key: 'frost', name: '霜原守寨', song: true, plain: true, objective: '宋军木寨', enemyStart: { kind: 'camp', name: '金军霜原营寨' },
    col: { stone: 0x8e8068, stoneD: 0x5b5042, stoneL: 0xb1a183, earth: 0x7d6446, earthD: 0x564331, grass: 0x898157, grassD: 0x665d40, moss: 0x626b46, road: 0xac8b60, roadD: 0x796147, mud: 0x544434, bark: 0x534235, wood: 0x896344, woodD: 0x563a2d, woodL: 0xb79062, tuftA: 0x887545, tuftB: 0xb9a06c, leaf: 0x586442, leafL: 0x7d8051 },
    strata: [0xa1865f, 0x66503b, 0x8a6b4a, 0xb29971, 0x72583f, 0x907757, 0xb5a384, 0x695744],
    hemi: [0xb8c4cf, 0x635438, 1.28], moon: [0xf0cb95, 1.58], fill: [0x8ea8c5, .48], moonPos: [22, 33, -29],
    clear: [.018, .021, .024], mistAmb: [.16, .147, .12], mist: [-.25, .39, .85, .1], sky: [.068, .072, .076], lift: [.024, .026, .028], sat: .93, expo: 1.07, sprAmb: [.14, .135, .11],
    cover: [0, .55, .3, .5], coverCol: [1, 1, 1], coverP: [.7, .6, 0, 0],
    wat: [0, 1, 1, 0], watA: [.03, .075, .12], watB: [.4, .48, .58], fall: [0, 1, 1, 0], fallA: [.1, .17, .27], fallB: [.46, .58, .72], spray: 'none',
    relief: [.65, .13, .2, 0], puddles: 0, ponds: 0, sway: 1.25, wind: 1.23, beacon: .42, beaconSize: .64,
    wx: { n: [0, .12], velA: [0, 0, 0], swayA: [0, 0], sizeA: [.03, .04], colA: [1, 1, 1, 1], alA: [0, 0, 0], yA: [0, 1], velB: [3.1, .06, .6], swayB: [.25, .88], sizeB: [.043, .066], colB: [.82, .69, .43, 1], alB: [.24, 0, .2], yB: [.1, 2.8], amb: [.17, .15, .12] },
    roster: ['skel', 'knight', 'rat', 'jinHeavy', 'jinIron'],
    waveLead: [null, 'rat', 'knight', 'jinIron', 'jinHeavy'],
    mobs: {}, early: {}, boss: ['ogre', 'giant'],
    trees: [['tree', 2, 2.2, 2.8]], stumps: 1, rocks: 23, tufts: 440, webs: 0,
  },
  {
    key: 'fen', name: '长社龙纛', song: true, standard: true, objective: '御驾龙纛', enemyStart: { kind: 'camp', name: '金军围城大寨' },
    col: { stone: 0x5c6858, stoneD: 0x384234, stoneL: 0x84907a, earth: 0x3b3a28, earthD: 0x24261a, grass: 0x40582c, grassD: 0x2c3e22, moss: 0x4c682e, road: 0x6c6a56, roadD: 0x48483a, mud: 0x2a281c, bark: 0x2c2820, tuftA: 0x486a30, tuftB: 0x7a8a40, leaf: 0x2a4626, leafL: 0x4c6c34 },
    strata: [0x5a5a40, 0x2c3226, 0x4a4030, 0x66705a, 0x3a3020, 0x44503a, 0x777a5c, 0x33382a],
    hemi: [0xa7b5ba, 0x424245, 1.27], moon: [0xe1e4ea, 1.5], fill: [0x8a9eae, .43], moonPos: [10, 46, -32],
    clear: [.009, .012, .016], mistAmb: [.15, .152, .16], mist: [-.14, .55, .91, .14], sky: [.049, .058, .061], lift: [.021, .023, .026], sat: .67, expo: 1.02, sprAmb: [.04, .08, .065],
    cover: [.23, .8, 1.1, .55], coverCol: [.075, .125, .05], coverP: [.92, .3, .4, 0],
    wat: [0, .75, .9, 0], watA: [.023, .045, .047], watB: [.32, .40, .41], fall: [0, .8, .9, 0], fallA: [.016, .034, .018], fallB: [.17, .27, .18], spray: 'water',
    relief: [1.0, .3, .7, 0], puddles: 6, ponds: 1, sway: 1.05, wind: 1.2, beacon: .14, beaconSize: .31,
    wx: { n: [0, .09], velA: [.12, .02, .08], swayA: [1.3, .45], sizeA: [.05, .085], colA: [1.3, 1.9, .4, 0], alA: [1, 1.3, 0], yA: [.3, 3.4], velB: [.2, -.07, .12], swayB: [.6, .4], sizeB: [.03, .05], colB: [.7, .95, .7, 1], alB: [.5, 0, 0], yB: [-1, 7], amb: [.09, .2, .15] },
    roster: ['skel', 'knight', 'rat', 'jinHeavy', 'jinIron'],
    waveLead: [null, 'knight', 'jinHeavy', 'jinIron', 'rat'],
    mobs: {}, early: {}, boss: ['giant', 'ogre'],
    trees: [['willow', 4, 2.2, 3.4], ['tree', 3, 2.2, 3.3]], stumps: 3, rocks: 36, tufts: 350, webs: 0,
  },
  {
    key: 'ember', name: '尧山雨战', song: true, battlefield: 'yaoshan', objective: '石寨', enemyStart: { kind: 'array', name: '金军山前大阵' },
    col: { stone: 0x4b5355, stoneD: 0x282e32, stoneL: 0x737f80, earth: 0x3b4039, earthD: 0x1c1819, grass: 0x435448, grassD: 0x2b3c33, moss: 0x3a3230, road: 0x666c60, roadD: 0x3c3634, mud: 0x1e1716, bark: 0x15110f, tuftA: 0x3a2c24, tuftB: 0x6a4a30 },
    strata: [0x3a363c, 0x1c1a20, 0x4a514e, 0x2a262c, 0x56625a, 0x242026, 0x4a4650, 0x303b3a],
    hemi: [0x899da7, 0x3e4740, 1.27], moon: [0xc5d9e2, 1.34], fill: [0x638594, .4], moonPos: [18, 40, -32],
    clear: [.012, .023, .028], mistAmb: [.095, .13, .15], mist: [-.24, .64, .86, .15], sky: [.023, .049, .059], lift: [.017, .023, .027], sat: .70, expo: .97, sprAmb: [.05, .09, .10],
    cover: [.42, .78, .9, .55], coverCol: [.06, .09, .08], coverP: [.94, .4, .4, 0],
    wat: [0, 1, 1, 0], watA: [.027, .056, .063], watB: [.32, .40, .43], fall: [0, 1, 1, 0], fallA: [.02, .05, .05], fallB: [.20, .3, .32], spray: 'water',
    relief: [1.9, .48, 1.05, 0], puddles: 13, ponds: 0, sway: 1.05, wind: 1.45, beacon: .22, beaconSize: .34,
    wx: { amb: [.13, .18, .19] },
    roster: ['knight','skel','jinHeavy','rat','jinIron'], waveLead: [null,'knight','jinHeavy','rat','jinIron'],
    mobs: {}, early: {}, boss: ['giant','ogre'],
    trees: [['pine', 9, 2.3, 4.2], ['tree', 4, 2.3, 3.7]], stumps: 3, rocks: 71, tufts: 155, webs: 0,
  },
  {
    key: 'dunes', name: '获鹿决战', song: true, battlefield: 'huolu', objective: '帅营', enemyStart: { kind: 'array', name: '金军平野大阵' },
    col: { stone: 0xb08e6c, stoneD: 0x7a5c48, stoneL: 0xd4b48c, earth: 0xa88c66, earthD: 0x7c6448, grass: 0xbca27a, grassD: 0x927856, moss: 0x7a7444, road: 0xa89478, roadD: 0x786652, mud: 0x64503a, bark: 0x4c3a28, tuftA: 0x8a8048, tuftB: 0xc0a860, leaf: 0x38582e, leafL: 0x66863e },
    strata: [0xb8845c, 0x8e5a40, 0xd6b080, 0x744a38, 0xc89866, 0x9c6a4c, 0xe4cca0, 0x805640],
    hemi: [0xb6b2a1, 0x594c32, 1.22], moon: [0xf3e1b9, 1.48], fill: [0x819ca1, .35], moonPos: [26, 32, -36],
    clear: [.016, .014, .010], mistAmb: [.13, .115, .082], mist: [-.20, .48, .56, .12], sky: [.06, .051, .034], lift: [.029, .024, .015], sat: .79, expo: 1.03, sprAmb: [.09, .078, .05],
    cover: [.48, .76, .9, .68], coverCol: [.30, .24, .14], coverP: [.95, .5, .25, .05],
    wat: [0, 1, 1, 0], watA: [.028, .039, .03], watB: [.27, .33, .32], fall: [0, 1, 1, 0], fallA: [.02, .06, .07], fallB: [.24, .36, .38], spray: 'water',
    relief: [.64, .29, .28, 0], puddles: 5, ponds: 0, sway: 1.3, wind: 1.35, beacon: .22, beaconSize: .36,
    wx: { amb: [.20, .17, .10] },
    roster: ['rat','knight','jinHeavy','jinIron','skel'], waveLead: [null,'rat','knight','jinHeavy','jinIron'],
    mobs: {}, early: {}, boss: ['loushi'],
    trees: [['tree', 7, 2.3, 3.8]], stumps: 2, rocks: 26, tufts: 255, webs: 0,
  },
];
const BAGONG = {
  ...BIOMES[0], key: 'bagong', name: '八公山·下蔡', chapter: '隔淮守城', objective: '下蔡城',
  battlefield: 'bagong', enemyStart: { kind: 'camp', name: '淮北金军大寨' }, paletteKey: 'ashen', half: 36, riverHalf: 3.2, relief: [1.2, .32, .2, 0], ponds: 0, puddles: 5,
  clear: [.016, .023, .029], watA: [.045, .12, .145], watB: [.35, .59, .67],
  trees: [['willow', 13, 2.5, 3.8], ['tree', 15, 2.3, 3.5]], rocks: 60, tufts: 540,
};
const CAMPAIGN = [BAGONG, BIOMES[2], BIOMES[3], BIOMES[4]];
const YAO_DUEL = {
  ...BIOMES[3], key: 'yao-duel', paletteKey: 'ember', name: '尧山决战', chapter: '宋金对攻', objective: '宋军大营',
  half: 33, halfZ: 48, duel: true, noRain: true,
  col: { ...BIOMES[3].col, road: 0x8c826b, roadD: 0x574e42 },
  hemi: [0xadc3cf, 0x625b50, 1.45], moon: [0xffdab0, 2.08], fill: [0x859fc5, .48], moonPos: [-38, 43, 24],
  clear: [.016, .023, .027], mistAmb: [.105, .14, .16], mist: [-.49, .49, .46, .12],
  lift: [.018, .023, .027], sat: .79, expo: 1.06,
};
const MAPS = [...CAMPAIGN, YAO_DUEL, BIOMES[0], BIOMES[1]];

function selectCampaignStart(value, boardIndex) {
  const map = MAPS.find(b => b.key === value || b.name === value) ?? BIOMES[value];
  const start = CAMPAIGN.indexOf(map);
  BIOME.skirmish = map && start < 0 ? { map, boardIndex } : null;
  BIOME.start = (BIOME.skirmish ? -1 : Math.max(0, start)) - boardIndex;
}
function objectiveName(B) { return B.bio.objective; }
function victoryLabel(B) { return '守住了' + objectiveName(B); }
const BIOME = { start: 0 };
const SEASON_BOARDS = new Map();
function selectedSeason(value = HASH.season) { return Object.prototype.hasOwnProperty.call(SEASON_LOOKS, value) ? value : 'autumn'; }
function defeatLabel(B) { return objectiveName(B) + '失守'; }
function biomeFor(index) {
  const n = CAMPAIGN.length, i = ((BIOME.start + index) % n + n) % n;
  const base = BIOME.skirmish?.boardIndex === index ? BIOME.skirmish.map : CAMPAIGN[i];
  const season = selectedSeason();
  const key = base.key + ':' + season;
  if (!SEASON_BOARDS.has(key)) SEASON_BOARDS.set(key, makeSeasonalBiome(base, season));
  return SEASON_BOARDS.get(key);
}
function applyBiomePalette(b) { Object.assign(COL, COL0); for (const k in b.col) COL[k] = C(b.col[k]); }

const LOOK = { cur: null, to: null, bio: null };
function lookOf(b) {
  return { hs: C(b.hemi[0]), hg: C(b.hemi[1]), hi: [b.hemi[2]], mc: C(b.moon[0]), mi: [b.moon[1]], fc: C(b.fill[0]), fi: [b.fill[1]], clear: b.clear.slice(), mAmb: b.mistAmb.slice(), mist: b.mist.slice(), sky: b.sky.slice(), lift: b.lift.slice(), grade: [b.sat, b.expo], amb: b.sprAmb.slice(), wamb: b.wx.amb.slice() };
}
const _lc = new THREE.Color();
function applyLook(L) {
  LT.hemi.color.setRGB(L.hs[0], L.hs[1], L.hs[2]); LT.hemi.groundColor.setRGB(L.hg[0], L.hg[1], L.hg[2]); LT.hemi.intensity = L.hi[0];
  LT.moon.color.setRGB(L.mc[0], L.mc[1], L.mc[2]); LT.moon.intensity = L.mi[0]; LT.fill.color.setRGB(L.fc[0], L.fc[1], L.fc[2]); LT.fill.intensity = L.fi[0];
  R.renderer.setClearColor(_lc.setRGB(L.clear[0], L.clear[1], L.clear[2]), 1);
  const a = R.mats.atmo.uniforms, c = R.mats.comp.uniforms;
  a.uMistAmb.value.set(L.mAmb[0], L.mAmb[1], L.mAmb[2]); a.uMist.value.set(L.mist[0], L.mist[1], L.mist[2], L.mist[3]);
  SH.uSky.value.setRGB(L.sky[0], L.sky[1], L.sky[2]); c.uLift.value.set(L.lift[0], L.lift[1], L.lift[2]); c.uGrade.value.y = L.grade[0]; R.exposure = L.grade[1];
  FX.alpha.mesh.material.uniforms.uAmb.value.set(L.amb[0], L.amb[1], L.amb[2]); WX.u.uAmb.value.set(L.wamb[0], L.wamb[1], L.wamb[2]);
}
function setBiomeLook(B, instant) {
  const b = B.bio; LOOK.bio = b; LOOK.to = lookOf(b);
  if (instant || !LOOK.cur) LOOK.cur = lookOf(b);
  SH.uCover.value.fromArray(b.cover); SH.uCoverCol.value.fromArray(b.coverCol); SH.uCoverP.value.fromArray(b.coverP);
  SH.uWat.value.fromArray(b.wat); SH.uWatA.value.fromArray(b.watA); SH.uWatB.value.fromArray(b.watB); SH.uWind.value = b.sway;
  const f = MAT.fall.uniforms; f.uFP.value.fromArray(b.fall); f.uFA.value.fromArray(b.fallA); f.uFB.value.fromArray(b.fallB);
  setWeatherBoard(B, instant);
  const m = B.mirrored, p = b.moonPos; LT.moon.position.set(m ? p[2] : p[0], p[1], m ? p[0] : p[2]); LT.moon.target.position.set(0, 0, 0);
  const shadow = LT.moon.shadow, sc = shadow.camera;
  const radius = b.duel ? Math.hypot(B.half, B.halfZ) + 2 : BH * 1.7;
  sc.left = sc.bottom = -radius; sc.right = sc.top = radius;
  sc.far = b.duel ? 145 : 130;
  sc.updateProjectionMatrix();
  shadow.needsUpdate = true;
  applyLook(LOOK.cur); updateWeather(0, LOOK.cur, b.sway);
}
function updateBiomeLook(dt) {
  if (!LOOK.cur) return;
  const k = 1 - Math.exp(-dt * 1.6), a = LOOK.cur, b = LOOK.to;
  for (const key in a) { const x = a[key], y = b[key]; for (let i = 0; i < x.length; i++) x[i] += (y[i] - x[i]) * k; }
  applyLook(a); updateWeather(dt, a, LOOK.bio.sway);
}


const MAP_SCALE = 1.5, BH = 18 * MAP_SCALE, CHUNK = 6;
const CELL = 0.5, ROAD_HALF = 1.25, PATH_STEP = 0.3, PAD_COUNT = 20;
const CAVE_X = -BH + 3.4, GATE_Z = -BH + 6.6;

function segDist(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz;
  let t = l2 > 0 ? ((px - ax) * dx + (pz - az) * dz) / l2 : 0; t = sat(t);
  const cx = ax + dx * t, cz = az + dz * t;
  return Math.hypot(px - cx, pz - cz);
}
function segInter(a, b, c, d) {
  const r0 = b[0] - a[0], r1 = b[1] - a[1], s0 = d[0] - c[0], s1 = d[1] - c[1], den = r0 * s1 - r1 * s0;
  if (Math.abs(den) < 1e-9) return -1;
  const t = ((c[0] - a[0]) * s1 - (c[1] - a[1]) * s0) / den, u = ((c[0] - a[0]) * r1 - (c[1] - a[1]) * r0) / den;
  return (t >= 0 && t <= 1 && u >= 0 && u <= 1) ? t : -1;
}
function catmull(pts, step) {
  const raw = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
    for (let k = 0; k < 24; k++) {
      const t = k / 24, t2 = t * t, t3 = t2 * t;
      const f = (a, b, c, d) => 0.5 * ((2 * b) + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      raw.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  raw.push(pts[pts.length - 1].slice());
  return resample(raw, step);
}
function resample(raw, step) {
  const out = [raw[0].slice()]; let acc = 0;
  for (let i = 1; i < raw.length; i++) {
    let ax = raw[i - 1][0], az = raw[i - 1][1]; const bx = raw[i][0], bz = raw[i][1];
    let seg = Math.hypot(bx - ax, bz - az);
    while (acc + seg >= step) {
      const t = (step - acc) / seg; ax = ax + (bx - ax) * t; az = az + (bz - az) * t; out.push([ax, az]);
      seg = Math.hypot(bx - ax, bz - az); acc = 0;
    }
    acc += seg;
  }
  const l = raw[raw.length - 1], o = out[out.length - 1];
  if (Math.hypot(l[0] - o[0], l[1] - o[1]) > step * 0.4) out.push(l.slice());
  return out;
}
function relax(poly, iters) {
  for (let k = 0; k < iters; k++) for (let i = 1; i < poly.length - 1; i++) {
    poly[i][0] = poly[i][0] * 0.5 + (poly[i - 1][0] + poly[i + 1][0]) * 0.25;
    poly[i][1] = poly[i][1] * 0.5 + (poly[i - 1][1] + poly[i + 1][1]) * 0.25;
  }
  return poly;
}
function polyMinDist(poly, x, z, i0 = 0, i1 = poly.length - 1) {
  let best = 1e9, bi = 0;
  for (let i = i0; i < i1; i++) { const d = segDist(x, z, poly[i][0], poly[i][1], poly[i + 1][0], poly[i + 1][1]); if (d < best) { best = d; bi = i; } }
  return [best, bi];
}

function tryRoad(rng) {
  const zc = rng.range(-13.5, 13.5), kx = rng.range(.75, 15.75);
  const way = [[-BH + .4, zc], [CAVE_X + 2.6, zc]];
  const endA = [kx, GATE_Z + 7.8], endB = [kx, GATE_Z];
  let cur = way[1], dir = 0;
  const nMid = rng.int(6, 9);
  const clearOf = (p, upto) => { for (let i = 0; i < upto; i++) if (segDist(p[0], p[1], way[i][0], way[i][1], way[i + 1][0], way[i + 1][1]) < 6.2) return false; return true; };
  for (let k = 0; k < nMid; k++) {
    let ok = false;
    for (let t = 0; t < 30 && !ok; t++) {
      const a = dir + rng.range(-2.3, 2.3), len = rng.range(9.5, 19.5);
      const p = [cur[0] + Math.cos(a) * len, cur[1] + Math.sin(a) * len];
      if (p[0] < -19.3 || p[0] > 21.8 || p[1] < -16 || p[1] > 22) continue;
      if (p[0] + p[1] > 36) continue;
      if (Math.abs(p[0] - kx) < 6.5 && p[1] < -4) continue;
      if (!clearOf(p, way.length - 2)) continue;
      let bad = false;
      for (let i = 0; i < way.length - 2 && !bad; i++) {
        if (segInter(cur, p, way[i], way[i + 1]) >= 0) bad = true;
        for (let u = 0.25; u <= 1 && !bad; u += 0.25) if (segDist(cur[0] + (p[0] - cur[0]) * u, cur[1] + (p[1] - cur[1]) * u, way[i][0], way[i][1], way[i + 1][0], way[i + 1][1]) < 5.6) bad = true;
      }
      if (bad) continue;
      way.push(p); dir = Math.atan2(p[1] - cur[1], p[0] - cur[0]); cur = p; ok = true;
    }
    if (!ok) return null;
  }
  way.push(endA, endB);
  let poly = relax(catmull(way, PATH_STEP), 10);
  poly = resample(poly, PATH_STEP);
  poly[poly.length - 1] = [kx, GATE_Z];
  const n = poly.length, L = (n - 1) * PATH_STEP;
  if (L < 111 || L > 135) return null;
  const gap = Math.round(10 / PATH_STEP);
  for (let i = 0; i < n; i++) {
    const [x, z] = poly[i], s = i * PATH_STEP;
    if (x > 23 || z > 23 || z < GATE_Z - .2 || x + z > 39) return null;
    if (s > 7 && x < CAVE_X + 2.4) return null;
    if (s < L - 5.5 && Math.abs(x - kx) < 5.6 && z < GATE_Z + 2.8) return null;
    if (s > 7 && s < L - 6 && (z < GATE_Z + 2.2)) return null;
    for (let j = i + gap; j < n; j += 2) if (Math.hypot(poly[j][0] - x, poly[j][1] - z) < 6.0) return null;
    if (i >= 4 && i < n - 4) {
      const a = Math.atan2(poly[i][1] - poly[i - 4][1], poly[i][0] - poly[i - 4][0]), b = Math.atan2(poly[i + 4][1] - poly[i][1], poly[i + 4][0] - poly[i][0]);
      if (Math.abs(angDiff(a, b)) > 0.62) return null;
    }
  }
  return { poly, L, zc, kx, way };
}

// Find a river-side run immediately after the bridge. The road must turn toward
// the channel and track its direction while leaving room for a dry shoulder.
function findFenBank(road, stream, cross) {
  const { poly } = road;
  const lo = cross.j + 15, hi = cross.j + 29;
  if (hi + 3 >= poly.length) return null;
  const heading = i => Math.atan2(poly[i + 3][1] - poly[i - 3][1], poly[i + 3][0] - poly[i - 3][0]);
  const turn = angDiff(cross.ra, heading(hi));
  if (Math.abs(turn) < .5) return null;
  const side = Math.sign(turn);
  let parallel = false;
  for (const i of [lo, lo + 5, lo + 10, hi]) {
    const [x, z] = poly[i], [gap, j] = polyMinDist(stream, x, z), a = heading(i);
    if (gap < 3.25 || gap > 5.55 || j < 6 || j >= stream.length - 3) return null;
    const [sx, sz] = stream[j];
    if (Math.sign(Math.cos(a) * (sz - z) - Math.sin(a) * (sx - x)) !== side) return null;
    const b = Math.atan2(stream[j + 2][1] - stream[j - 2][1], stream[j + 2][0] - stream[j - 2][0]);
    const angle = Math.abs(angDiff(a, b)), alignment = Math.min(angle, PI - angle);
    if (i >= lo + 5 && alignment > .89) return null;
    if (alignment < .65) parallel = true;
  }
  return parallel ? { lo, hi, side } : null;
}

function tryStream(rng, road, profile) {
  const { poly, L, kx } = road;
  const fen = profile === 'fen' || profile === true, ravine = profile === 'ravine';
  const tries = fen ? 100 : 60;
  for (let t = 0; t < tries; t++) {
    const sx = rng.range(-15, 18), sz = rng.range(-18.75, 3);
    if (Math.abs(sx - kx) < 7 && sz < GATE_Z + 4.4) continue;
    if (polyMinDist(poly, sx, sz)[0] < 3.6) continue;
    const front = rng.chance(0.6);
    const ex = front ? rng.range(-19.5, 19.5) : BH + 0.6, ez = front ? BH + 0.6 : rng.range(-10.5, 19.5);
    const mx = (sx + ex) / 2 + rng.range(-5, 5), mz = (sz + ez) / 2 + rng.range(-5, 5);
    const raw = [];
    for (let k = 0; k <= 40; k++) { const u = k / 40, a = (1 - u) * (1 - u), b = 2 * u * (1 - u), c = u * u; raw.push([a * sx + b * mx + c * ex, a * sz + b * mz + c * ez]); }
    const sp = resample(raw, 0.5);
    if (sp.length < 20) continue;
    let cross = null, count = 0, bad = false;
    for (let i = 0; i < sp.length - 1 && !bad; i++) {
      for (let j = 0; j < poly.length - 1; j++) {
        const tt = segInter(sp[i], sp[i + 1], poly[j], poly[j + 1]);
        if (tt >= 0) {
          count++; if (count > 1) { bad = true; break; }
          const sa = Math.atan2(sp[i + 1][1] - sp[i][1], sp[i + 1][0] - sp[i][0]), ra = Math.atan2(poly[j + 1][1] - poly[j][1], poly[j + 1][0] - poly[j][0]);
          let rel = Math.abs(angDiff(sa, ra)); if (rel > HPI) rel = PI - rel;
          cross = { i, j, s: j * PATH_STEP, x: sp[i][0] + (sp[i + 1][0] - sp[i][0]) * tt, z: sp[i][1] + (sp[i + 1][1] - sp[i][1]) * tt, rel, ra };
        }
      }
    }
    if (bad || count !== 1) continue;
    if (cross.s < L * .22 || cross.s > L * .78) continue;
    if (ravine) {
      if (cross.rel < .65 || cross.rel > 1.05) continue;
      const byExit = [7, 8, 9, 10].some(k => polyMinDist(sp, ...poly[cross.j + k])[0] <= 2.3);
      if (!byExit) continue;
    } else {
      if (cross.rel < 1.12) continue;
      const a = poly[cross.j], b = poly[cross.j + 1], len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (poly.slice(cross.j - 11, cross.j + 12).some(([x, z]) =>
        Math.abs((x - a[0]) * (b[1] - a[1]) - (z - a[1]) * (b[0] - a[0])) > .44 * len)) continue;
    }
    const fenBank = fen ? findFenBank(road, sp, cross) : null;
    if (fen && !fenBank) continue;
    for (let i = 0; i < sp.length && !bad; i++) {
      const [x, z] = sp[i];
      if (Math.hypot(x - cross.x, z - cross.z) > (ravine ? 5.4 : 3.4) && polyMinDist(poly, x, z)[0] < 3.3) bad = true;
      if (Math.abs(x - kx) < 6.2 && z < GATE_Z + 2.4) bad = true;
      if (x < CAVE_X + 1.8) bad = true;
    }
    if (bad) continue;
    return { pts: sp, cross, src: [sx, sz], front, fenBank };
  }
  return null;
}

function choosePads(road, stream) {
  const { poly, L, kx } = road, cand = [];
  const off = ROAD_HALF + 2.0;
  for (let s = 7.5; s < L - 3.5; s += 0.9) {
    const i = Math.round(s / PATH_STEP), a = poly[Math.max(0, i - 2)], b = poly[Math.min(poly.length - 1, i + 2)];
    const tx = b[0] - a[0], tz = b[1] - a[1], tl = Math.hypot(tx, tz) || 1, nx = -tz / tl, nz = tx / tl;
    for (const side of [-1, 1]) {
      const x = poly[i][0] + nx * off * side, z = poly[i][1] + nz * off * side;
      if (Math.abs(x) > BH - 2.4 || Math.abs(z) > BH - 2.4 || x < CAVE_X + 3.4) continue;
      if (Math.abs(x - kx) < 6.4 && z < GATE_Z + 1.8) continue;
      if (z < GATE_Z - 1.2 || x + z < -32) continue;
      if (polyMinDist(poly, x, z)[0] < off - 0.25) continue;
      if (stream && polyMinDist(stream.pts, x, z)[0] < 2.9) continue;
      let cov = 0; for (let j = 0; j < poly.length; j++) if (dist2(x, z, poly[j][0], poly[j][1]) < 36) cov += PATH_STEP;
      cand.push({ x, z, s, side, cov });
    }
  }
  if (cand.length < 8) return null;
  cand.sort((p, q) => q.cov - p.cov);
  const pads = [], thirds = [0, 0, 0];
  const far = (c, dmin) => pads.every(p => dist2(p.x, p.z, c.x, c.z) > dmin * dmin);
  for (let pass = 0; pass < 2; pass++) for (let third = 0; third < 3; third++) {
    const c = cand.find(c => Math.min(2, Math.floor(c.s / L * 3)) === third && far(c, 4.6));
    if (c) { pads.push(c); thirds[third]++; }
  }
  for (const c of cand) { if (pads.length >= PAD_COUNT) break; if (far(c, 4.6)) pads.push(c); }
  if (pads.length !== PAD_COUNT || thirds.some(n => n < 2)) return null;
  // Test basic ranged coverage over the playable road, not the entrance and gate interiors.
  const covered = [0, 0, 0], total = [0, 0, 0];
  let gap = 0;
  for (let i = 0; i < poly.length; i++) {
    const s = i * PATH_STEP;
    if (s < 7.5 || s > L - 3.5) continue;
    const third = Math.min(2, Math.floor(s * 3 / L)), [x, z] = poly[i];
    total[third]++;
    if (pads.some(p => dist2(x, z, p.x, p.z) <= 6.2 ** 2)) { covered[third]++; gap = 0; }
    else if (++gap * PATH_STEP > 8) return null;
  }
  if (covered.some((n, i) => n / total[i] < .72)) return null;
  pads.sort((p, q) => p.s - q.s);
  return pads;
}

function chooseBranch(road, stream, pads) {
  const limit = Math.min(23, (stream?.cross.s ?? 40) - 8);
  for (let merge = Math.floor(limit / PATH_STEP); merge >= 17; merge -= 3) {
    const end = road.poly[merge], before = road.poly[merge - 1];
    const angle = Math.atan2(end[1] - before[1], end[0] - before[0]);
    const reach = Math.min(5, Math.max(1.6, (end[0] + BH) * .32));
    const approach = [end[0] - Math.cos(angle) * reach, end[1] - Math.sin(angle) * reach];
    for (const offset of [7, -7, 10, -10, 5.2, -5.2]) {
      const z = road.zc + offset;
      if (Math.abs(z) > BH - 3) continue;
      const start = [-BH + .55, z], lead = [start[0] + reach, z];
      const curve = [];
      for (let i = 0; i <= 60; i++) {
        const t = i / 60, u = 1 - t;
        curve.push(start.map((v, axis) => v * u ** 3 + 3 * lead[axis] * u * u * t +
          3 * approach[axis] * u * t * t + end[axis] * t ** 3));
      }
      const pts = resample(curve, PATH_STEP);
      const last = pts[pts.length - 1];
      if (dist2(...last, ...end) > .03 ** 2) pts.push(end.slice());
      else pts[pts.length - 1] = end.slice();
      const clear = pts.every(([x, z], i) => {
        if (Math.abs(x) >= BH || Math.abs(z) >= BH - 1.5) return false;
        if (pads.some(p => dist2(x, z, p.x, p.z) < 2.55 ** 2)) return false;
        if (stream && polyMinDist(stream.pts, x, z)[0] < 3.2) return false;
        const remaining = (pts.length - 1 - i) * PATH_STEP;
        return remaining < 4 || polyMinDist(road.poly, x, z)[0] > Math.min(2.45, remaining * .38);
      });
      if (clear) return { pts, mergeS: merge * PATH_STEP };
    }
  }
  return null;
}

function bagongLayout(seed, half) {
  const rng = makeRng(seed * 7919 + 13), zc = 20 + rng.range(-1.2, 1.2), kx = 15 + rng.range(-1.2, 1.2);
  const cave = { x: -half + 3.4, z: zc }, gate = { x: kx, z: -half + 8 };
  const pts = catmull([[-half + .4, zc], [cave.x + 3, zc], [-21, 26], [-8, 29], [8, 27],
    [23, 21], [28, 12], [27, 3], [26, -5], [28, -12], [27, -20], [21, -23], [kx + 1, -24.4], [kx, gate.z]], PATH_STEP);
  const L = (pts.length - 1) * PATH_STEP;
  const stream = catmull([[-half - 1, 2.8], [-23, 1.6], [-10, -.7], [4, -1.9], [18, -.6], [28, 1.1], [half + 1, 1.5]], .5);
  const crossing = path => {
    for (let j = 0; j < path.length - 1; j++) for (let i = 0; i < stream.length - 1; i++) {
      const t = segInter(path[j], path[j + 1], stream[i], stream[i + 1]);
      if (t >= 0) return { i, j, s: (j + t) * PATH_STEP, x: lerp(path[j][0], path[j + 1][0], t), z: lerp(path[j][1], path[j + 1][1], t) };
    }
  };
  const cross = crossing(pts);
  const west = catmull([[-half + .55, 8.1], [-27, 9], [-19, 9], [-14, 5], [-14, -6], [-8, -10],
    [0, -15], [1, -21], [4, -26.6], [kx - 5.5, -26.9]], PATH_STEP);
  const branch = { pts: west, cross: crossing(west) };
  const pads = [];
  for (const [lane, path, other] of [[0, pts, west], [1, west, pts]]) for (let i = 28; i < path.length - 17; i += 12) {
    const [x, z] = path[i], [ax, az] = path[i - 1], [bx, bz] = path[i + 1], len = Math.hypot(bx - ax, bz - az);
    for (const side of (pads.length % 2 ? [1, -1] : [-1, 1])) {
      const gx = x - (bz - az) / len * 3.55 * side, gz = z + (bx - ax) / len * 3.55 * side;
      if (Math.max(Math.abs(gx), Math.abs(gz)) > half - 2.4 || polyMinDist(stream, gx, gz)[0] < 4.5 || polyMinDist(other, gx, gz)[0] < 3.1 || polyMinDist(path, gx, gz)[0] < 2.8) continue;
      if (pads.some(p => dist2(gx, gz, p.x, p.z) < 4.6 ** 2)) continue;
      const cov = path.filter(p => dist2(gx, gz, ...p) < 36).length * PATH_STEP;
      pads.push({ x: gx, z: gz, s: i * PATH_STEP, side, cov, lane });
      break;
    }
  }
  return { seed, pts, L, cave, gate, kx, stream, cross, branch, pads };
}

function genLayout(seed, profile) {
  const battlefieldSalt = profile === 'huolu' ? 16061 : 0;
  const rng = makeRng(seed * 7919 + 13 + battlefieldSalt);
  const dryBattle = profile === 'yaoshan' || profile === 'huolu';
  for (let attempt = 0; attempt < 2500; attempt++) {
    const road = tryRoad(rng); if (!road) continue;
    if (profile === 'yaoshan' && !road.poly.some(([x, z], i) => i * PATH_STEP > 12 && x < 1 && z > 5)) continue;
    if (profile === 'huolu' && !road.way.slice(1, -2).some(([x, z], i) => {
      const [nx, nz] = road.way[i + 2];
      return Math.min(z, nz) > 1 && Math.hypot(nx - x, nz - z) >= 9.8;
    })) continue;
    const stream = dryBattle ? null : tryStream(rng, road, profile);
    if (!dryBattle && !stream) continue;
    const pads = choosePads(road, stream); if (!pads) continue;
    const branch = chooseBranch(road, stream, pads); if (!branch) continue;
    return {
      branch, seed, pts: road.poly, L: road.L, cave: { x: CAVE_X, z: road.zc }, gate: { x: road.kx, z: GATE_Z }, kx: road.kx,
      stream: stream?.pts ?? [], cross: stream?.cross ?? null, streamFront: stream?.front, fenBank: stream?.fenBank, pads, mirrored: false,
    };
  }
  return null;
}


const MAT = {};
function initMaterials() {
  const tex = makeDetailTextures(); SH.uTexA.value = tex.albedo; SH.uTexH.value = tex.height;
  MAT.world = litMaterial('world');
  MAT.songSilk = litMaterial('songSilk');
  MAT.inst = litMaterial('inst');
  MAT.water = litMaterial('water', { color: new THREE.Color(0.012, 0.02, 0.03), roughness: 0.1 });
  MAT.dark = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.5, depthWrite: false });
  MAT.caster = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, depthTest: false });
  MAT.fall = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: { uTime: SH.uTime, uFP: { value: new THREE.Vector4(0, 1, 1, 0) }, uFA: { value: new THREE.Vector3(.022, .034, .054) }, uFB: { value: new THREE.Vector3(.2, .27, .38) } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `precision highp float; varying vec2 vUv; uniform float uTime; uniform vec4 uFP; uniform vec3 uFA; uniform vec3 uFB;
float h(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h(i), h(i + vec2(1.0, 0.0)), f.x), mix(h(i + vec2(0.0, 1.0)), h(i + vec2(1.0, 1.0)), f.x), f.y); }
void main(){
  float x = vUv.x, y = vUv.y, t = uTime * uFP.y;
  float edge = smoothstep(0.0, 0.14, x) * smoothstep(1.0, 0.86, x);
  if (uFP.x > 0.5 && uFP.x < 1.5) {
    float c1 = n(vec2(x * 7.0, 2.0)), c2 = n(vec2(x * 19.0 + 5.0, 7.0)), c3 = n(vec2(x * 4.0 + 1.0, y * 2.2));
    float len = 0.34 + 0.46 * c1 + 0.16 * c2, tip = smoothstep(len, len - 0.2, y);
    float rib = smoothstep(0.2, 0.8, c2 * 0.55 + n(vec2(x * 34.0, y * 1.3)) * 0.45);
    float ed = smoothstep(0.0, 0.07, x) * smoothstep(1.0, 0.93, x);
    gl_FragColor = vec4(mix(uFA, uFB, rib * (0.45 + 0.55 * c3)), ed * tip * uFP.z); return;
  }
  float s1 = n(vec2(x * 6.0, y * 5.0 - t * 2.4)), s2 = n(vec2(x * 13.0 + 3.1, y * 11.0 - t * 4.1)), s3 = n(vec2(x * 3.0 - 1.7, y * 2.2 - t * 1.3));
  float strand = smoothstep(0.34, 0.72, s1 * 0.6 + s2 * 0.4);
  float sheet = 1.0 - smoothstep(0.03, 0.3, y);
  float fade = 1.0 - smoothstep(0.4, 1.0, y);
  if (uFP.x > 1.5) {
    float body = mix(0.72 + 0.28 * s3, 1.0, sheet), crust = strand * smoothstep(0.05, 0.5, y);
    gl_FragColor = vec4(mix(uFA * (0.7 + 0.5 * s3), uFB, crust), clamp(edge * body * (1.0 - smoothstep(0.55, 1.0, y)) * uFP.z, 0.0, 1.0)); return;
  }
  float body = mix(strand * (0.55 + 0.45 * s3), 1.0, sheet);
  float foam = strand * smoothstep(0.02, 0.22, y);
  vec3 col = mix(uFA, uFB, foam * 0.85 + 0.06 * s3);
  gl_FragColor = vec4(col, clamp(edge * body * fade * (0.62 + 0.3 * foam) * uFP.z, 0.0, 1.0)); }`,
  });
}

function buildBoard(seed, index) {
  const bio = biomeFor(index), RL = bio.relief, plain = bio.plain, ashenFord = bio.key === 'ashen';
  const huai = bio.battlefield === 'bagong', deck = bio.standard || huai;
  const BH = bio.half ?? MAP_SCALE * 18, BZ = bio.halfZ ?? BH;
  const NCH = 2 * BH / CHUNK, NCHZ = 2 * BZ / CHUNK;
  const route = plain ? 'ravine' : bio.standard ? 'fen' : bio.battlefield;
  let lay = bio.duel ? duelLayout(seed, BZ) : huai ? bagongLayout(seed, BH) : null, ls = seed;
  while (!lay) { lay = genLayout(ls, route); ls += 101; }
  const CAVE_X = lay.cave.x, GATE_Z = lay.gate.z;
  applyBiomePalette(bio);
  const rng = makeRng(seed * 9176 + 11); soupRng = makeRng(seed * 131 + 5);
  const sd = (seed * 53) % 997;
  const P = lay.pts, n = P.length, L = lay.L, kx = lay.kx, zc = lay.cave.z;
  const px = new Float32Array(n), pz = new Float32Array(n), py = new Float32Array(n), tx = new Float32Array(n), tz = new Float32Array(n);
  for (let i = 0; i < n; i++) { px[i] = P[i][0]; pz[i] = P[i][1]; }
  for (let i = 0; i < n; i++) { const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1); const dx = px[b] - px[a], dz = pz[b] - pz[a], l = Math.hypot(dx, dz) || 1; tx[i] = dx / l; tz[i] = dz / l; }

  const yao = route === 'yaoshan', huolu = route === 'huolu';
  const hBase = (x, z) => {
    let h = (fbm(x * .055 + sd, z * .055 + 3.1, sd, 3) - .5) * RL[0] + (fbm(x * .17 + 3, z * .17 + 7, sd + 5, 2) - .5) * RL[1] + .9 * smooth(7, -13, z);
    if (RL[3]) { const w = x * .42 + z * .2 + (fbm(x * .09, z * .09, sd + 70, 2) - .5) * 5, r = 1 - Math.abs(Math.sin(w)); h += RL[3] * r * r * (.4 + .9 * fbm(x * .07 + 9, z * .07, sd + 71, 2)); }
    if (yao) {
      const ridgeZ = 4.8 + Math.sin(x * .15) * 2.4;
      h += (2.2 + 1.3 * fbm(x * .18, z * .19, sd + 21, 2)) * smooth(6.8, .8, Math.abs(z - ridgeZ));
      h += 1.25 * smooth(8, -8, z);
    }
    if (huolu) h += 1.15 * smooth(1.5, -8.5, z);
    if (huai) h += bagongRidge(x, z);
    return h;
  };

  { const raw = new Float32Array(n); for (let i = 0; i < n; i++) raw[i] = hBase(px[i], pz[i]) * (yao ? .81 : .6);
    let a = raw, b = new Float32Array(n);
    for (let pass = 0; pass < 2; pass++) { for (let i = 0; i < n; i++) { let s = 0, c = 0; for (let k = -16; k <= 16; k++) { const j = clamp(i + k, 0, n - 1); s += a[j]; c++; } b[i] = s / c; } const t = a; a = b; b = t; }
    py.set(a); }

  const SP = lay.stream, sn = SP.length, swl = new Float32Array(sn);
  const [sourceX, sourceZ] = SP[0] ?? [0, 0];
  if (!plain && sn) { const wlS = hBase(SP[0][0], SP[0][1]) - .5, wlE = Math.min(hBase(SP[sn - 1][0], SP[sn - 1][1]) - .5, wlS - .3);
    let k = 0; for (let u = 0; u < sn; u++) { swl[u] = lerp(wlS, wlE, u / (sn - 1)); k = Math.min(k, hBase(SP[u][0], SP[u][1]) - .38 - swl[u]); }
    for (let u = 0; u < sn; u++) swl[u] += k; }
  const ci0 = lay.cross?.j ?? -1, wlc = swl[lay.cross?.i] ?? 0;
  if (deck) { const need = Math.max(.4, wlc + 1.0 - py[ci0]); for (let i = 0; i < n; i++) py[i] += need * smooth(huai ? 6 : 3.6, huai ? 3.4 : .7, Math.abs(i - ci0) * PATH_STEP); }
  const bridgeLo = ci0 - (huai ? 17 : 13), bridgeHi = ci0 + (huai ? 18 : 14), deckLift = .035;
  const riverEdge = huai ? bio.riverHalf + .85 : 2.3;
  const bank = lay.fenBank;
  if (bank) for (let i = bank.lo - 8; i <= Math.min(n - 1, bank.hi + 8); i++) {
    const blend = smooth(bank.lo - 8, bank.lo + 3, i) * smooth(bank.hi + 8, bank.hi - 2, i);
    py[i] += .57 * blend;
  }
  const keepY = py[n - 1];

  const DS = .25, DN = Math.round(2 * BH / DS) + 1, DNZ = Math.round(2 * BZ / DS) + 1, dRoad = new Float32Array(DN * DNZ), iRoad = new Uint16Array(DN * DNZ), dStr = new Float32Array(DN * DNZ), iStr = new Uint16Array(DN * DNZ);
  for (let j = 0; j < DNZ; j++) for (let i = 0; i < DN; i++) {
    const x = -BH + i * DS, z = -BZ + j * DS; let b = 1e9, bi = 0;
    for (let k = 0; k < n; k++) { const dx = px[k] - x, dz = pz[k] - z, d = dx * dx + dz * dz; if (d < b) { b = d; bi = k; } }
    dRoad[j * DN + i] = Math.sqrt(b); iRoad[j * DN + i] = bi; b = 1e9; bi = 0;
    for (let k = 0; k < sn; k++) { const dx = SP[k][0] - x, dz = SP[k][1] - z, d = dx * dx + dz * dz; if (d < b) { b = d; bi = k; } }
    dStr[j * DN + i] = Math.sqrt(b); iStr[j * DN + i] = bi;
  }
  const dfAt = (arr, x, z) => {
    const fx = clamp((x + BH) / DS, 0, DN - 1.001), fz = clamp((z + BZ) / DS, 0, DNZ - 1.001), i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, o = j * DN + i;
    return (arr[o] * (1 - u) + arr[o + 1] * u) * (1 - v) + (arr[o + DN] * (1 - u) + arr[o + DN + 1] * u) * v;
  };
  const idxAt = (arr, x, z) => arr[clamp(Math.round((z + BZ) / DS), 0, DNZ - 1) * DN + clamp(Math.round((x + BH) / DS), 0, DN - 1)];

  const ford = ashenFord ? makeAshenFord({ px, py, pz, SP, swl, cross: lay.cross,
    dRoadAt: (x, z) => dfAt(dRoad, x, z), streamIndexAt: (x, z) => idxAt(iStr, x, z),
    dStrAt: (x, z) => dfAt(dStr, x, z) }) : null;
  const ravineGrade = (i) => {
    const offset = (i - ci0) * PATH_STEP;
    return smooth(-6.5, -1.6, offset) * smooth(8.4, 2.3, offset);
  };
  const padHeights = plain ? py.slice() : py;
  if (plain) for (let i = 0; i < n; i++) py[i] -= 1.8 * ravineGrade(i);

  const pads = lay.pads.map(p => ({ x: p.x, z: p.z, s: p.s, cov: p.cov, lane: p.lane, y: 0 }));
  for (const p of pads) {
    const spot = p.lane ? lay.branch.pts[Math.round(p.s / PATH_STEP)] : null;
    p.y0 = (spot ? hBase(...spot) : padHeights[clamp(Math.round(p.s / PATH_STEP), 0, n - 1)]) + .05;
  }
  // Keep the height field in generation space when finalizeBoard mirrors the gameplay pads.
  const groundPads = pads.map(({ x, z, y0 }) => ({ x, z, y0 }));

  const ponds = [];
  for (let t = 0; !plain && t < 700 && ponds.length < bio.ponds; t++) {
    const r = rng.range(1.2, 2.3), x = rng.range(-BH + 3.4 + r, BH - 3.4 - r), z = rng.range(-BZ + 3.4 + r, BZ - 3.4 - r);
    if (dfAt(dRoad, x, z) < ROAD_HALF + 2.6 + r || dfAt(dStr, x, z) < 3.9 + r) continue;
    if (x < CAVE_X + 2.6 + r || z < GATE_Z - .6 + r || (Math.abs(x - kx) < 6.5 + r && z < GATE_Z + 2.9 + r)) continue;
    if (polyMinDist(lay.branch.pts, x, z)[0] < ROAD_HALF + 2.4 + r) continue;
    if (pads.some(p => Math.hypot(x - p.x, z - p.z) < 3.1 + r) || ponds.some(q => Math.hypot(x - q.x, z - q.z) < r + q.r + 3.2)) continue;
    let y = 1e9; for (let k = 0; k < 24; k++) { const a = k / 12 * TAU, d = r + (k < 12 ? 1.3 : 2.1); y = Math.min(y, hBase(x + Math.cos(a) * d, z + Math.sin(a) * d)); }
    ponds.push({ x, z, r, y: Math.min(y, hBase(x, z)) - .22 });
  }
  const pondD = (q, x, z) => Math.hypot(x - q.x, z - q.z) * (.82 + .36 * vnoise(x * .55 + q.x, z * .55 + q.z, sd + 60));
  const ravineRim = (x, z) => 1.65 + .55 * fbm(x * .42, z * .42, sd + 64, 2);
  let _cl = 0;
  const hAt = (x, z) => {
    let h = hBase(x, z);
    const ds = dfAt(dStr, x, z);
    if (!plain && sn) {
      if (huai) {
        const wl = swl[idxAt(iStr, x, z)], w = bio.riverHalf;
        h = lerp(h, wl - .72, smooth(w + 1.25, w - .45, ds));
      } else {
        if (ds < 3.6) { const wl = swl[idxAt(iStr, x, z)]; h = Math.max(h, lerp(h, wl + .3, smooth(3.6, 2.3, ds) * smooth(.8, 1.5, ds))); }
        if (ds < 2.3) h = lerp(h, swl[idxAt(iStr, x, z)] - .34, smooth(2.2, .6, ds));
      }
      const dsrc = Math.hypot(x - sourceX, z - sourceZ); if (dsrc < 2.7) h = lerp(h, swl[0] - .34, smooth(2.7, 1.2, dsrc));
    }
    const dr = dfAt(dRoad, x, z);
    if (dr < ROAD_HALF + 3.2) {
      const w = plain ? smooth(ROAD_HALF + 2.7, 1.52, dr) : smooth(ROAD_HALF + 3.2, ROAD_HALF + .4, dr) * smooth(.9, riverEdge, ds);
      h = lerp(h, py[idxAt(iRoad, x, z)] - (plain ? .08 : 0), w); if (!plain && dr < ROAD_HALF - .15 && ds > 2.3) h -= .07;
    }
    for (const p of groundPads) { const d = Math.hypot(x - p.x, z - p.z); if (d < 2.7) h = lerp(h, p.y0, smooth(2.7, 1.5, d)); }
    for (const q of ponds) { const d = pondD(q, x, z); if (d < q.r + 1.5) h = lerp(h, q.y - .45, smooth(q.r + 1.5, q.r * .4, d)); }
    const dkx = Math.max(0, Math.abs(x - kx) - 5.2), dkz = Math.max(0, z - GATE_Z + .3), dk = Math.hypot(dkx, dkz);
    if (dk < 1.8) h = lerp(h, keepY, smooth(1.8, .2, dk));
    if (plain && ds < 2.20) {
      const head = Math.hypot(x - sourceX, z - sourceZ);
      const depth = (1.8 + .65 * fbm(x * .22, z * .22, sd + 65, 2)) * lerp(.23, 1, smooth(.2, 4, head));
      h -= depth * smooth(ravineRim(x, z), .65, ds) * smooth(1.35, 2.7, dr);
    }
    const dcl = x + BH + (fbm(z * .23 + 1.7, x * .11, sd + 9, 2) - .5) * 2.6;
    let c = smooth(5.0, 1.3, dcl) * (3.4 + 2.6 * fbm(x * .21, z * .21, sd + 11, 2) + 1.4 * smooth(4, -15, z)) * RL[2];
    const dbr = z + BZ + (fbm(x * .23 + 5.1, z * .11, sd + 13, 2) - .5) * 2.4;
    const c2 = smooth(4.4, 1.0, dbr) * (1.8 + 2.2 * fbm(x * .2 + 9, z * .2, sd + 15, 2)) * smooth(5.4, 7.6, Math.abs(x - kx)) * RL[2];
    c = Math.max(c, c2) + 1.5 * smooth(11, 1, Math.hypot(x + BH, z + BZ)) * smooth(7, 2.5, Math.min(x + BH, z + BZ));
    if (c > .02) { const v = c / 1.2, f = Math.floor(v); c = (f + smooth(.45, .9, v - f)) * 1.2; }
    if (x < CAVE_X + 2.4) c *= 1 - smooth(2.6, 1.6, Math.abs(z - zc)) * smooth(CAVE_X + 2.4, CAVE_X + 1.4, x);
    _cl = c; return ford ? ford.floor(h + c, x, z) : h + c;
  };

  const chunks = [];
  for (let j = 0; j < NCHZ; j++) for (let i = 0; i < NCH; i++) chunks.push({ i, j, soup: new Soup(), water: new Soup(), cx: -BH + (i + .5) * CHUNK, cz: -BZ + (j + .5) * CHUNK, extras: [], kind: 'chunk' });
  const chunkAt = (x, z) => chunks[clamp(Math.floor((z + BZ) / CHUNK), 0, NCHZ - 1) * NCH + clamp(Math.floor((x + BH) / CHUNK), 0, NCH - 1)];
  const structs = [];
  const fires = [], glows = [];

  const NV = Math.round(2 * BH / CELL) + 1, NVZ = Math.round(2 * BZ / CELL) + 1, CPC = Math.round(CHUNK / CELL);
  const VX = new Float32Array(NV * NVZ), VZ = new Float32Array(NV * NVZ), VY = new Float32Array(NV * NVZ), VC = new Float32Array(NV * NVZ), HG = new Float32Array(NV * NVZ);
  for (let j = 0; j < NVZ; j++) for (let i = 0; i < NV; i++) {
    let x = -BH + i * CELL, z = -BZ + j * CELL; const o = j * NV + i;
    HG[o] = hAt(x, z);
    if (i % CPC !== 0) x += (h2(i, j, sd) - .5) * .26; if (j % CPC !== 0) z += (h2(i, j, sd + 1) - .5) * .26;
    VX[o] = x; VZ[o] = z; VY[o] = hAt(x, z); VC[o] = _cl;
  }
  const heightAt = (x, z) => {
    const fx = clamp((x + BH) / CELL, 0, NV - 1.001), fz = clamp((z + BZ) / CELL, 0, NVZ - 1.001), i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, o = j * NV + i;
    return (HG[o] * (1 - u) + HG[o + 1] * u) * (1 - v) + (HG[o + NV] * (1 - u) + HG[o + NV + 1] * u) * v;
  };
  const tcol = (x, z, ny, cl) => {
    const n1 = fbm(x * .3 + sd, z * .3, 3, 2), n2 = h2(Math.floor(x * 2 + 99), Math.floor(z * 2 + 99), sd + 2);
    if (plain && cl < .5) {
      const ds = dfAt(dStr, x, z), rim = ravineRim(x, z), dr = dfAt(dRoad, x, z);
      const field = fbm(x * .145 + 25, z * .15 + 7, sd + 66, 3);
      const grass = mixC(COL.grassD, COL.grass, smooth(.29, .74, n1));
      const meadow = mixC(COL.earth, grass, smooth(.31, .64, field) * .84 + .16);
      if (ds < rim + .18) {
        const bed = ds < .88;
        const bank = bed ? mixC(COL.earthD, COL.stoneL, n1 * .6)
          : mixC(COL.earthD, COL.stone, smooth(.1, .86, 1 - ny) * (.7 + .3 * n1));
        return [mulC(mixC(bank, meadow, smooth(rim - .35, rim + .18, ds)), .87 + .28 * n2), bed ? L_DIRT : L_ROCK, .97];
      }
      return [mulC(mixC(meadow, COL.earth, smooth(3.25, ROAD_HALF + .26, dr) * .72), .88 + .25 * n2), L_DIRT, .96];
    }
    if (cl > .5 || ny < .8) {
      let c = mixC(COL.stoneD, COL.stone, n1 * .9 + .1); if (ny > .93 && n1 > .5) c = mixC(c, COL.grassD, .4);
      return [mulC(c, .82 + .32 * n2), L_ROCK, .96];
    }
    let ds = dfAt(dStr, x, z); for (const q of ponds) ds = Math.min(ds, Math.max(0, pondD(q, x, z) - q.r) + .55);
    const glow = bio.bankGlow ? smooth(3.0, 1.1, ds) : 0;
    if (ds < 1.25) return [mixC(mulC(mixC(COL.mud, COL.earthD, n1), .6 + .25 * n2), [.42, .09, .02], glow * .16), L_DIRT, glow ? .9 : .5, glow * .012];
    let c = mixC(COL.earth, COL.grass, smooth(.4, .62, n1));
    c = mixC(c, COL.earthD, smooth(2.4, .5, dfAt(dRoad, x, z) - ROAD_HALF) * .55);
    return [mixC(mulC(c, .84 + .3 * n2), [.42, .09, .02], glow * .1), L_DIRT, .97, glow * .007];
  };
  const vtx = o => [VX[o], VY[o], VZ[o]];
  for (let j = 0; j < NVZ - 1; j++) for (let i = 0; i < NV - 1; i++) {
    const S = chunks[Math.floor(j / CPC) * NCH + Math.floor(i / CPC)].soup;
    const oa = j * NV + i, a = vtx(oa), b = vtx(oa + 1), c = vtx(oa + NV + 1), d = vtx(oa + NV);
    const cl = Math.max(VC[oa], VC[oa + 1], VC[oa + NV], VC[oa + NV + 1]);
    const tris = ((i + j) & 1) ? [[a, d, c], [a, c, b]] : [[a, d, b], [b, d, c]];
    for (const t of tris) {
      _sa.set(t[1][0] - t[0][0], t[1][1] - t[0][1], t[1][2] - t[0][2]); _sb.set(t[2][0] - t[0][0], t[2][1] - t[0][1], t[2][2] - t[0][2]); _sn.crossVectors(_sa, _sb).normalize();
      const m = tcol((t[0][0] + t[1][0] + t[2][0]) / 3, (t[0][2] + t[1][2] + t[2][2]) / 3, _sn.y, cl);
      S.tri(t[0], t[1], t[2], m[0], m[1], m[2], m[3] ? { emis: m[3] } : undefined);
    }
  }
  const facing = (S, a, b, c, d, ox, oz, col, layer, rough, o) => {
    _sa.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); _sb.set(c[0] - a[0], c[1] - a[1], c[2] - a[2]); _sn.crossVectors(_sa, _sb);
    if (_sn.x * ox + _sn.z * oz + _sn.y * 1e-3 >= 0) S.quad(a, b, c, d, col, layer, rough, o); else S.quad(a, d, c, b, col, layer, rough, o);
  };
  const SC = bio.strata.map(h => C(h));
  const strataCol = k => k === 0 ? mulC(COL.earthD, 1.1) : mulC(SC[(k * 3 + Math.floor(h2(k, 7, sd + 40) * 3)) % SC.length], .8 + .35 * h2(k, 3, sd + 41));
  const LV = []; { let y = 13, i = 0; while (y > -11) { LV.push(y); y -= .5 + .95 * h2(i++, 9, sd + 47); } LV.push(-99); }
  const insetBase = (y, k) => y > -.5 ? -(k & 1) * .1 : -(Math.min(1.0, (-.5 - y) * .2) + (k & 1) * .16) + (y < -4.0 ? (-4.0 - y) * .6 : 0);
  const inset = (y, k, t) => insetBase(y, k) + (vnoise(t * .8, k * 3.1, sd + 45) - .5) * .14;
  const wallReach = (top, y) => { const l0 = top - .32; if (y >= l0) return 0; let j = 0; while (LV[j] > l0 - .3) j++; while (LV[j] >= y) j++; return .07 - insetBase(LV[j] + .4, j + 1); };
  const wallColumn = (S, ax, az, ay, bx, bz, by, ox, oz, outer, t0, t1) => {
    if (!outer) { facing(S, [ax, ay, az], [ax, -4.6, az], [bx, -4.6, bz], [bx, by, bz], ox, oz, mulC(COL.stoneD, .7), L_ROCK, 1); return; }
    const bot = t => -5.0 - 2.2 * fbm(t * .45, 1.7, sd + 43, 2) - (h2(Math.floor(t * 2), 5, sd + 44) > .8 ? 1.3 : 0);
    const botA = bot(t0), botB = bot(t1);
    let yA = ay, yB = by, inA = 0, inB = 0, lvl = Math.min(ay, by) - .32, j = 0; while (LV[j] > lvl - .3) j++;
    for (let step = 0; step < 34; step++) {
      const wob = step ? .2 : 0;
      const loA = Math.max(lvl + wob * (vnoise(t0 * 1.3, j, sd + 46) - .5), botA), loB = Math.max(lvl + wob * (vnoise(t1 * 1.3, j, sd + 46) - .5), botB);
      const vk = bio.vein && step > 0 && (j % 6) === 2 ? smooth(.5, .68, vnoise(t0 * .35, j * 1.7, sd + 48)) : 0, vein = vk > .01;
      const col = vein ? mixC(strataCol(j + 3), [.5, .11, .02], vk) : strataCol(step === 0 ? 0 : j + 3);
      const a1 = [ax - ox * inA, yA, az - oz * inA], a2 = [ax - ox * inA, loA, az - oz * inA], b2 = [bx - ox * inB, loB, bz - oz * inB], b1 = [bx - ox * inB, yB, bz - oz * inB];
      const glow = { emis: vein ? .008 + .075 * vk : .03 * smooth(-7.5, -1, (loA + yA) * .5) + .008 };
      if (yA - loA > .01 || yB - loB > .01) facing(S, a1, a2, b2, b1, ox, oz, col, step === 0 ? L_DIRT : L_ROCK, .97, glow);
      if (lvl <= botA && lvl <= botB) break;
      const nl = LV[j++], nA = inset(nl + .4, j, t0), nB = inset(nl + .4, j, t1);
      const l1 = [ax - ox * nA, loA, az - oz * nA], l2 = [bx - ox * nB, loB, bz - oz * nB];
      S.quad(a2, l1, l2, b2, mulC(col, 1.3), L_ROCK, .97, glow); S.quad(a2, b2, l2, l1, mulC(col, .45), L_ROCK, .97);
      yA = loA; yB = loB; inA = nA; inB = nB; lvl = nl;
    }
  };
  for (const ch of chunks) {
    const S = ch.soup, i0 = ch.i * CPC, j0 = ch.j * CPC;
    for (let k = 0; k < CPC; k++) {
      let o1 = j0 * NV + i0 + k, o2 = o1 + 1;
      wallColumn(S, VX[o1], VZ[o1], VY[o1], VX[o2], VZ[o2], VY[o2], 0, -1, ch.j === 0, VX[o1], VX[o2]);
      o1 = (j0 + CPC) * NV + i0 + k; o2 = o1 + 1;
      wallColumn(S, VX[o1], VZ[o1], VY[o1], VX[o2], VZ[o2], VY[o2], 0, 1, ch.j === NCHZ - 1, VX[o1] + 50, VX[o2] + 50);
      o1 = (j0 + k) * NV + i0; o2 = o1 + NV;
      wallColumn(S, VX[o1], VZ[o1], VY[o1], VX[o2], VZ[o2], VY[o2], -1, 0, ch.i === 0, VZ[o1] + 100, VZ[o2] + 100);
      o1 = (j0 + k) * NV + i0 + CPC; o2 = o1 + NV;
      wallColumn(S, VX[o1], VZ[o1], VY[o1], VX[o2], VZ[o2], VY[o2], 1, 0, ch.i === NCH - 1, VZ[o1] + 150, VZ[o2] + 150);
    }
    const inx = (ch.i === 0 ? 2.1 : 0) - (ch.i === NCH - 1 ? 2.1 : 0), inz = (ch.j === 0 ? 2.1 : 0) - (ch.j === NCHZ - 1 ? 2.1 : 0), edge = inx || inz;
    S.rock(edge ? 2.3 : 3.3, ch.cx + inx, edge ? -6.4 : -4.8, ch.cz + inz, mulC(COL.stoneD, .7), { sq: edge ? .9 : .62, d: 1, jit: .1 });
  }

  const OFF = [-1.62, -1.25, -.85, -.45, 0, .45, .85, 1.25, 1.62];
  const roadVert = (i, k, ext) => {
    const off = OFF[k], s = i * PATH_STEP, wj = Math.abs(off) > 1.3 ? 1 + (fbm(s * .5, k, sd + 20, 2) - .5) * .28 : 1;
    const ii = clamp(i, 0, n - 1), x = px[ii] + tx[ii] * ext - tz[ii] * off * wj, z = pz[ii] + tz[ii] * ext + tx[ii] * off * wj;
    if (plain || deck) {
      const onDeck = deck && i >= bridgeLo && i <= bridgeHi, shoulder = Math.abs(off) > 1.3;
      const nz = fbm(x * .43, z * .43, sd + 21, 2), rut = Math.abs(Math.abs(off) - .62) < .3 ? smooth(.37, .67, nz) : 0;
      const c = mixC(mulC(COL.road, .8 + .44 * nz), shoulder ? COL.earth : COL.roadD, shoulder ? .74 : rut * .52);
      return [x, shoulder && !onDeck ? heightAt(x, z) + .015 : py[ii] + deckLift, z, c, .91];
    }
    const onBridge = Math.abs(i - ci0) * PATH_STEP < 3.0;
    let y = py[ii] + .035 * (1 - (off / 1.25) * (off / 1.25));
    const nz = fbm(x * .45, z * .45, sd + 21, 2);
    let c = mulC(COL.road, .78 + .42 * nz), rough = .6;
    const rut = Math.abs(Math.abs(off) - .62) < .3 ? smooth(.38, .62, fbm(s * .22, off > 0 ? 3 : 9, sd + 23, 2)) : 0;
    c = mixC(c, COL.roadD, rut * .75); y -= rut * .025;
    const mud = onBridge ? 0 : smooth(.57, .7, fbm(x * .3 + 7, z * .3, sd + 25, 2));
    c = mixC(c, COL.mud, mud * .85); rough = lerp(rough, .3, mud) - rut * .12;
    if (Math.abs(off) > 1.3) { c = mixC(c, COL.earth, .8); rough = .95; y = onBridge ? py[ii] - .04 : heightAt(x, z) + .012; }
    if (ford) y = ford.roadY(y, x, z, hAt);
    return [x, y, z, c, rough];
  };
  const rows = []; for (let i = 0; i < n; i++) if (i % 2 === 0 || (deck && i >= bridgeLo && i <= bridgeHi)) rows.push(i);
  if (rows[rows.length - 1] !== n - 1) rows.push(n - 1);
  const rv = rows.map(i => OFF.map((_, k) => roadVert(i, k, 0)));
  rv.push(OFF.map((_, k) => roadVert(n - 1, k, 1.3)));
  for (let r = 0; r < rv.length - 1; r++) for (let k = 0; k < OFF.length - 1; k++) {
    const a = rv[r][k], b = rv[r][k + 1], c = rv[r + 1][k + 1], d = rv[r + 1][k];
    const S = chunkAt((a[0] + c[0]) / 2, (a[2] + c[2]) / 2).soup;
    if (deck && rows[r] >= bridgeLo && rows[r] < bridgeHi) continue;
    const edge = k === 0 || k === OFF.length - 2;
    const coverMask = bio.season ? (edge ? -.25 : -.83) : 0;
    for (const v of [a, b, c, a, c, d]) S.v(v[0], v[1], v[2], 0, 1, 0, v[3][0], v[3][1], v[3][2], v[0] * .25, v[2] * .25, (plain || bio.song) ? L_DIRT : L_COBBLE, v[4], coverMask);
  }
  for (let q = 0; !plain && q < 16; q++) {
    const i = rng.int(20, n - 20); if (Math.abs(i - ci0) * PATH_STEP < 4) continue;
    let x = px[i] - tz[i] * rng.range(-.9, .9), z = pz[i] + tx[i] * rng.range(-.9, .9), a = rng.range(0, TAU); const y = py[i] + .045, S = chunkAt(x, z).soup;
    for (let sgm = 0; sgm < rng.int(3, 6); sgm++) {
      a += rng.range(-.9, .9); const l = rng.range(.18, .4), x2 = x + Math.cos(a) * l, z2 = z + Math.sin(a) * l, wx = -Math.sin(a) * .028, wz = Math.cos(a) * .028;
      const col = mulC(COL.black, 2.2);
      S.quad([x - wx, y, z - wz], [x + wx, y, z + wz], [x2 + wx, y, z2 + wz], [x2 - wx, y, z2 - wz], col, L_PLAIN, 1);
      S.quad([x - wx, y, z - wz], [x2 - wx, y, z2 - wz], [x2 + wx, y, z2 + wz], [x + wx, y, z + wz], col, L_PLAIN, 1);
      x = x2; z = z2;
    }
  }
  const waterV = (S, x, y, z, u, w, flow, rough) => S.v(x, y, z, 0, 1, 0, 1, 1, 1, u, w, 0, rough, flow, 0);
  for (let q = 0, made = 0; !plain && q < 60 && made < bio.puddles; q++) {
    const i = rng.int(18, n - 14); if (Math.abs(i - ci0) * PATH_STEP < 4.5) continue;
    const off = rng.sign() * rng.range(.25, .78), cx = px[i] - tz[i] * off, cz = pz[i] + tx[i] * off, r = rng.range(.36, .78), y = py[i] + .042, ph = rng() * 9, el = rng.range(.6, 1), ang = Math.atan2(tz[i], tx[i]);
    const ring = []; for (let k = 0; k < 11; k++) { const a = k / 11 * TAU, rr2 = r * (.72 + .5 * vnoise(Math.cos(a) * 1.4 + ph, Math.sin(a) * 1.4, sd)); const lx = Math.cos(a) * rr2, lz = Math.sin(a) * rr2 * el; ring.push([cx + lx * Math.cos(ang) - lz * Math.sin(ang), cz + lx * Math.sin(ang) + lz * Math.cos(ang)]); }
    const ch = chunkAt(cx, cz), mudc = mulC(COL.mud, .55);
    for (let k = 0; k < 11; k++) {
      const p = ring[k], q2 = ring[(k + 1) % 11];
      waterV(ch.water, cx, y, cz, cx, cz, 0, .16); waterV(ch.water, q2[0], y, q2[1], q2[0], q2[1], 0, .16); waterV(ch.water, p[0], y, p[1], p[0], p[1], 0, .16);
      const e = 1.28, m1 = [cx + (p[0] - cx) * e, y - .006, cz + (p[1] - cz) * e], m2 = [cx + (q2[0] - cx) * e, y - .006, cz + (q2[1] - cz) * e];
      for (const v of [[cx, y - .006, cz], m2, m1]) ch.soup.v(v[0], v[1], v[2], 0, 1, 0, mudc[0], mudc[1], mudc[2], v[0] * .25, v[2] * .25, L_COBBLE, .28);
    }
    made++;
  }
  for (const q of ponds) {
    const R2 = q.r + .5, x0 = Math.floor(q.x - R2), x1 = Math.ceil(q.x + R2), z0 = Math.floor(q.z - R2), z1 = Math.ceil(q.z + R2);
    for (let z = z0; z < z1; z++) for (let x = x0; x < x1; x++) {
      if (Math.hypot(x + .5 - q.x, z + .5 - q.z) > R2 + .8) continue;
      const S = chunkAt(x + .5, z + .5).water;
      for (const [dx, dz] of [[0, 0], [0, 1], [1, 1], [0, 0], [1, 1], [1, 0]]) waterV(S, x + dx, q.y, z + dz, (x + dx) * .8, (z + dz) * .8, .02, .14);
    }
  }
  if (bio.vein) {
    for (let q = 0; q < 46; q++) {
      let x = rng.range(-BH + 1.5, BH - 1.5), z = rng.range(-BZ + 1.5, BZ - 1.5), a = rng.range(0, TAU);
      if (dfAt(dRoad, x, z) < ROAD_HALF + .6 || dfAt(dStr, x, z) < 1.4 || dfAt(dStr, x, z) > 9 || Math.abs(hAt(x + .6, z) - hAt(x - .6, z)) > .3) continue;
      for (let sgm = 0, m = rng.int(4, 8); sgm < m; sgm++) {
        a += rng.range(-.8, .8); const l = rng.range(.25, .6), x2 = x + Math.cos(a) * l, z2 = z + Math.sin(a) * l, wd = rng.range(.02, .05), wx = -Math.sin(a) * wd, wz = Math.cos(a) * wd;
        if (Math.abs(x2) > BH - .6 || Math.abs(z2) > BZ - .6) break;
        const y1 = heightAt(x, z) + .03, y2 = heightAt(x2, z2) + .03, S = chunkAt(x, z).soup, o = { emis: rng.range(.12, .3) }, col = [.75, .2, .03];
        S.quad([x - wx, y1, z - wz], [x + wx, y1, z + wz], [x2 + wx, y2, z2 + wz], [x2 - wx, y2, z2 - wz], col, L_PLAIN, 1, o);
        S.quad([x - wx, y1, z - wz], [x2 - wx, y2, z2 - wz], [x2 + wx, y2, z2 + wz], [x + wx, y1, z + wz], col, L_PLAIN, 1, o);
        x = x2; z = z2;
      }
    }
  }
  let fallAt = null;
  if (!plain && sn) { let last = sn - 1; for (let u = 1; u < sn; u++) if (Math.abs(SP[u][0]) > BH || Math.abs(SP[u][1]) > BZ) { last = u; break; }
    const sv = [];
    for (let u = 0; u <= last; u++) {
      let x = SP[u][0], z = SP[u][1];
      if (u === last) { const a = SP[u - 1], t = Math.abs(x) > BH ? (BH - Math.abs(a[0])) / (Math.abs(x) - Math.abs(a[0])) : (BZ - Math.abs(a[1])) / (Math.abs(z) - Math.abs(a[1])); x = a[0] + (x - a[0]) * t; z = a[1] + (z - a[1]) * t; }
      const a = SP[Math.max(0, u - 1)], b = SP[Math.min(sn - 1, u + 1)], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1;
      const baseWidth = .72 + .12 * Math.sin(u * .7) + .9 * smooth(3, 0, u * .5);
      const w = huai ? bio.riverHalf + .16 * Math.sin(u * .13) : ford ? ford.width(u, baseWidth) : baseWidth;
      sv.push([x, swl[u], z, -dz / l * w, dx / l * w, u * .5, w]);
    }
    for (let u = 0; u < sv.length - 1; u++) {
      const a = sv[u], b = sv[u + 1], S = chunkAt((a[0] + b[0]) / 2, (a[2] + b[2]) / 2).water;
      const q = [[a[0] - a[3], a[1], a[2] - a[4], -a[6], a[5]], [a[0] + a[3], a[1], a[2] + a[4], a[6], a[5]], [b[0] + b[3], b[1], b[2] + b[4], b[6], b[5]], [b[0] - b[3], b[1], b[2] - b[4], -b[6], b[5]]];
      for (const k of [0, 1, 2, 0, 2, 3]) waterV(S, q[k][0], q[k][1], q[k][2], q[k][3], q[k][4], 1.25, .24);
    }
    const e = sv[sv.length - 1], ox = Math.abs(e[0]) > BH - .01 ? Math.sign(e[0]) : 0, oz = ox ? 0 : Math.sign(e[2]);
    const bed = e[1] - .3, top = bed + .5, ax = Math.abs(oz), az = Math.abs(ox), w = e[6];
    let ext = .4; for (let d = 0; d <= 1.0; d += .1) ext = Math.max(ext, wallReach(top, bed - d) + .22);
    ext = Math.min(ext, .95);
    let v0 = 1.45; for (let r = 1; r <= 28; r++) { const tau = 1.6 * r / 28; v0 = Math.max(v0, (wallReach(top, e[1] - 4.5 * tau * tau) + .38 - ext) / tau); }
    v0 = Math.min(v0, 3.2);
    const S = chunkAt(e[0] - ox * .5, e[2] - oz * .5), rc = () => mulC(mixC(COL.stoneD, COL.stone, rng()), .9);
    const at = (o, a, y) => [e[0] + ox * o + ax * a, y, e[2] + oz * o + az * a];
    { const c = at((ext - .5) / 2, 0, bed - .26); S.soup.box(ox ? ext + .5 : w * 2 + 1.1, .5, ox ? w * 2 + 1.1 : ext + .5, c[0], c[1], c[2], rc(), { l: L_ROCK, jit: .04 }); }
    { const c = at(ext * .15, 0, bed - .6); S.soup.rock(w * .6 + .15, c[0], c[1], c[2], rc(), { sq: .55 }); }
    for (const sd2 of [-1, 1]) for (const [o, r, dy] of [[ext * .1, .44, .1], [ext * .62, .32, .02]]) { const c = at(o, sd2 * (w + .34), e[1] + dy); S.soup.rock(r, c[0], c[1], c[2], rc(), { sq: .72 }); }
    { const a0 = [e[0] - e[3], e[1], e[2] - e[4]], a1 = [e[0] + e[3], e[1], e[2] + e[4]], sg = (e[3] * ax + e[4] * az) >= 0 ? 1 : -1, b0 = at(ext + .06, -sg * w, e[1]), b1 = at(ext + .06, sg * w, e[1]), u1 = e[5] + (ext + .06);
      const q = [[a0, -w, e[5]], [a1, w, e[5]], [b1, w, u1], [b0, -w, u1]];
      for (const k of [0, 1, 2, 0, 2, 3]) waterV(S.water, q[k][0][0], q[k][0][1], q[k][0][2], q[k][1], q[k][2], 1.25, .24); }
    fallAt = { x: e[0], y: e[1], z: e[2], ox, oz, w, ext, v0 };
  }

  const B = {
    seed, index, half: BH, halfZ: BZ, lay, L, n, px, pz, py, tx, tz, pads, kx, zc, keepY, heightAt, hAt, chunks, structs, fires, glows, chunkAt, rng, sd, bio, ponds, env: [],
    dRoadAt: (x, z) => dfAt(dRoad, x, z), dStrAt: (x, z) => dfAt(dStr, x, z), cross: lay.cross, ci0, wlc, swl, SP, fallAt, mirrored: !bio.duel && (index % 2) === 1,
    put(T, x, z, o = {}) { const y = o.y === undefined ? heightAt(x, z) + (o.dy || 0) : o.y; chunkAt(x, z).soup.merge(T, { p: [x, y, z], ry: o.ry || 0, r: o.r, s: o.s, tint: o.tint, ao: o.ao === undefined ? [0, .55, .6] : o.ao }); },
  };
  if (bio.duel) {
    dressDuelBoard(B);
    finalizeBoard(B);
    return B;
  }
  if (deck) {
    const deckRows = rv.slice(rows.indexOf(bridgeLo), rows.indexOf(bridgeHi) + 1);
    buildPlainBridge(B, deckRows);
    B.bridge = { x: B.cross.x, y: B.py[B.ci0], z: B.cross.z };
    B.heightAt = (x, z) => {
      const ground = heightAt(x, z), i = idxAt(iRoad, x, z);
      if (i < bridgeLo - 1 || i > bridgeHi + 1 || dfAt(dRoad, x, z) > 1.9) return ground;
      return Math.max(ground, plainDeckHeight(deckRows, i - bridgeLo, x, z));
    };
  } else if (ford) dressAshenFord(B, ford);
  else if (plain) B.ravine = { x: B.cross.x, y: B.py[B.ci0], z: B.cross.z };
  buildPads(B);
  if (bank) buildFenBank(B);
  if (bio.standard) buildSongStandard(B);
  else if (plain) buildSongPlainCamp(B);
  else if (yao) buildYaoPass(B);
  else if (huolu) buildHuoluCamp(B);
  else buildSongCityGate(B);
  buildReinforcementRoute(B);
  if (huai) { dressBagong(B); buildBagongWestGate(B); }
  dressJinEntrances(B);
  buildCampSites(B);
  if (plain) scatterPlainTerrain(B); else scatterProps(B);
  finalizeBoard(B);
  return B;
}

// Bridge planks and dirt approaches use the same offset rows and elevations.
function buildPlainBridge(B, rows, water = B.wlc) {
  const rng = makeRng(B.seed * 1663 + 32), dark = COL.woodD, foot = COL.stoneD;
  const at = (r, side, y = 0) => [r[side][0], r[side][1] + y, r[side][2]];
  const between = (a, b, t, dy = 0) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t) + dy, lerp(a[2], b[2], t)];
  const last = rows.length - 1, right = rows[0].length - 1;
  for (let i = 0; i < last; i++) {
    const a = at(rows[i], 0), b = at(rows[i], right), c = at(rows[i + 1], right), d = at(rows[i + 1], 0);
    const p = between(a, c, .5), S = B.chunkAt(p[0], p[2]).soup;
    const gap = .06;
    const A = between(a, d, i > 0 ? gap : 0), D = between(a, d, i < last - 1 ? 1 - gap : 1);
    const C1 = between(b, c, i < last - 1 ? 1 - gap : 1), B1 = between(b, c, i > 0 ? gap : 0);
    const lower = q => [q[0], q[1] - .17, q[2]];
    const plank = mixC(COL.wood, COL.woodL, rng.range(.21, .82));
    // Sink the continuous backing under the planks, leaving narrow shadow lines between boards.
    const backing = q => [q[0], q[1] - .043, q[2]];
    S.quad(backing(a), backing(b), backing(c), backing(d), dark, L_WOOD, .94, { uvs: .65 });
    S.quad(A, B1, C1, D, plank, L_WOOD, .91, { uvs: .65 });
    for (const [u, v] of [[A, B1], [B1, C1], [C1, D], [D, A]])
      S.quad(v, u, lower(u), lower(v), mulC(plank, .72), L_WOOD, .93);
  }
  for (const [side, inner] of [[0, 1], [right, right - 1]]) {
    const rail = (i, h) => between(at(rows[i], side), at(rows[i], inner), .28, h);
    const posts = [1, 6, 12, 18, 24, last - 1];
    for (let k = 0; k < posts.length; k++) {
      const i = posts[k], top = rail(i, .56), base = rail(i, -.22);
      const ground = Math.min(base[1] - .05, B.heightAt(base[0], base[2]) - .15);
      const S = B.chunkAt(base[0], base[2]).soup;
      S.seg([base[0], ground, base[2]], top, .105, .078, dark, { l: L_WOOD, n: 5 });
      if (base[1] - ground > .55) S.rock(.24, base[0], ground + .12, base[2], foot, { sq: .62, d: 0 });
      if (k === 0) continue;
      for (const [y, r, col] of [[-.16, .11, dark], [.38, .054, COL.woodL]])
        S.seg(rail(posts[k - 1], y), rail(i, y), r, r, col, { l: L_WOOD, n: 4 });
    }
  }
  if (B.bio.standard || B.bio.riverHalf) for (let i = 5; i < last; i += 5) {
    const left = rows[i][0], rightEnd = rows[i][right], center = between(left, rightEnd, .5);
    if (B.dStrAt(center[0], center[2]) > (B.bio.riverHalf ?? 1.8)) continue;
    const S = B.chunkAt(center[0], center[2]).soup;
    for (const offset of [-.11, .11]) {
      const dx = (rightEnd[2] - left[2]) * offset, dz = (left[0] - rightEnd[0]) * offset;
      const y = water + .07;
      const a = [left[0] + dx, y, left[2] + dz], b = [rightEnd[0] + dx, y, rightEnd[2] + dz];
      S.seg(a, b, .24, .24, dark, { l: L_WOOD, n: 7 });
      for (const t of [.19, .81]) {
        const end = between(a, b, t);
        S.seg([end[0], end[1] - .22, end[2]], [end[0], center[1] - .12, end[2]], .095, .073, COL.woodL, { l: L_WOOD, n: 5 });
      }
    }
  }
}

function plainDeckHeight(rows, index, x, z) {
  const inTri = (a, b, c) => {
    const bx = b[0] - a[0], bz = b[2] - a[2], cx = c[0] - a[0], cz = c[2] - a[2], dx = x - a[0], dz = z - a[2];
    const den = bx * cz - bz * cx;
    if (Math.abs(den) < 1e-7) return -Infinity;
    const u = (dx * cz - dz * cx) / den, v = (bx * dz - bz * dx) / den;
    return u >= -1e-5 && v >= -1e-5 && u + v <= 1.00001 ? a[1] + u * (b[1] - a[1]) + v * (c[1] - a[1]) : -Infinity;
  };
  const last = rows[0].length - 1;
  for (let i = Math.max(0, index - 4); i < Math.min(rows.length - 1, index + 4); i++) {
    const a = rows[i][0], b = rows[i][last], c = rows[i + 1][last], d = rows[i + 1][0];
    const y = Math.max(inTri(a, b, c), inTri(a, c, d));
    if (Number.isFinite(y)) return y;
  }
  return -Infinity;
}

function scatterPlainTerrain(B) {
  const rng = B.rng, occupied = [];
  const free = (x, z, r, road, ravine) =>
    Math.abs(x) < BH - .65 - r && Math.abs(z) < BH - .65 - r &&
    !(Math.abs(x - B.kx) < 5.35 + r && z < GATE_Z + 1.15 + r) &&
    jinPropClear(B, x, z, r) &&
    B.dRoadAt(x, z) > road + r && B.dStrAt(x, z) > ravine + r &&
    B.pads.every(p => dist2(x, z, p.x, p.z) > (1.84 + r) ** 2) &&
    B.campSites.every(p => dist2(x, z, p.x, p.z) > (2.45 + r) ** 2) &&
    occupied.every(p => dist2(x, z, p[0], p[1]) > (p[2] + r) ** 2);
  const point = () => rng.range(-BH + .65, BH - .65);
  for (const [kind, count, lo, hi] of B.bio.trees) for (let i = 0; i < Math.min(count, 5); i++) {
    for (let attempt = 0; attempt < 65; attempt++) {
      const x = point(), z = point(); if (!free(x, z, .76, ROAD_HALF + 1.1, 2.2)) continue;
      const S = new Soup(); PROP[kind](S, rng, rng.range(lo, hi)); B.put(S, x, z, { ry: rng() * TAU });
      occupied.push([x, z, .92]); break;
    }
  }
  scatterPlainBattlefield(B, free, occupied);
  for (let i = 0; i < B.bio.tufts; i++) {
    const x = point(), z = point(), patch = fbm(x * .22, z * .22, B.sd + 68, 2);
    if (rng() > .25 + patch || !free(x, z, .13, ROAD_HALF + .16, 1.55)) continue;
    const S = new Soup(); PROP.tuft(S, rng); B.put(S, x, z, { ao: null, s: rng.range(.86, 1.33), ry: rng() * TAU });
  }
  for (let i = 0; i < B.bio.rocks * 2; i++) {
    const x = point(), z = point(), d = B.dStrAt(x, z), r = rng.range(.1, d < .8 ? .27 : .43);
    if (!free(x, z, r, ROAD_HALF + .48, -1) || (d > 2.55 && rng() < .55)) continue;
    const S = new Soup(); S.rock(r, 0, r * .23, 0, mixC(COL.stoneD, COL.stoneL, rng.range(.18, .61)), { sq: .56, d: 0 });
    B.put(S, x, z, { ao: null });
  }
}

function pathAt(B, s, out) {
  const f = clamp(s / PATH_STEP, 0, B.n - 1.0001), i = Math.floor(f), t = f - i;
  out.x = lerp(B.px[i], B.px[i + 1], t); out.z = lerp(B.pz[i], B.pz[i + 1], t); out.y = lerp(B.py[i], B.py[i + 1], t);
  out.tx = lerp(B.tx[i], B.tx[i + 1], t); out.tz = lerp(B.tz[i], B.tz[i + 1], t);
  return out;
}
function pathNear(B, x, z, s0, win = 14) {
  const i0 = clamp(Math.round(s0 / PATH_STEP), 0, B.n - 1); let best = 1e9, bi = i0;
  for (let i = Math.max(0, i0 - win); i <= Math.min(B.n - 1, i0 + win); i++) { const d = dist2(x, z, B.px[i], B.pz[i]); if (d < best) { best = d; bi = i; } }
  let s = bi * PATH_STEP;
  const txx = B.tx[bi], tzz = B.tz[bi], along = (x - B.px[bi]) * txx + (z - B.pz[bi]) * tzz;
  s = clamp(s + clamp(along, -PATH_STEP, PATH_STEP), 0, B.L);
  const lat = -(x - B.px[bi]) * tzz + (z - B.pz[bi]) * txx;
  return { s, lat, i: bi };
}

function finalizeBoard(B) {
  const BH = B.half, BZ = B.halfZ;
  const mir = B.mirrored;
  const sw = o => { const t = o.x; o.x = o.z; o.z = t; };
  B.pieces = [];
  B.group = new THREE.Group();
  { const TN = 4 * BH, TNZ = 4 * BZ, raw = new Float32Array(TN * TNZ).fill(-99), top = new Float32Array(TN * TNZ);
    const mark = S => { const P = S.P; for (let i = 0; i < P.length; i += 3) { const ix = Math.floor((P[i] + BH) * 2), iz = Math.floor((P[i + 2] + BZ) * 2); if (ix < 0 || iz < 0 || ix >= TN || iz >= TNZ) continue; const o = iz * TN + ix; if (P[i + 1] > raw[o]) raw[o] = P[i + 1]; } };
    for (const ch of B.chunks) mark(ch.soup);
    for (const st of B.structs) {
      if (!st.hidden) mark(st.soup);
      if (st.kind === 'keep' && B.songGate) for (const ex of st.extras || []) if (!ex.songHidden) mark(ex.soup);
    }
    for (let z = 0; z < TNZ; z++) for (let x = 0; x < TN; x++) { let m = -99; for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) { const xx = x + dx, zz = z + dz; if (xx >= 0 && zz >= 0 && xx < TN && zz < TNZ && raw[zz * TN + xx] > m) m = raw[zz * TN + xx]; } top[z * TN + x] = m; }
    B.topAt = (x, z) => { if (mir) { const t = x; x = z; z = t; } return top[clamp(Math.floor((z + BZ) * 2), 0, TNZ - 1) * TN + clamp(Math.floor((x + BH) * 2), 0, TN - 1)]; }; }
  const mkPiece = (soup, cx, cy, cz, kind, water, extras) => {
    if (mir) { soup.mirrorXZ(); if (water) water.mirrorXZ(); const t = cx; cx = cz; cz = t; }
    const P = soup.P; for (let i = 0; i < P.length; i += 3) { P[i] -= cx; P[i + 1] -= cy; P[i + 2] -= cz; }
    const mesh = new THREE.Mesh(soup.build(), MAT.world); mesh.castShadow = kind !== 'beaconTower' && kind !== 'keep'; mesh.receiveShadow = true; mesh.position.set(cx, cy, cz);
    if (water && water.verts) {
      const W = water.P; for (let i = 0; i < W.length; i += 3) { W[i] -= cx; W[i + 1] -= cy; W[i + 2] -= cz; }
      const wm = new THREE.Mesh(water.build(), MAT.water); wm.receiveShadow = true; mesh.add(wm);
    }
    for (const ex of extras || []) {
      if (mir) ex.soup.mirrorXZ();
      const E = ex.soup.P; for (let i = 0; i < E.length; i += 3) { E[i] -= cx; E[i + 1] -= cy; E[i + 2] -= cz; }
      const em = new THREE.Mesh(ex.soup.build(), ex.mat); em.renderOrder = ex.order || 0; em.visible = !ex.songHidden; em.receiveShadow = kind === 'keep' && !!B.songGate; mesh.add(em);
    }
    B.group.add(mesh);
    const piece = { mesh, cx, cy, cz, kind, t: 0, delay: 0, spin: new THREE.Vector3(rr(-1, 1), rr(-1, 1), rr(-1, 1)) };
    B.pieces.push(piece); return piece;
  };
  { let n = 0; for (const ch of B.chunks) n += ch.soup.P.length; const P = new Float32Array(n); let o = 0;
    for (const ch of B.chunks) {
      const sp = ch.soup.P, ss = ch.soup.S;
      for (let i = 0; i < sp.length; i += 9) {
        if (Math.max(sp[i + 1], sp[i + 4], sp[i + 7]) < -1.3) continue;
        const v = i / 3 * 4; if (ss[v] === L_PLAIN && Math.max(ss[v + 2], ss[v + 6], ss[v + 10]) >= .6) continue;
        if (mir) { for (const k of [0, 2, 1]) { P[o++] = sp[i + k * 3 + 2]; P[o++] = sp[i + k * 3 + 1]; P[o++] = sp[i + k * 3]; } } else { for (let k = 0; k < 9; k++) P[o++] = sp[i + k]; }
      }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P.subarray(0, o), 3)); g.computeBoundingSphere(); B.casterTris = o / 9; B.casterAll = n / 9;
    B.caster = new THREE.Mesh(g, MAT.caster); B.caster.castShadow = true; B.caster.frustumCulled = false; B.group.add(B.caster); }
  for (const ch of B.chunks) mkPiece(ch.soup, ch.cx, 0, ch.cz, 'chunk', ch.water, ch.extras);
  for (const st of B.structs) {
    const piece = mkPiece(st.soup, st.cx, st.cy, st.cz, st.kind, null, st.extras);
    piece.hiddenOnRise = !!st.hidden;
    if (st.hidden) piece.mesh.visible = false;
  }
  if (mir) {
    if (B.objectiveDamage) sw(B.objectiveDamage);
    for (const p of B.standardPosts || []) sw(p);
    const sa = (a, b) => { for (let i = 0; i < a.length; i++) { const t = a[i]; a[i] = b[i]; b[i] = t; } };
    sa(B.px, B.pz); sa(B.tx, B.tz);
    const branch = B.reinforcement.path;
    sa(branch.px, branch.pz); sa(branch.tx, branch.tz); sw(B.reinforcement);
    if (B.reinforcementBridge) sw(B.reinforcementBridge);
    if (B.westGate) sw(B.westGate);
    sw(B.cave.label); sw(B.reinforcement.label);
    for (const p of B.pads) sw(p); for (const p of B.campSites) sw(p); for (const f of B.fires) sw(f); for (const g of B.glows) sw(g); for (const q of B.ponds) sw(q); for (const e of B.env) sw(e);
    sw(B.beacon); sw(B.gate); sw(B.cave); if (B.bridge) sw(B.bridge); if (B.ravine) sw(B.ravine); if (B.songStandard) sw(B.songStandard); for (const p of B.battlefield || []) sw(p); if (B.fallAt) { sw(B.fallAt); const t = B.fallAt.ox; B.fallAt.ox = B.fallAt.oz; B.fallAt.oz = t; }
    const h0 = B.heightAt; B.heightAt = (x, z) => h0(z, x);
    const d0 = B.dRoadAt; B.dRoadAt = (x, z) => d0(z, x);
    if (B.bio.plain || B.bio.standard || B.bio.battlefield) {
      const ds0 = B.dStrAt, terrain0 = B.hAt;
      B.dStrAt = (x, z) => ds0(z, x); B.hAt = (x, z) => terrain0(z, x);
    }
    for (const sp of B.SP) { const t = sp[0]; sp[0] = sp[1]; sp[1] = t; }
    if (B.cross) B.cross = Object.assign({}, B.cross, { x: B.cross.z, z: B.cross.x });
  }
  if (B.fallAt) {
    const f = B.fallAt, ex = -f.oz, ez = f.ox, w = f.w * 1.05, pc = B.pieces.reduce((a, b) => b.kind === 'chunk' && dist2(b.cx, b.cz, f.x, f.z) < dist2(a.cx, a.cz, f.x, f.z) ? b : a, B.pieces[0]);
    const NR = 14, pos = [], uv = [], idx = [];
    for (let r = 0; r <= NR; r++) {
      const v = r / NR, tau = 1.3 * v, out = f.ext + f.v0 * tau, dy = -4.5 * tau * tau, ww = w * (1 + .35 * v);
      for (const sd of [-1, 1]) { pos.push(f.x + f.ox * out + ex * ww * sd - pc.cx, f.y + dy - pc.cy, f.z + f.oz * out + ez * ww * sd - pc.cz); uv.push(sd * .5 + .5, v); }
    }
    for (let i = 0; i < NR; i++) { const a = i * 2; idx.push(a, a + 1, a + 3, a, a + 3, a + 2); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(uv), 2)); g.setIndex(idx);
    const fm = new THREE.Mesh(g, MAT.fall); fm.renderOrder = 2; pc.mesh.add(fm);
  }
  { const n = B.n, W = 14; B.ax = new Float32Array(n); B.az = new Float32Array(n);
    for (let i = 0; i < n; i++) { const w = Math.min(W, i, n - 1 - i); let sx = 0, sz = 0; for (let k = -w; k <= w; k++) { sx += B.px[i + k]; sz += B.pz[i + k]; } B.ax[i] = sx / (2 * w + 1); B.az[i] = sz / (2 * w + 1); } }
  for (const p of B.pads) { p.y = p.y0 + .29; p.tower = null; p.face = 0; const lane = p.lane ? B.reinforcement.path : B; const q = pathNear(lane, p.x, p.z, p.s, 30); p.s = q.s; p.face = Math.atan2(lane.px[q.i] - p.x, lane.pz[q.i] - p.z); }
  B.buildSites = B.pads.concat(B.campSites);
  B.soupsDone = true; setBoardCasting(B, false);
  B.chunks.forEach(c => { c.soup = c.water = null; }); B.structs.forEach(s => { s.soup = s.extras = null; });
}

function setBoardCasting(B, moving) { B.caster.visible = !moving; for (const p of B.pieces) if (p.kind === 'chunk' || p.kind === 'cave') p.mesh.castShadow = moving; }
function disposeBoard(B) {
  B.group.traverse(o => { if (o.geometry) o.geometry.dispose(); });
  if (B.group.parent) B.group.parent.remove(B.group);
}


const _segq = new THREE.Quaternion(), _segd = new THREE.Vector3(), _upv = new THREE.Vector3(0, 1, 0);
Soup.prototype.seg = function (a, b, r0, r1, c, o = {}) {
  _segd.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); const len = _segd.length(); if (len < 1e-5) return this; _segd.multiplyScalar(1 / len);
  _segq.setFromUnitVectors(_upv, _segd);
  o.q = _segq; o.s = [r0, len, r0]; o.p = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2]; o.c = c;
  return this.add(gCyl(o.n || 6, Math.round(clamp(r1 / r0, 0, 2.5) * 10) / 10), o);
};

function clothPanel(S, o) {
  const nx = o.nx || 4, ny = o.ny || 6, rng = o.rng, sway = o.sway === undefined ? .8 : o.sway;
  const yAt = j => o.yTop - o.len * j / ny, sw = j => Math.pow(j / ny, 1.3) * sway;
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    if (j >= ny - 2 && rng() < (o.rag === undefined ? .4 : o.rag)) continue;
    if (j === ny - 1 && (i & 1)) continue;
    const xa = lerp(o.x0, o.x1, i / nx), xb = lerp(o.x0, o.x1, (i + 1) / nx);
    const emblem = o.col2 && i >= 1 && i < nx - 1 && j >= 1 && j <= 2;
    const c = mulC(emblem ? o.col2 : o.col, .78 + .3 * rng());
    const q = [[xa, yAt(j), sw(j)], [xb, yAt(j), sw(j)], [xb, yAt(j + 1), sw(j + 1)], [xa, yAt(j + 1), sw(j + 1)]];
    for (const [order, nz] of [[[0, 3, 2, 0, 2, 1], 1], [[0, 1, 2, 0, 2, 3], -1]]) for (const k of order) S.v(q[k][0], q[k][1], o.z, 0, 0, nz, c[0], c[1], c[2], q[k][0] * .5, q[k][1] * .5, L_CLOTH, .95, q[k][2], 0);
  }
}

const PROP = {
  barrel(S, x, y, z, s = 1, rng) {
    const c = mulC(COL.wood, .8 + .3 * rng());
    S.cyl(.2 * s, .27 * s, x, y + .135 * s, z, c, { n: 8, l: L_WOOD, rt: 1.16 });
    S.cyl(.232 * s, .27 * s, x, y + .405 * s, z, c, { n: 8, l: L_WOOD, rt: .86 });
    for (const h of [.06, .27, .48]) S.cyl((h === .27 ? .242 : .215) * s, .035 * s, x, y + h * s, z, COL.iron, { n: 8, l: L_METAL, rough: .6 });
  },
  crate(S, x, y, z, s, rng, ry = 0) {
    const c = mulC(COL.woodL, .75 + .3 * rng()), o = () => ({ l: L_WOOD, r: [0, ry, 0] });
    S.box(s, s, s, x, y + s / 2, z, c, o());
    for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) S.box(s * .12, s * 1.04, s * .12, x + (dx * Math.cos(ry) + dz * Math.sin(ry)) * s * .47, y + s / 2, z + (-dx * Math.sin(ry) + dz * Math.cos(ry)) * s * .47, COL.woodD, o());
    S.box(s * 1.04, s * .1, s * 1.04, x, y + s * .97, z, COL.woodD, o());
  },
  tree(S, rng, h, o = {}) {
    const bark = o.bark || mulC(COL.bark, .8 + .4 * rng());
    const branch = (a, d, len, r, depth) => {
      const b = [a[0] + d[0] * len, a[1] + d[1] * len, a[2] + d[2] * len], hot = o.tipEmis && depth >= 3;
      S.seg(a, b, r, r * .64, hot ? o.tip : bark, { l: L_WOOD, n: depth > 1 ? 4 : 6, sway: depth >= 2 ? .35 + depth * .15 : 0, emis: hot ? o.tipEmis : 0 });
      if (depth >= 4 || len < .3) return;
      const kids = depth === 0 ? rng.int(2, 3) : rng.int(1, 2);
      for (let k = 0; k < kids; k++) {
        const nd = [d[0] + rng.range(-1, 1), d[1] * .5 + rng.range(.05, .7), d[2] + rng.range(-1, 1)], l = Math.hypot(nd[0], nd[1], nd[2]);
        branch(b, [nd[0] / l, nd[1] / l, nd[2] / l], len * rng.range(.55, .8), r * .58, depth + 1);
      }
      if (depth < 2) { const nd = [d[0] + rng.range(-.3, .3), 1, d[2] + rng.range(-.3, .3)], l = Math.hypot(nd[0], nd[1], nd[2]); branch(b, [nd[0] / l, nd[1] / l, nd[2] / l], len * .72, r * .64, depth + 1); }
    };
    S.cyl(h * .12, .3, 0, .1, 0, bark, { n: 6, l: L_WOOD, rt: .7 });
    branch([0, .05, 0], [rng.range(-.15, .15), 1, rng.range(-.15, .15)], h * .42, h * .075, 0);
  },
  stump(S, rng) {
    S.cyl(.3, .45, 0, .2, 0, COL.bark, { n: 7, l: L_WOOD, rt: .8 }); S.cyl(.235, .04, 0, .44, 0, COL.woodL, { n: 7, l: L_WOOD });
    for (let k = 0; k < 3; k++) { const a = rng() * TAU; S.seg([Math.cos(a) * .2, .12, Math.sin(a) * .2], [Math.cos(a) * .6, -.05, Math.sin(a) * .6], .09, .04, COL.bark, { l: L_WOOD, n: 5 }); }
  },
  tuft(S, rng) {
    const c = mulC(mixC(COL.tuftA, COL.tuftB, rng() * .6), .8 + .5 * rng());
    for (let k = 0; k < rng.int(3, 5); k++) {
      const a = rng() * TAU, l = rng.range(.22, .42), bx = Math.cos(a) * .06, bz = Math.sin(a) * .06, tx = Math.cos(a) * l * .5, tz = Math.sin(a) * l * .5, w = .035;
      const A = [bx - Math.sin(a) * w, 0, bz + Math.cos(a) * w], Bp = [bx + Math.sin(a) * w, 0, bz - Math.cos(a) * w], T = [tx, l, tz];
      for (const [p, sw] of [[A, 0], [Bp, 0], [T, .7], [A, 0], [T, .7], [Bp, 0]]) S.v(p[0], p[1], p[2], 0, 1, 0, c[0], c[1], c[2], 0, 0, L_PLAIN, 1, sw, 0);
    }
  },
};

function buildPads(B) {
  const bright = B.bio.key === 'frost' || B.bio.key === 'dunes', top = bright ? C(0x5a6070) : C(0x8e929e), rim = bright ? C(0x363a46) : C(0x565a66), brass = mulC(COL.brass, bright ? 1.7 : 1.25);
  for (const p of B.pads) {
    const T = new Soup(), rng = B.rng;
    if (B.bio.plain || B.bio.standard || B.bio.battlefield) {
      T.box(2.5, .24, 2.5, 0, .12, 0, COL.earthD, { l: L_ROCK });
      for (let i = -2; i <= 2; i++) T.box(.47, .09, 2.43, i * .49, .28, 0, mixC(COL.wood, COL.woodL, rng() * .65), { l: L_WOOD });
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        T.box(.24, .19, .24, sx * 1.21, .26, sz * 1.21, COL.woodD, { l: L_WOOD });
        T.box(.17, .06, .17, sx * 1.21, .37, sz * 1.21, SONG_RED, { l: L_WOOD });
      }
      for (const ry of [0, HPI]) T.box(.56, .012, .10, 0, .331, 0, COL.woodL, { l: L_PLAIN, r: [0, ry, 0] });
      B.put(T, p.x, p.z, { y: p.y0, ry: rng() * TAU, ao: [0, .3, .7] });
      continue;
    }
    T.cyl(1.36, .34, 0, .12, 0, mulC(rim, .8), { n: 8, l: L_MASON, r: [0, PI / 8, 0] });
    T.cyl(1.2, .05, 0, .3, 0, top, { n: 8, l: L_MASON, r: [0, PI / 8, 0], emis: .03 });
    for (let k = 0; k < 8; k++) { const a = k / 8 * TAU; T.box(.46, .2, .28, Math.cos(a) * 1.34, .1 + rng() * .06, Math.sin(a) * 1.34, mixC(rim, top, rng() * .5), { l: L_ROCK, r: [rng.range(-.1, .1), -a + HPI, 0], emis: .026 }); }
    for (let k = 0; k < 8; k++) { const a = (k + .5) / 8 * TAU; T.box(.62, .03, .09, Math.cos(a) * .8, .333, Math.sin(a) * .8, brass, { l: L_METAL, rough: .4, emis: .07, jit: 0, r: [0, -a + HPI, 0] }); }
    for (const r of [0, HPI]) T.box(.5, .03, .09, 0, .333, 0, brass, { l: L_METAL, rough: .4, emis: .07, jit: 0, r: [0, r, 0] });
    B.put(T, p.x, p.z, { y: p.y0, ry: rng() * TAU, ao: [0, .3, .7] });
  }
}

function scatterProps(B) {
  const rng = B.rng, placed = [], H = B.heightAt, BH = B.half;
  const riverHalf = B.bio.riverHalf || 1.5;
  const free = (x, z, r, roadMin = .6) => {
    if (Math.abs(x) > BH - .7 - r || Math.abs(z) > BH - .7 - r) return false;
    if (B.dRoadAt(x, z) < ROAD_HALF + roadMin + r) return false;
    if (B.dStrAt(x, z) < riverHalf + r) return false;
    for (const p of B.pads) if (dist2(x, z, p.x, p.z) < (2.15 + r) * (2.15 + r)) return false;
    if (B.campSites.some(p => dist2(x, z, p.x, p.z) < (2.45 + r) ** 2)) return false;
    if (Math.abs(x - B.kx) < 5.7 + r && z < B.lay.gate.z + .2 + r) return false;
    if (!jinPropClear(B, x, z, r)) return false;
    for (const q of B.ponds) if (dist2(x, z, q.x, q.z) < (q.r * 1.25 + .9 + r) * (q.r * 1.25 + .9 + r)) return false;
    for (const q of placed) if (dist2(x, z, q[0], q[1]) < (q[2] + r) * (q[2] + r)) return false;
    return true;
  };
  const waterD = (x, z) => { let d = B.dStrAt(x, z); for (const q of B.ponds) d = Math.min(d, Math.hypot(x - q.x, z - q.z) - q.r); return d; };
  const slope = (x, z) => Math.abs(H(x + .5, z) - H(x - .5, z)) + Math.abs(H(x, z + .5) - H(x, z - .5));
  const find = (r, o = {}) => {
    for (let t = 0; t < 90; t++) {
      const x = rng.range(-BH + 1, BH - 1), z = rng.range(-BH + 1, BH - 1);
      if (!free(x, z, r, o.roadMin)) continue;
      if (!o.steep && slope(x, z) > (o.maxSlope || .32)) continue;
      const dr = B.dRoadAt(x, z); if (o.near && dr > o.near) continue; if (o.far && dr < o.far) continue;
      if (o.water && waterD(x, z) > o.water) continue;
      return [x, z];
    }
    return null;
  };
  const drop = (build, r, o = {}) => { const p = o.at || find(r, o); if (!p) return null; const T = new Soup(); build(T); B.put(T, p[0], p[1], { ry: o.ry === undefined ? rng() * TAU : o.ry, s: o.s, r: o.r, dy: o.dy, ao: o.ao }); placed.push([p[0], p[1], r]); return p; };
  const beside = (smin, smax, d, r) => {
    for (let t = 0; t < 40; t++) {
      const i = clamp(Math.round(rng.range(smin, smax) / PATH_STEP), 2, B.n - 3), side = rng.sign();
      const x = B.px[i] - B.tz[i] * side * (ROAD_HALF + d), z = B.pz[i] + B.tx[i] * side * (ROAD_HALF + d);
      if (free(x, z, r, d - r - .05) && slope(x, z) < .4) return [x, z, Math.atan2(B.tz[i], B.tx[i]), side];
    }
    return null;
  };
  const bio = B.bio;
  const at = (x, z, build, r, T0) => { if (Math.abs(x) > BH - .8 || Math.abs(z) > BH - .8) return; const T = T0 || new Soup(); if (!T0) build(T); B.put(T, x, z, { ry: rng() * TAU }); if (r) placed.push([x, z, r]); };
  const dressing = { B, rng, drop, beside, free, at, H };
  if (bio.battlefield === 'yaoshan') dressYaoBattlefield(dressing);
  else if (bio.battlefield === 'huolu') dressHuoluBattlefield(dressing);
  else dressSongBanks(dressing);
  if (bio.standard) dressFenBanks(dressing);
  for (const [kind, cnt, h0, h1] of bio.trees) {
    for (let k = 0; k < Math.round(cnt * MAP_SCALE); k++) {
      const h = rng.range(h0, h1);
      drop(T => PROP[kind](T, rng, h), kind === 'tree' ? .55 : .8, { far: 1.0 });
    }
  }
  for (let k = 0; k < bio.stumps * MAP_SCALE; k++) drop(T => PROP.stump(T, rng), .4, {});
  for (let k = 0; k < bio.rocks * MAP_SCALE ** 2; k++) { const r = rng() < .2 ? rng.range(.6, 1.25) : rng.range(.16, .5); drop(T => T.rock(r, 0, r * .28, 0, mixC(COL.stoneD, COL.stone, rng())), r * .8, { steep: true, roadMin: .25, ao: [0, r * .6, .6] }); }
  for (let k = 0; k < bio.tufts * MAP_SCALE ** 2; k++) {
    const x = rng.range(-BH + .8, BH - .8), z = rng.range(-BH + .8, BH - .8);
    if (B.dRoadAt(x, z) < ROAD_HALF + .35 || waterD(x, z) < 1.1 || slope(x, z) > .5) continue;
    if (Math.abs(x - B.kx) < 5.4 && z < GATE_Z - .2) continue;
    const T = new Soup(); PROP.tuft(T, rng); B.put(T, x, z, { ao: null, s: rng.range(.8, 1.5) });
  }
  for (let k = 0; k < 60; k++) {
    const i = rng.int(16, B.n - 12), side = rng.sign(), d = ROAD_HALF + rng.range(.1, .45), x = B.px[i] - B.tz[i] * side * d, z = B.pz[i] + B.tx[i] * side * d;
    if (B.dStrAt(x, z) < 2.4) continue;
    const r = rng.range(.08, .17), T = new Soup(); T.rock(r, 0, r * .3, 0, mixC(COL.roadD, COL.stone, rng())); B.put(T, x, z, { ao: null });
  }
}


function ribbon(S, a, b, c, d, col, sw) {
  _sa.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); _sb.set(d[0] - a[0], d[1] - a[1], d[2] - a[2]); _sn.crossVectors(_sa, _sb);
  const l = _sn.length() || 1, nx = _sn.x / l, ny = _sn.y / l, nz = _sn.z / l, P = [a, b, c, d];
  for (const [order, s] of [[[0, 1, 2, 0, 2, 3], 1], [[0, 2, 1, 0, 3, 2], -1]]) for (const k of order) { const p = P[k]; S.v(p[0], p[1], p[2], nx * s, ny * s, nz * s, col[0], col[1], col[2], p[0] * .5, p[1] * .5, L_PLAIN, .8, sw[k], 0); }
}

Object.assign(PROP, {
  pine(S, rng, h) {
    const bark = mulC(COL.bark, .8 + .4 * rng()), lx = rng.range(-.05, .05), lz = rng.range(-.05, .05);
    S.seg([0, -.1, 0], [lx * h, h * .94, lz * h], h * .05, h * .012, bark, { l: L_WOOD, n: 6 });
    const tiers = Math.round(4 + h * .55);
    for (let k = 0; k < tiers; k++) {
      const u = k / (tiers - 1), y = h * (.2 + .66 * u), r = h * (.33 - .23 * u) * rng.range(.88, 1.1), hh = h * (.3 - .11 * u), ph = rng() * TAU;
      const c = mulC(mixC(COL.leaf, COL.leafL, rng() * .6 + u * .25), .8 + .35 * rng());
      S.add(gCyl(9, 0), {
        s: [r, hh, r], p: [lx * y + rng.range(-.03, .03), y + hh * .5, lz * y + rng.range(-.03, .03)], r: [rng.range(-.07, .07), ph, rng.range(-.07, .07)], c, l: L_THATCH, uvs: .5,
        deform: v => { if (v.y < 0) { const j = .8 + .4 * vnoise(Math.atan2(v.z, v.x) * 2.2 + ph, k * 3.1, 5); v.x *= j; v.z *= j; v.y -= hh * .25 * (j - .8); } },
        cf: v => .62 + .38 * sat(Math.hypot(v.x, v.z) / r), swayf: v => .14 * Math.hypot(v.x, v.z) / r * (.4 + u),
      });
    }
  },
  willow(S, rng, h) {
    const bark = mulC(COL.bark, .85 + .3 * rng());
    let p = [0, -.1, 0], d = [rng.range(-.25, .25), 1, rng.range(-.25, .25)], r = h * .085; const tips = [];
    for (let k = 0; k < 4; k++) {
      const l = h * rng.range(.15, .2), q = [p[0] + d[0] * l, p[1] + d[1] * l, p[2] + d[2] * l]; S.seg(p, q, r, r * .8, bark, { l: L_WOOD, n: 6 }); p = q; r *= .8;
      d = [d[0] + rng.range(-.4, .4), 1, d[2] + rng.range(-.4, .4)]; const dl = Math.hypot(d[0], d[1], d[2]); d = d.map(v => v / dl);
    }
    for (let k = 0; k < 4; k++) { const a = rng() * TAU + k * 1.6, len = h * rng.range(.28, .42), q = [p[0] + Math.cos(a) * len * .8, p[1] + len * rng.range(.1, .45), p[2] + Math.sin(a) * len * .8]; S.seg(p, q, r, r * .45, bark, { l: L_WOOD, n: 5, sway: .12 }); tips.push(q); }
    tips.push([p[0], p[1] + h * .08, p[2]]);
    for (const t of tips) for (let j = 0; j < 2; j++) {
      const rb = h * rng.range(.2, .29), c = mulC(mixC(COL.leaf, COL.leafL, rng()), .75 + .4 * rng()), cx = t[0] + rng.range(-.25, .25), cy = t[1] + rng.range(-.05, .3), cz = t[2] + rng.range(-.25, .25);
      S.ico(rb, cx, cy, cz, c, { sc: [1.15, .48, 1.15], d: 1, l: L_THATCH, sway: .2, r: [rng.range(-.2, .2), rng() * TAU, rng.range(-.2, .2)], cf: v => .6 + .4 * sat(v.y / (rb * .5) + .5) });
      for (let s = 0; s < 7; s++) {
        const a = rng() * TAU, rad = rb * rng.range(.45, 1.05), x = cx + Math.cos(a) * rad, z = cz + Math.sin(a) * rad, len = rng.range(.5, 1.5), y0 = cy - rb * .1, wa = rng() * TAU, wx = Math.cos(wa) * .045, wz = Math.sin(wa) * .045, cc = mulC(mixC(COL.leaf, COL.leafL, rng()), .6 + .3 * rng());
        ribbon(S, [x - wx, y0, z - wz], [x + wx, y0, z + wz], [x + wx * .4, y0 - len, z + wz * .4], [x - wx * .4, y0 - len, z - wz * .4], cc, [.2, .2, .95, .95]);
      }
    }
    for (let k = 0; k < 4; k++) { const a = k * 1.57 + rng(); S.seg([Math.cos(a) * h * .04, h * .17, Math.sin(a) * h * .04], [Math.cos(a) * h * .22, -.1, Math.sin(a) * h * .22], h * .03, h * .018, bark, { l: L_WOOD, n: 5 }); }
  },
  reeds(S, rng) {
    for (let k = 0, n = rng.int(5, 9); k < n; k++) {
      const x = rng.range(-.3, .3), z = rng.range(-.3, .3), hh = rng.range(.6, 1.35), lx = rng.range(-.18, .18), lz = rng.range(-.18, .18), c = mulC(mixC(COL.tuftA, COL.tuftB, rng()), .8 + .4 * rng());
      S.seg([x, -.08, z], [x + lx * .4, hh * .5, z + lz * .4], .022, .018, c, { n: 3, jit: 0 });
      S.seg([x + lx * .4, hh * .5, z + lz * .4], [x + lx, hh, z + lz], .018, .008, c, { n: 3, sway: .5, jit: 0 });
      if (rng() < .45) S.seg([x + lx * .8, hh * .8, z + lz * .8], [x + lx * 1.02, hh * 1.02, z + lz * 1.02], .042, .038, C(0x4a3220), { n: 5, sway: .5 });
    }
  },
  lily(S, rng) {
    for (let k = 0, n = rng.int(2, 4); k < n; k++) {
      const x = rng.range(-.4, .4), z = rng.range(-.4, .4), r = rng.range(.13, .26);
      S.cyl(r, .012, x, .006, z, mulC(mixC(COL.leaf, COL.leafL, rng()), 1.1 + .4 * rng()), { n: 7, jit: .05, r: [0, rng() * TAU, 0] });
      if (rng() < .3) S.ico(.05, x + r * .3, .05, z, C(0xe8c8d8), { d: 0, emis: .03, sc: [1, .7, 1] });
    }
  },
  log(S, rng) {
    const len = rng.range(1.5, 2.6), r = rng.range(.14, .2), bark = mulC(COL.bark, .9 + .4 * rng());
    S.seg([-len / 2, r * .8, 0], [len / 2, r * .9, 0], r, r * .85, bark, { l: L_WOOD, n: 7 });
    for (const s of [-1, 1]) S.cyl(r * (s < 0 ? .98 : .83), .02, s * len / 2, r * (s < 0 ? .8 : .9), 0, mulC(COL.woodL, .7), { n: 7, l: L_WOOD, r: [0, 0, HPI] });
    for (let k = 0; k < 2; k++) { const x = rng.range(-len * .3, len * .3), a = rng.range(-1, 1); S.seg([x, r, 0], [x + rng.range(-.15, .15), r + .35 * Math.cos(a), .35 * Math.sin(a)], r * .35, r * .2, bark, { l: L_WOOD, n: 5 }); }
  },
});

function dressFenBanks(X) {
    const { B, rng, drop } = X;
    for (let k = 0; k < 52; k++) {
      const u = rng.int(2, B.SP.length - 2), a = B.SP[u - 1], b = B.SP[u + 1], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1, off = rng.sign() * rng.range(.95, 1.9), x = B.SP[u][0] - dz / l * off, z = B.SP[u][1] + dx / l * off;
      if (Math.abs(x) > BH - .8 || Math.abs(z) > BH - .8 || B.dRoadAt(x, z) < ROAD_HALF + .9) continue;
      X.at(x, z, T => PROP.reeds(T, rng), 0);
    }
    for (const q of B.ponds) {
      for (let k = 0; k < 9; k++) { const a = rng() * TAU, d = q.r * rng.range(.75, 1.2); X.at(q.x + Math.cos(a) * d, q.z + Math.sin(a) * d, T => PROP.reeds(T, rng), 0); }
      for (let k = 0; k < 4; k++) { const a = rng() * TAU, d = q.r * rng.range(0, .55), T = new Soup(); PROP.lily(T, rng); B.put(T, q.x + Math.cos(a) * d, q.z + Math.sin(a) * d, { y: q.y + .012, ao: null }); }
    }
    for (let i = 0; i < 8; i++) drop(T => {
      const friendly = i % 2 === 0;
      songFlag(T, rng, .25, .1, rng.range(1.45, 2.05), friendly);
      if (i % 3 === 0) PROP.crate(T, -.45, 0, .45, .44, rng, .3);
      else plainFallenSoldier(T, friendly, rng);
    }, 1.15, { far: 1.1, water: 2.2 });
    for (let k = 0; k < 5; k++) drop(T => PROP.log(T, rng), .9, { far: 1.2 });
}


const SONG_RED = C(0xba3229), JIN_INK = C(0x18242d), JIN_STEEL = C(0x515e68);

// 渡口沿用原关卡的行军路线与建塔地基。
function songFlag(S, rng, x, z, h, friendly, y = 0) {
  const field = friendly ? SONG_RED : JIN_INK, trim = C(friendly ? 0xe3b775 : 0xa4adad);
  S.seg([x, y, z], [x, y + h + .2, z], .065, .04, COL.woodD, { l: L_WOOD });
  S.seg([x - .43, y + h, z], [x + .46, y + h, z], .044, .04, COL.woodL, { l: L_WOOD });
  S.sph(.09, x, y + h + .24, z, trim, { w: 5, h: 3, l: L_METAL, emis: .09 });
  clothPanel(S, { x0: x - .42, x1: x + .42, yTop: y + h - .05, len: h * .56, z: z + .04, col: field, col2: trim, rng, sway: .68, rag: 0 });
}

function songLantern(S, x, y, z) {
  const glow = C(0xe89d4c);
  S.cyl(.19, .34, x, y, z, glow, { n: 8, l: L_CLOTH, emis: .65 });
  for (const h of [-.19, .19]) S.cyl(.22, .055, x, y + h, z, COL.woodD, { n: 8, l: L_WOOD });
  for (const dx of [-.17, .17]) S.box(.035, .36, .035, x + dx, y, z + .08, COL.woodD, { l: L_WOOD });
}

function songPalisade(S, rng, x0, x1, z, h = 1.35) {
  const earth = C(0x60594d), cap = C(0x7a6c57);
  S.box(x1 - x0, .48, 1.15, (x0 + x1) / 2, .14, z, earth, { l: L_DIRT });
  S.box(x1 - x0, .10, .86, (x0 + x1) / 2, .43, z, cap, { l: L_DIRT });
  for (let x = x0 + .14; x < x1; x += .28) {
    const top = h + rng.range(-.13, .16), col = mixC(COL.wood, COL.woodD, rng());
    S.cyl(.118, top, x, top / 2 + .30, z, col, { n: 5, l: L_WOOD });
    S.cone(.118, .2, x, top + .4, z, COL.woodL, { n: 5, l: L_WOOD });
  }
  for (const y of [.65, .39 + h * .61]) S.box(x1 - x0, .14, .14, (x0 + x1) / 2, y, z + .12, COL.woodD, { l: L_WOOD });
}

function buildSongCityGate(B) {
  const { kx, keepY: y } = B, GATE_Z = B.lay.gate.z, z = GATE_Z - 1, gate = new Soup(), beacon = new Soup();
  const rng = makeRng(B.sd + 817), brick = C(0x666a67), mortar = C(0x414745), cap = C(0x8c8d81);
  const lacquer = C(0x792a28), gold = C(0xc29659), black = C(0x302a27), H = 3.15;
  const front = .92, rear = -1.69, radius = 1.27, spring = 1.28;
  const parts = [], part = (stage, pivot, fall, tip, delay = 0, duration = .9) => {
    const soup = new Soup(); parts.push({ soup, stage, pivot, fall, tip, delay, duration }); return soup;
  };
  const overlay = (show, hide, wait = 0) => {
    const soup = new Soup(); parts.push({ soup, show, hide, wait, songHidden: true }); return soup;
  };
  const archCenter = part(5, [0, 2.83, -.38], [.24, 1.95], [.77, -.16, .48], .46);
  const archSides = [-1, 1].map(side => part(5, [side * .82, 2.63, -.38], [side * .92, 1.52], [.63, side * .15, -side * .82], .71));
  // 门洞贯穿城墙，与道路最后一段对齐。
  const arch = (a, r, zz) => [Math.cos(a) * r, spring + Math.sin(a) * r, zz];
  for (let i = 0; i < 12; i++) {
    const a = i * PI / 12, b = (i + 1) * PI / 12, p = arch(a, radius, front), q = arch(b, radius, front);
    const r = arch(a, radius, rear), s = arch(b, radius, rear);
    const A = i < 4 ? archSides[1] : i > 7 ? archSides[0] : archCenter;
    const pf = [p[0], H, front], qf = [q[0], H, front], pr = [r[0], H, rear], qr = [s[0], H, rear];
    A.quad(p, q, s, r, mortar, L_MASON, .87);
    A.quad(p, pf, qf, q, brick, L_MASON, .97);
    A.quad(r, s, qr, pr, brick, L_MASON, .97);
    A.quad(pf, pr, qr, qf, cap, L_MASON, .95);
    if (i % 4 === 0) A.quad(p, r, pr, pf, mortar, L_MASON, .9);
    if (i % 4 === 3) A.quad(s, q, qf, qr, mortar, L_MASON, .9);
    const ring = front + .065;
    A.quad(arch(b - .009, radius, ring), arch(a + .009, radius, ring), arch(a + .009, radius + .28, ring), arch(b - .009, radius + .28, ring), i % 3 === 1 ? brick : cap, L_MASON, .97);
  }
  const coping = (S, x, w) => S.box(w, .19, 2.79, x, H, -.39, cap, { l: L_MASON });
  coping(archCenter, 0, 1.27);
  for (const [i, side] of [-1, 1].entries()) {
    coping(archSides[i], side * .9525, .635);
    const inner = part(5, [side * 1.82, 2.32, -.38], [side * .55, 1.7], [.96, side * .18, side * .24], .36);
    const outer = part(side < 0 ? 3 : 4, [side * 4.75, 2.75, -.38], [side * .42, 1.78], [.93, -side * .1, side * .48]);
    const center = side < 0 ? gate : part(4, [side * 3.42, 2.42, -.38], [side * .2, 1.6], [.78, .12, -.53], .13);
    const chip = part(side < 0 ? 2 : 1, [side * 2.7, H + .45, .83], [side * .19, 1.12], [.76, .25, side * .6], .02, .72);
    const bands = [[radius, 2.4, 1.14, inner], [2.4, 4.24, side < 0 ? H : 1.73, center], [4.24, 5.35, side < 0 ? 2.05 : 1.45, outer]];
    for (const [a, b, low, S] of bands) {
      const x = side * (a + b) / 2, depth = front - rear;
      gate.box(b - a, low + .46, depth, x, (low - .46) / 2, -.385, brick, { l: L_MASON });
      if (low < H) S.box(b - a, H - low, depth, x, (H + low) / 2, -.385, brick, { l: L_MASON });
      coping(S, x + (b === 5.35 ? side * .0425 : 0), b - a + (b === 5.35 ? .085 : 0));
      // 沿墙面分开石砖，上半截倾落时露出参差的断口。
      for (let row = 0; row < 7; row++) {
        const yy = .41 + row * .38, offset = row % 2 * .32;
        for (let u = radius - .63 + offset; u < b; u += .64) {
          const l = Math.max(a, u), r = Math.min(b, u + .60);
          if (r - l < .06) continue;
          const surface = yy < low ? gate : S;
          surface.box(r - l, .31, .055, side * (l + r) / 2, yy, front + .016, mulC(brick, rng.range(.82, 1.18)), { l: L_MASON, jit: .02 });
        }
      }
      if (low < H) for (let j = 0; j < 4; j++) {
        const u = lerp(a, b, (j + .5) / 4);
        gate.box((b - a) * rng.range(.18, .25), rng.range(.14, .28), rng.range(.53, .98), side * u, low + .035, j % 2 ? -.69 : .34, mulC(brick, rng.range(.58, .93)), { l: L_MASON, r: [.08, rng.range(-.12, .12), rng.range(-.12, .12)] });
      }
      const aa = Math.max(a, 2.25), bb = Math.min(b, 5.35);
      if (aa < bb) for (const zz of [front - .09, rear + .09]) S.box(bb - aa, .32, .27, side * (aa + bb) / 2, H + .17, zz, brick, { l: L_MASON });
    }
    gate.box(3.82, .36, .27, side * 3.45, .09, front, mortar, { l: L_MASON });
    gate.box(.28, 1.54, .10, side * (radius + .14), .34, front + .015, cap, { l: L_MASON });
    inner.box(.28, .18, .10, side * (radius + .14), 1.19, front + .015, cap, { l: L_MASON });
    for (const zz of [front - .09, rear + .09]) for (let j = 0; j < 4; j++) {
      const u = 2.61 + j * .83, S = j === 0 && zz > 0 ? chip : u >= 4.24 ? outer : center;
      S.box(.51, .4, .34, side * u, H + .47, zz, brick, { l: L_MASON });
      S.box(.57, .095, .40, side * u, H + .7, zz, cap, { l: L_MASON });
    }
    songLantern(inner, side * 1.81, 2.25, front + .28);
    B.fires.push({ x: kx + side * 1.81, y: y + 2.25, z: z + front + .34, size: .31, fx: { layers: 0, glow: .58, smoke: 0, embers: 0 } });
    if (side > 0) songFlag(center, rng, 4.14, -.78, 2.28, true, H + .06);
  }
  const tower = new Soup(), upper = new Soup(), roof = new Soup(), corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  tower.box(4.29, .18, 2.48, 0, H + .16, 0, brick, { l: L_MASON });
  tower.box(3.9, 1.29, 1.86, 0, H + .85, 0, black, { l: L_WOOD });
  for (const side of [-1, 1]) {
    for (const x of [-1.97, -.67, .67, 1.97]) {
      tower.box(.17, 1.56, .19, x, H + 1.0, side * 1.05, SONG_RED, { l: L_WOOD });
      tower.box(.36, .10, .25, x, H + 1.58, side * 1.05, lacquer, { l: L_WOOD });
      tower.box(.49, .11, .33, x, H + 1.69, side * 1.05, SONG_RED, { l: L_WOOD });
    }
    for (const x of [-1.32, 0, 1.32]) {
      tower.box(.99, .68, .04, x, H + .92, side * .949, lacquer, { l: L_WOOD });
      for (const dx of [-.34, -.17, 0, .17, .34]) tower.box(.051, .64, .05, x + dx, H + .92, side * .977, gold, { l: L_WOOD });
    }
    tower.box(4.12, .13, .15, 0, H + .46, side * 1.06, SONG_RED, { l: L_WOOD });
    for (const x of [-1.26, -.43, .43, 1.26]) upper.box(.13, .83, .16, x, H + 2.43, side * .62, SONG_RED, { l: L_WOOD });
  }
  upper.box(2.57, .66, 1.21, 0, H + 2.39, 0, black, { l: L_WOOD });
  songEaves(roof, H + 1.75, 2.59, 1.43, .63, corners);
  songEaves(upper, H + 2.82, 1.96, 1.16, .83, corners);
  const placeTower = (S, stage, pivot, fall, tip, delay, duration) => part(stage, pivot, fall, tip, delay, duration).merge(S, { p: [0, 0, -.39], ao: null });
  placeTower(upper, 3, [0, H + 2.85, -.39], [-2.35, 2.46], [.94, -.33, 1.16], .14, 1.16);
  placeTower(roof, 5, [0, H + 1.93, -.39], [1.9, 2.62], [1.2, .55, -.64], 0, 1.15);
  placeTower(tower, 5, [0, H + .8, -.39], [-.87, 2.24], [1.25, -.28, .32], .23, 1.1);

  // 损坏只更换城门的子网格，整张地图仍用原本的升降动画。
  songGateScar(overlay(1, 4), rng, 3.27, 2.47, front + .058, 1.15, .48);
  songGateScar(overlay(2, 5), rng, -1.86, 2.34, front + .061, 1.06, -.5);
  songGateScar(overlay(3, 6), rng, -3.22, 2.28, front + .060, 1.48, -.73);
  songGateScar(overlay(4, 6), rng, 3.18, .96, front + .061, 1.28, .52);
  songGateDebris(overlay(1, 6, .6), rng, 2.87, 2.19, .57, 7, false);
  songGateDebris(overlay(2, 6, .6), rng, -2.63, 2.07, .66, 9, false);
  songGateDebris(overlay(3, 6, .68), rng, -4.63, 2.0, 1.02, 14, false);
  songGateDebris(overlay(3, 6, 1.11), rng, -2.35, 2.43, .79, 13, true);
  songGateDebris(overlay(4, 6, .81), rng, 4.53, 2.02, 1.12, 18, false);
  songGateDebris(overlay(5, 6, 1.14), rng, .05, 1.67, 1.35, 27, false);
  songGateDebris(overlay(5, 6, .94), rng, .78, 2.52, 1.15, 22, true);

  const bx = -3.92, bz = -.47;
  beacon.box(1.4, .26, 1.28, bx, H + .16, bz, brick, { l: L_MASON });
  beacon.cyl(.48, .28, bx, H + .41, bz, C(0x3c4140), { n: 8, rt: 1.32, l: L_METAL });
  beacon.cyl(.49, .07, bx, H + .57, bz, C(0xfb8a3f), { n: 8, l: L_PLAIN, emis: .62 });
  const atGate = soup => new Soup().merge(soup, { p: [kx, y, z], ao: [0, .7, .7] });
  const extras = parts.map(({ soup, songHidden }) => ({ soup: atGate(soup), mat: MAT.world, songHidden }));
  B.structs.push({ soup: atGate(gate), cx: kx, cy: y, cz: z, kind: 'keep', extras });
  B.songGate = {
    parts: parts.map(({ soup, ...motion }) => motion), stage: 0,
    fires: [
      { p: [-1.86, 2.21, 1.22], size: .79, show: 1, hide: 5 },
      { p: [2.79, 1.34, 1.21], size: 1.05, show: 2, hide: 5 },
      { p: [-2.75, 3.48, .84], size: .92, show: 3, hide: 6 },
      { p: [4.12, 1.43, 1.19], size: 1.15, show: 4, hide: 6 },
      { p: [-1.93, .43, 2.59], size: 1.23, show: 5, hide: 6 },
      { p: [1.21, .41, 2.18], size: 1.37, show: 5, hide: 6 },
    ],
  };
  B.structs.push({ soup: new Soup().merge(beacon, { p: [kx, y, z], ao: null }), cx: kx + bx, cy: y, cz: z + bz, kind: 'beaconTower' });
  B.gate = { x: kx, y, z: GATE_Z };
  B.beacon = { x: kx + bx, y: y + H + .67, z: z + bz };
}

function songRuinRubble(S, rng, x, z, spread, n) {
  const stone = C(0x695f54), face = C(0xa29885), tile = C(0x424a4c);
  for (let i = 0; i < n; i++) {
    const a = rng() * TAU, d = Math.sqrt(rng()) * spread, r = rng.range(.13, .28);
    const xx = x + Math.cos(a) * d, zz = z + Math.sin(a) * d;
    if (i % 3 === 0) S.box(r * 1.75, r * .58, r * 1.4, xx, r * .29, zz, tile, { l: L_SLATE, r: [.2, a, -.14] });
    else S.rock(r, xx, r * .29, zz, mixC(stone, face, rng()), { l: L_ROCK, sq: .7, d: 0 });
  }
}

function songBrokenMasonry(S, rng, x, z, ry, courses) {
  const stone = C(0x675d51), face = C(0xaba18b), step = .49, rise = .27;
  for (let i = 0; i < courses.length; i++) for (let j = 0; j < courses[i]; j++) {
    const u = (i - (courses.length - 1) / 2) * step + (j % 2 ? (i < courses.length / 2 ? .065 : -.065) : 0);
    const top = j === courses[i] - 1, h = top ? rng.range(.17, .3) : .29;
    S.box(step + (top ? rng.range(-.11, .02) : -.016), h, rng.range(.36, .46), x + u * Math.cos(ry), .075 + j * rise, z - u * Math.sin(ry), mixC(stone, face, rng()), { l: L_MASON, r: [0, ry + (top ? rng.range(-.12, .12) : 0), 0] });
  }
}

function songRuin(S, rng, kind) {
  if (kind === 'wall') {
    const courses = [5, 6, 5, 3, 1, 0, 2, 2];
    songBrokenMasonry(S, rng, 0, -.32, 0, rng.sign() < 0 ? courses : courses.reverse());
    songRuinRubble(S, rng, 0, .65, .89, 9);
    return;
  }
  // 让残屋开口朝向道路，俯视时能看见地基和碎瓦。
  const hall = kind === 'hall', beams = C(0x594035), tiles = C(0x454f52), stone = C(0x8d8474);
  S.box(2.58, .31, 1.92, 0, -.07, 0, stone, { l: L_MASON });
  songBrokenMasonry(S, rng, 0, -.77, 0, hall ? [4, 5, 4, 2, 1] : [2, 3, 5, 5, 3]);
  songBrokenMasonry(S, rng, -1.02, 0, HPI, hall ? [2, 3, 5] : [1, 2, 2]);
  songBrokenMasonry(S, rng, 1.02, 0, HPI, hall ? [1, 2, 2] : [2, 3, 5]);
  const side = hall ? -1 : 1, top = hall ? 1.9 : 1.66;
  S.seg([side * .94, .02, .42], [side * .98, top - .06, .39], .115, .085, beams, { n: 4, l: L_WOOD });
  S.seg([side * .97, .83, -.81], [side * .98, top + .13, -.82], .12, .092, beams, { n: 4, l: L_WOOD });
  S.seg([side * .98, top - .03, .39], [side * .98, top + .15, -.82], .095, .1, beams, { n: 4, l: L_WOOD });
  S.seg([side * .91, .79, .44], [-side * .48, .03, .77], .095, .065, beams, { n: 4, l: L_WOOD });
  for (let j = 0; j < 5; j++) {
    const z = -.82 + j * .29, w = rng.range(.58, .94);
    S.box(w, .11, .32, side * (1.11 - w / 2), top + .21 - j * .046, z, mixC(tiles, stone, rng() * .3), { l: L_SLATE, r: [.16, rng.range(-.075, .075), 0] });
  }
  songRuinRubble(S, rng, .08, .93, .63, 8);
}

function dressSongRuins(B, rng, drop, free) {
  const bridge = B.bridge;
  const clear = (x, z, r, shoulder) => free(x, z, r, shoulder) &&
    B.dStrAt(x, z) > 2.15 + r && Math.hypot(x - bridge.x, z - bridge.z) > 3.35 + r;
  const flatEnough = (x, z, r) => {
    const y = B.heightAt(x, z), d = r * .66;
    return [[d, 0], [-d, 0], [0, d], [0, -d]].every(([dx, dz]) => Math.abs(B.heightAt(x + dx, z + dz) - y) < .24);
  };
  // 沿曲折的道路分散安置废墟；与地基或河道冲突时，尝试对侧或沿路移位。
  for (const [fraction, kind] of [[.24, 'hall'], [.5, 'wall'], [.76, 'house']]) {
    const center = Math.round(B.L * fraction / PATH_STEP), firstSide = rng.sign();
    // 弯道空间不足时整体缩小，保留原有布局。
    const place = (scale, steps) => {
      const r = 2.18 * scale;
      for (let k = 0; k <= steps; k++) {
        const i = center + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 3;
        if (i * PATH_STEP < 9 || i * PATH_STEP > B.L - 8) continue;
        for (const gap of [.62, 1.25, 2, 2.8, 3.6]) for (const side of [firstSide, -firstSide]) {
          const d = ROAD_HALF + r + gap;
          const x = B.px[i] - B.tz[i] * d * side, z = B.pz[i] + B.tx[i] * d * side;
          if (!clear(x, z, r, .5) || !flatEnough(x, z, r)) continue;
          const ry = -Math.atan2(B.tz[i], B.tx[i]) + (side > 0 ? PI : 0);
          return drop(S => songRuin(S, rng, kind), r, { at: [x, z], ry, s: scale });
        }
      }
      return null;
    };
    if (!place(1, 18)) place(.82, 30);
  }
  // 沿路散落同材质的砖瓦碎片，保持低矮，不挡地基。
  for (let t = 0, n = 0; t < 120 && n < 7; t++) {
    const i = rng.int(26, B.n - 24), off = rng.sign() * (ROAD_HALF + rng.range(1.15, 5.7));
    const x = B.px[i] - B.tz[i] * off, z = B.pz[i] + B.tx[i] * off, r = .78;
    if (!clear(x, z, r, .35) || !flatEnough(x, z, r)) continue;
    drop(S => songRuinRubble(S, rng, 0, 0, .42, rng.int(4, 7)), r, { at: [x, z], ao: null });
    n++;
  }
}

function dressSongBanks({ B, rng, drop, beside, free, at }) {
  dressSongRuins(B, rng, drop, free);
  for (let i = 0; i < 20; i++) {
    const k = rng.int(4, B.SP.length - 5), p = B.SP[k], q = B.SP[k + 1];
    const dx = q[0] - p[0], dz = q[1] - p[1], f = rng.sign() * rng.range(1.4, 2.3) / (Math.hypot(dx, dz) || 1);
    const x = p[0] - dz * f, z = p[1] + dx * f;
    if (B.dRoadAt(x, z) > 2.5 && !B.pads.some(pad => dist2(x, z, pad.x, pad.z) < 4)) at(x, z, S => PROP.reeds(S, rng), 0);
  }
  for (let i = 0; i < 4; i++) {
    const p = beside(B.L * .62, B.L - 8, 1.45, .48);
    if (p) drop(S => songFlag(S, rng, 0, 0, rng.range(2.2, 3), true), .44, { at: p, ry: -p[2] });
  }
  for (let i = 0; i < 4; i++) {
    const p = beside(B.L * .55, B.L - 8, 1.9, .9);
    if (p && free(p[0], p[1], .8, .25)) drop(S => { songPalisade(S, rng, -.9, .9, 0, .78); PROP.crate(S, .3, 0, .68, .44, rng); }, .9, { at: p, ry: -p[2] });
  }
}

const SONG_TOWER_COPY = {
  archer: { name: '木制弩楼', icon: 'songBow', desc: ['连发弩矢，持续输出。', '适合压制轻装部队。'] },
  bombard: { name: '抛石阵地', icon: 'songThrower', desc: ['抛射石弹，落地溅射。', '适合压制密集敌军。'] },
  guard: { name: '宋军哨所', icon: 'guard', desc: ['步卒在路口列阵，', '升级后增派骑兵。'] },
  spire: { name: '拒马', icon: 'songBarrier', desc: ['减缓附近的地面敌军，', '造成少量伤害，不封路。'] },
};
const SONG_MONSTER_COPY = {
  skel: { name: '反叛宋军', tip: '倒戈投金的宋军，仍系褪色的旧红布。' },
  knight: { name: '披甲金军', tip: '仅上身披甲，能减免部分箭矢伤害。' },
  rat: { name: '轻装骑兵', tip: '人马少甲，移动很快，常结队突进。' },
  jinHeavy: { name: '全甲金军', tip: '全身披甲，行进缓慢，能挡下大部分箭矢。' },
  jinIron: { name: '铁浮屠', tip: '人马俱披重甲，突破防线会损失三点生命。' },
  giant: { name: '金军旗将', tip: '持旗压阵，行动缓慢，需要集中火力。' },
  ogre: { name: '金军先锋将', tip: '持旗推进，能用重击扫开步兵。' },
  loushi: { name: '完颜娄室', tip: '举弓标记木制弩楼，命中后使其暂时停火。蓄力时集中火力可打断；另有两轮轻骑从入口驰援。' },
};
function towerVisualCopy(kind) { return G.B?.bio.song && SONG_TOWER_COPY[kind] || TOWER[kind]; }
function monsterVisualCopy(type) { return G.B?.bio.song && (SONG_MONSTER_COPY[type] || SONG_MON[type]) || MON[type]; }
function monsterVisualName(type) { return monsterVisualCopy(type).name; }


function jinTent(S) {
  const dark = C(0x303c44), light = C(0x566975), trim = C(0xb6a174);
  const a = [-1.24, .06, -.95], b = [-1.30, .06, .95], c = [1.24, .06, .95], d = [1.24, .06, -.95];
  const f = [0, 1.75, -.91], g = [0, 1.75, .91];
  S.quad(b, g, f, a, dark, L_CLOTH, .92);
  S.quad(d, f, g, c, light, L_CLOTH, .92);
  S.tri(a, f, d, dark, L_CLOTH, .92);
  S.tri(b, c, g, trim, L_CLOTH, .92);
  S.box(.65, 1.08, .07, 0, .56, .985, JIN_INK, { l: L_CLOTH });
  for (const p of [a, b, c, d]) S.seg(p, [p[0] * 1.24, .015, p[2] * 1.2], .024, .023, trim, { l: L_WOOD, n: 4 });
}

function jinRankSoldier(S, heavy, variant) {
  const armor = C(heavy ? 0x46515c : 0x34414a), cloth = C(variant ? 0x56443a : 0x29353b);
  const wood = { l: L_WOOD }, metal = { l: L_METAL, n: 6 };
  for (const side of [-1, 1]) {
    S.box(.17, .56, .21, side * .13, .29, 0, cloth, { l: L_CLOTH });
    S.box(.17, .13, .31, side * .13, .07, .04, JIN_INK, wood);
  }
  S.cyl(.29, .63, 0, .83, 0, armor, { ...metal, rt: .84 });
  S.box(.49, .09, .36, 0, .66, .025, cloth, { l: L_CLOTH });
  S.sph(.136, 0, 1.29, 0, C(0xa58466), { w: 6, h: 4 });
  S.cone(.163, .30, 0, 1.48, -.012, JIN_STEEL, metal);
  S.box(.39, .51, .085, -.24, .82, .20, heavy ? JIN_STEEL : JIN_INK, { l: L_WOOD, r: [0, .22, .13] });
  S.seg([.26, .13, .10], [.26, 1.92, .16], .028, .021, COL.woodL, { ...wood, n: 4 });
  S.cone(.069, .24, .26, 2.01, .16, COL.stoneL, metal);
}

function buildJinMuster(B, entry, road, s, sideRoute) {
  const { kind } = B.bio.enemyStart, p = pathAt(road, s, {}), yaw = Math.atan2(p.tx, p.tz);
  const rng = makeRng(B.seed * 619 + (sideRoute ? 881 : 237)), stage = new Soup();
  const point = (u, v) => [p.x + p.tz * u + p.tx * v, p.z - p.tx * u + p.tz * v];
  const add = (u, v, r, draw, turn = 0, edge = false) => {
    const [x, z] = point(u, v);
    if (Math.max(Math.abs(x), Math.abs(z)) > B.half - r - .14) return;
    if (!edge && B.dRoadAt(x, z) < ROAD_HALF + r) return;
    if (B.dStrAt(x, z) < (B.bio.riverHalf || 2.1) + r) return;
    if (B.pads.some(q => dist2(x, z, q.x, q.z) < (1.76 + r) ** 2)) return;
    if (B.ponds.some(q => dist2(x, z, q.x, q.z) < (q.r + r + .5) ** 2)) return;
    if (B.jinFootprints.some(q => dist2(x, z, q.x, q.z) < (q.r + r * .8) ** 2)) return;
    const T = new Soup(), y = B.heightAt(x, z);
    draw(T);
    stage.merge(T, { p: [x, y, z], ry: yaw + turn, ao: [0, .63, .76] });
    B.jinFootprints.push({ x, z, r });
  };
  const flags = (u, v, h) => add(u, v, .31, S => songFlag(S, rng, 0, 0, h, false), 0, true);
  if (kind === 'camp') {
    for (const side of [-1, 1]) {
      flags(side * 2.04, .26, 3.7);
      for (const [u, v] of [[3.45, 0], [5.20, 0], [5.20, -1.9], [5.20, -3.8]]) {
        add(u * side, v, .85, S => songPalisade(S, rng, -.93, .93, 0, 1.22), u > 4 ? HPI : 0, true);
      }
      add(side * 3.55, -2.12, 1.29, jinTent, side * .19);
      if (!sideRoute) add(side * 7.15, -.74, 1.28, jinTent, side * .38);
      add(side * 2.65, -1.04, .6, S => {
        PROP.crate(S, 0, 0, 0, .56, rng, .13);
        PROP.crate(S, .12, .43, -.06, .37, rng, -.09);
      });
    }
  } else {
    for (const side of [-1, 1]) {
      flags(side * 2.26, 1.20, sideRoute ? 3.1 : 4.15);
      flags(side * 5.05, -.21, 3.25);
      for (let row = 0; row < (sideRoute ? 2 : 3); row++) for (let col = 0; col < 4; col++) {
        const u = side * (2.02 + col * 1.06 + (row % 2) * .16), v = .22 - 1.29 * row;
        add(u, v, .38, S => jinRankSoldier(S, B.bio.key === 'dunes' || row === 0, col % 2));
      }
    }
  }
  const label = { x: p.x, y: p.y + (kind === 'camp' ? 4.05 : 4.42), z: p.z };
  if (stage.P.length) B.structs.push({ soup: stage, cx: p.x, cy: p.y, cz: p.z, kind: sideRoute ? 'jinReinforcement' : 'jinMuster' });
  entry.label = label;
}

function dressJinEntrances(B) {
  B.jinFootprints = [];
  const i = Math.max(0, B.px.findIndex(x => x >= B.lay.cave.x));
  B.cave = { x: B.px[i], y: B.py[i], z: B.pz[i], s: Math.max(.6, (i - 5) * PATH_STEP) };
  buildJinMuster(B, B.cave, B, i * PATH_STEP, false);
  buildJinMuster(B, B.reinforcement, B.reinforcement.path, 3.35, true);
}

function jinPropClear(B, x, z, r) {
  return B.jinFootprints.every(p => dist2(x, z, p.x, p.z) > (p.r + r) ** 2);
}


function songGateScar(S, rng, x, y, z, h, lean) {
  const char = C(0x30312c), crack = C(0x211d1a), edge = C(0x737063);
  const center = [x, y, z], rim = [];
  for (let i = 0; i < 9; i++) {
    const a = i * TAU / 9, dy = Math.sin(a) * h * rng.range(.35, .56);
    rim.push([x + Math.cos(a) * h * rng.range(.12, .28) + lean * dy, y + dy, z]);
  }
  for (let i = 0; i < rim.length; i++) S.tri(center, rim[i], rim[(i + 1) % rim.length], mixC(char, edge, rng.range(.05, .37)), L_MASON, .98);
  const p = (u, v, d = 0) => [x + (u + lean * v) * h, y + v * h, z + .012 + d];
  const points = [p(.08, .51), p(-.08, .26), p(.03, .14), p(-.09, -.06), p(-.01, -.22), p(-.09, -.49)];
  for (let i = 1; i < points.length; i++) S.seg(points[i - 1], points[i], h * .034, h * .025, crack, { n: 4, l: L_MASON });
  S.seg(points[2], p(.29, .01), h * .031, h * .012, crack, { n: 4, l: L_MASON });
  S.seg(points[3], p(-.29, -.29), h * .022, h * .01, crack, { n: 4, l: L_MASON });
}

function songGateDebris(S, rng, x, z, spread, n, roof) {
  const stone = C(0x5e6059), dust = C(0x8c8270), tile = C(0x454e48), timber = C(0x4a3027);
  for (let i = 0; i < n; i++) {
    const a = rng() * TAU, d = Math.sqrt(rng()) * spread, r = rng.range(.11, .35) * (1 + .22 * (1 - d / spread));
    const xx = x + Math.cos(a) * d, zz = z + Math.sin(a) * d, yy = r * .52 + (1 - d / spread) * r * .52;
    if (roof && i % 3 !== 2) S.box(r * 2.45, r * .36, r * 1.59, xx, yy, zz, mulC(tile, rng.range(.69, 1.27)), { l: L_SLATE, r: [.24, a, rng.range(-.42, .42)] });
    else if (i % 3 === 0) S.box(r * 1.7, r * 1.2, r * 1.42, xx, yy, zz, mixC(stone, dust, rng()), { l: L_MASON, r: [.18, a, .16] });
    else S.rock(r, xx, yy, zz, mixC(stone, dust, rng()), { l: L_ROCK, sq: .72, d: 0 });
  }
  if (roof) for (let i = 0; i < 3; i++) {
    const a = rng() * TAU, dx = .59 * Math.cos(a), dz = .59 * Math.sin(a), xx = x + rng.range(-.57, .57), zz = z + rng.range(-.42, .42);
    S.seg([xx - dx, .09, zz - dz], [xx + dx, rng.range(.23, .48), zz + dz], .085, .065, i === 1 ? C(0x6d2d27) : timber, { n: 4, l: L_WOOD });
  }
}

function updateSongGate(B, dt, lives, maxLives, phase) {
  const S = B.songGate;
  if (!S || phase === 'crumble') return;
  if (!S.keep) {
    S.keep = B.pieces.find(p => p.kind === 'keep');
    S.parts.forEach((p, i) => { p.mesh = S.keep.mesh.children[i]; p.mesh.visible = !p.show; });
    S.time = 0; S.stageAt = [0]; S.turn = new THREE.Vector3();
  }
  if (phase === 'rise') return;
  const lost = 1 - lives / maxLives;
  const stage = phase === 'defeat' ? 5 : lost >= .76 ? 4 : lost >= .55 ? 3 : lost >= .32 ? 2 : lost > 0 ? 1 : 0;
  S.time += dt;
  const mir = B.mirrored, { cx, cy, cz } = S.keep;
  const xAt = (x, z) => cx + (mir ? z : x), zAt = (x, z) => cz + (mir ? x : z);
  if (stage > S.stage) {
    for (let i = S.stage + 1; i <= stage; i++) S.stageAt[i] = S.time;
    S.stage = stage;
    const [hx, hy, hz] = [null, [2.7, 3.57, .83], [-2.7, 3.57, .83], [0, 5.75, .1], [3.7, 2.75, .8], [0, 4.94, .3]][stage];
    const x = xAt(hx, hz), z = zAt(hx, hz);
    fxDust(x, cy + hy, z, stage === 5 ? 17 : 7, stage === 5 ? 1.3 : .57, { speed: 2.5, up: 1.5 });
    fxEmbers(x, cy + hy, z, stage === 5 ? 17 : 7, .36);
    if (stage === 5) FX.shake = Math.max(FX.shake, .72);
  }
  for (const p of S.parts) {
    const m = p.mesh;
    if (p.show) {
      m.visible = S.stage >= p.show && S.stage < p.hide && S.time - S.stageAt[p.show] >= p.wait;
      continue;
    }
    if (p.done || S.stage < p.stage) continue;
    const age = S.time - S.stageAt[p.stage] - p.delay;
    if (age < 0) continue;
    const u = sat(age / p.duration), k = u * u * (3 - 2 * u);
    const [px, py, pz] = p.pivot, [dx, dz] = p.fall, [rx, ry, rz] = p.tip;
    if (mir) m.rotation.set(-rz * k, -ry * k, -rx * k, 'ZYX');
    else m.rotation.set(rx * k, ry * k, rz * k);
    const ax = mir ? pz : px, az = mir ? px : pz;
    // Rotate around each section's mass while gravity takes it past the settled rubble.
    const v = S.turn.set(ax, py, az).applyQuaternion(m.quaternion);
    const dy = Math.sin(u * PI) * .15 - (py + 1.9) * u * u;
    m.position.set(ax - v.x + (mir ? dz : dx) * k, py - v.y + dy, az - v.z + (mir ? dx : dz) * k);
    if (!p.landed && u >= Math.sqrt(py / (py + 1.9))) {
      p.landed = true;
      const x = xAt(px + dx * k, pz + dz * k), z = zAt(px + dx * k, pz + dz * k), big = p.stage === 5 || py > 5;
      fxDust(x, B.heightAt(x, z) + .18, z, big ? 14 : 8, big ? .97 : .56, { speed: big ? 3.5 : 2.3, up: 1.5, life: 1.4 });
      if (big) FX.shake = Math.max(FX.shake, .39);
    }
    if (u >= 1) { p.done = true; m.visible = false; }
  }
  for (const f of S.fires) {
    const active = S.stage >= f.show && S.stage < f.hide;
    if (!f.fx && active) {
      const [x, y, z] = f.p;
      f.fx = addFlame({ x: xAt(x, z), y: cy + y, z: zAt(x, z), size: f.size, on: 0, layers: 2, embers: .55, glow: .82, smoke: 1.3 });
      B.flames.push(f.fx);
      f.on = 0;
    }
    if (f.fx) {
      // Board flames normally track the beacon; siege fires have their own intensity.
      f.on = damp(f.on, active ? .58 + .42 * lost : 0, active ? 5 : 6, dt);
      f.fx.on = f.on;
      f.fx.size = f.size * (.73 + .43 * lost);
      f.fx.smoke = (f.show === 5 ? 2.4 : .65) + 1.65 * lost;
    }
  }
}


const BAGONG_RIDGES = [[-22, -19, 8.4, 10.5], [-12, -23, 7.8, 8.7], [-5, -18, 5, 6.6]];

function bagongRidge(x, z) {
  let h = 0;
  for (const [u, v, radius, top] of BAGONG_RIDGES) {
    const d = Math.hypot(x - u, (z - v) * 1.24);
    h += top * smooth(radius + 3, 0, d) ** 1.6;
  }
  return h;
}

function buildBagongWestGate(B) {
  const lane = B.reinforcement.path;
  const p = pathAt(lane, lane.L, {}), yaw = Math.atan2(-p.tx, -p.tz);
  const gate = new Soup(), rng = makeRng(B.sd + 6801);
  for (const side of [-1, 1]) {
    const x = side * 2.13;
    gate.box(1.38, 2.75, 1.38, x, 1.12, 0, COL.stone, { l: L_MASON });
    gate.box(1.62, .24, 1.62, x, 2.54, 0, COL.stoneL, { l: L_MASON });
    for (const dx of [-.51, 0, .51]) gate.box(.30, .38, .36, x + dx, 2.83, .61, COL.stone, { l: L_MASON });
    songFlag(gate, rng, x, 0, 2.05, true, 2.65);
  }
  gate.box(3.5, .58, 1.46, 0, 2.25, 0, COL.stoneD, { l: L_MASON });
  gate.box(3.63, .17, 1.57, 0, 2.62, 0, COL.stoneL, { l: L_MASON });
  B.structs.push({ soup: new Soup().merge(gate, { p: [p.x, p.y, p.z], ry: yaw }), cx: p.x, cy: p.y, cz: p.z, kind: 'westGate' });
  B.westGate = { x: p.x, y: p.y, z: p.z };
}

function dressBagong(B) {
  const rng = makeRng(B.sd + 2197), camp = new Soup();
  const [x, z] = BAGONG_RIDGES[0], y = B.heightAt(x, z);
  const { pedestal, braces, mount, silk } = makeDragonStandard();
  const pose = { p: [x, y, z], ry: PI / 4, s: 1.38 };
  camp.merge(pedestal, pose).merge(braces, pose).merge(mount, pose);
  B.structs.push({ soup: camp, cx: x, cy: y, cz: z, kind: 'bagongBanner',
    extras: [{ soup: new Soup().merge(silk, pose), mat: MAT.songSilk }] });
  for (const [cx, cz, angle] of [[-18.2, -15.7, -.2], [-12.5, -16.4, .32], [-8, -13.6, .28]]) {
    const T = new Soup(), gy = B.heightAt(cx, cz);
    for (const side of [-1, 1]) {
      const peak = [0, 1.68, side * .96], l = [-1.05, .08, side * 1.06], r = [1.05, .08, side * 1.06];
      T.tri(l, side > 0 ? r : peak, side > 0 ? peak : r, C(0x8a764e), L_CLOTH, .94);
    }
    const a = [-1.05, .08, -.96], b = [0, 1.68, -.96], c = [0, 1.68, .96], d = [-1.05, .08, .96];
    T.quad(d, c, b, a, C(0x96835b), L_CLOTH, .94);
    T.quad([1.05, .08, -.96], b, c, [1.05, .08, .96], C(0x785e43), L_CLOTH, .94);
    B.put(T, cx, cz, { y: gy - .28, ry: angle });
    songFlag(B.chunkAt(cx, cz).soup, rng, cx + 1.36, cz + .9, 2.1, true, B.heightAt(cx + 1.36, cz + .9));
  }
}


// 营寨沿用关卡的入口、终点和信标约定，并随地图切换。
function buildSongPlainCamp(B) {
  const end = B.n - 1, x = B.px[end], y = B.py[end], z = B.pz[end];
  const rng = makeRng(B.sd + 1261), camp = new Soup(), gate = new Soup(), beacon = new Soup();
  const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  const ground = (dx, dz) => B.heightAt(x + dx, z + dz) - y;
  const place = (S, T, dx, dz, ry = 0) => S.merge(T, { p: [dx, ground(dx, dz), dz], ry });
  const wood = { l: L_WOOD }, stone = { l: L_MASON };
  const lacquer = C(0x8d3327), canvas = C(0xd4b680), ochre = C(0xaf8952);
  const front = -.34, rear = -5.14, edge = 4.66;

  for (const side of [-1, 1]) {
    const a = side * 1.83, b = side * edge;
    songPalisade(camp, rng, Math.min(a, b), Math.max(a, b), front, 1.19);
    const fence = new Soup();
    songPalisade(fence, rng, (rear - front) / 2, (front - rear) / 2, 0, 1.24);
    place(camp, fence, b, (rear + front) / 2, HPI);
    const standard = new Soup();
    songFlag(standard, rng, 0, 0, side > 0 ? 4.03 : 3.72, true);
    place(camp, standard, side * 4.16, rear + .48, side * .48);
  }
  songPalisade(camp, rng, -edge, edge, rear, 1.16);

  const beam = (w, h, d, dx, dy, dz, col = SONG_BEAM) => gate.box(w, h, d, dx, dy, dz, col, wood);
  // Leave the road visible through the gate and into the open center of the camp.
  for (const side of [-1, 1]) {
    for (const dz of [-.65, .65]) {
      const dx = side * 1.82;
      gate.box(.63, .32, .62, dx, .07, dz, COL.stone, stone);
      beam(.39, 2.9, .41, dx, 1.56, dz, lacquer);
      beam(.56, .15, .55, dx, 2.77, dz, SONG_EDGE);
      beam(.78, .18, .66, dx, 2.96, dz, SONG_TIMBER);
    }
    // The gate leaves are shown folded back against the timber posts.
    const dx = side * 1.78;
    for (let i = 0; i < 6; i++) beam(.13, 1.88, .177, dx, 1.04, .34 - i * .18, i % 2 ? SONG_TIMBER : SONG_EDGE);
    for (const dy of [.49, 1.51]) beam(.17, .13, 1.13, dx, dy, -.11);
    songLantern(gate, side * 1.46, 2.17, .91);
    B.fires.push({ x: x + side * 1.46, y: y + 2.17, z: z + front + .96, size: .28, fx: { layers: 0, glow: .48, smoke: 0, embers: 0 } });
  }
  for (const dz of [-.69, .69]) {
    beam(4.38, .28, .3, 0, 2.63, dz, lacquer);
    beam(4.53, .14, .31, 0, 2.88, dz, SONG_EDGE);
    for (const dx of [-1.66, -.84, 0, .84, 1.66]) beam(.11, .38, .15, dx, 3.04, dz, SONG_TIMBER);
  }
  beam(4.38, .18, 1.53, 0, 3.15, 0, SONG_BEAM);
  const roof = new Soup();
  songEaves(roof, 3.27, 2.4, 1.04, .73, corners);
  clothPanel(gate, { x0: -.62, x1: .62, yTop: 2.73, len: .77, z: .875, col: SONG_RED, col2: SONG_TRIM, rng, sway: .45, rag: 0 });
  B.structs.push({ soup: new Soup().merge(gate, { p: [x, y, z + front] }), cx: x, cy: y, cz: z + front, kind: 'campGate' });
  B.structs.push({ soup: new Soup().merge(roof, { p: [x, y, z + front] }), cx: x, cy: y, cz: z + front, kind: 'campRoof' });
  addObjectiveDamage(B, x, z + front, 'wood', [
    { kind: 'campRoof', stage: 3, duration: 1.02, pitch: -.63, roll: -.43, drop: 2.7 },
    { kind: 'campGate', stage: 4, duration: 1.55, pitch: .98, roll: -.42, drop: 1.26 },
    { kind: 'beaconTower', stage: 4, delay: .46, duration: 1.2, pitch: -.78, roll: .65, drop: 1.1 },
  ]);

  const tent = (w, d, h, cloth) => {
    const T = new Soup(), eave = h * .35, hem = -.17, opening = w * .36;
    const ridge = C(0xe5c692), flank = mulC(cloth, .88), flap = mulC(cloth, .72);
    const lf = [-w, eave, -d], ln = [-w, eave, d], rf = [w, eave, -d], rn = [w, eave, d];
    const peakFar = [0, h, -d], peakNear = [0, h, d];
    T.quad(peakFar, lf, ln, peakNear, cloth, L_CLOTH, .92);
    T.quad(peakNear, rn, rf, peakFar, mulC(cloth, 1.08), L_CLOTH, .92);
    T.quad(lf, [-w, hem, -d], [-w, hem, d], ln, flank, L_CLOTH, .96);
    T.quad(rn, [w, hem, d], [w, hem, -d], rf, flank, L_CLOTH, .96);
    T.quad([-w, hem, -d], lf, rf, [w, hem, -d], flap, L_CLOTH, .96);
    T.tri(rf, lf, peakFar, cloth, L_CLOTH, .92);
    T.tri(ln, rn, peakNear, cloth, L_CLOTH, .92);
    T.quad([-w, hem, d], [-opening, hem, d], [-opening * .65, eave, d], ln, flap, L_CLOTH, .96);
    T.quad([opening, hem, d], [w, hem, d], rn, [opening * .65, eave, d], flap, L_CLOTH, .96);
    T.box(w * 1.65, eave + .18, .045, 0, (eave + hem) / 2, d - .24, C(0x4a3726), wood);
    T.seg(peakFar, peakNear, .042, .042, ridge, { l: L_CLOTH, n: 4 });
    for (const side of [-1, 1]) {
      T.seg(peakNear, [side * w, eave, d], .048, .047, SONG_RED, { l: L_CLOTH, n: 4 });
      T.seg([side * w, eave, -d], [side * w, eave, d], .038, .038, ridge, { l: L_CLOTH, n: 4 });
      T.seg([side * w, eave, d - .16], [side * w * 1.18, hem, d + .19], .019, .016, COL.rope, { n: 4, l: L_CLOTH });
    }
    return T;
  };
  for (const side of [-1, 1]) {
    place(camp, tent(.77, .64, 1.43, ochre), side * 3.5, -1.64, side * .06);
    place(camp, tent(1.08, 1.00, 1.97, canvas), side * 3.04, -3.66, -side * .1);
    const supplies = new Soup();
    PROP.crate(supplies, 0, 0, 0, .48, rng, side * .22);
    PROP.barrel(supplies, side * .44, 0, -.13, .94, rng);
    place(camp, supplies, side * 2.05, -2.49);
  }

  // An exposed brazier gives the objective a silhouette above the tents.
  const bx = 0, bz = -3.88, by = ground(bx, bz);
  beacon.box(2.43, .38, 1.76, 0, .07, 0, COL.stone, stone);
  for (const [a, b] of corners) {
    beacon.box(.23, 1.82, .23, a * .84, 1.02, b * .64, lacquer, wood);
    beacon.seg([a * .84, .34, b * .64], [-a * .78, 1.59, b * .64], .074, .073, SONG_BEAM, { l: L_WOOD, n: 4 });
  }
  beacon.box(2.19, .22, 1.68, 0, 1.79, 0, SONG_BEAM, wood);
  beacon.box(2.27, .096, 1.75, 0, 1.93, 0, SONG_EDGE, wood);
  songPennant(beacon, 0, 1.84, .94, .61, .83);
  beacon.cyl(.39, .24, 0, 2.10, 0, COL.stoneL, { n: 8, l: L_MASON });
  beacon.cyl(.41, .28, 0, 2.35, 0, COL.iron, { n: 8, rt: 1.4, l: L_METAL });
  beacon.cyl(.54, .08, 0, 2.48, 0, C(0xcd6635), { n: 8, l: L_PLAIN, emis: .32 });

  B.structs.push({ soup: new Soup().merge(camp, { p: [x, y, z], ao: [0, .62, .72] }), cx: x, cy: y, cz: z - 2.4, kind: 'songCamp' });
  B.structs.push({ soup: new Soup().merge(beacon, { p: [x + bx, y + by, z + bz] }), cx: x + bx, cy: y + by, cz: z + bz, kind: 'beaconTower' });
  B.gate = { x, y, z };
  B.beacon = { x: x + bx, y: y + by + 2.58, z: z + bz };
  const entry = Math.max(0, B.px.findIndex(px => px >= B.lay.cave.x));
  B.cave = { x: B.lay.cave.x, y: B.py[entry], z: B.zc, s: Math.max(.6, (entry - 5) * PATH_STEP) };
}


function plainFallenSoldier(S, song, rng) {
  const cloth = C(song ? 0x8d3d32 : 0x35454f), metal = C(song ? 0x65564b : 0x495760);
  const edge = C(song ? 0xac784d : 0x778186), boots = C(0x382f29), skin = C(0x976d50);
  const side = rng() < .5 ? -1 : 1;
  S.box(.43, .25, .52, 0, .17, 0, cloth, { l: L_CLOTH, r: [.07, .08 * side, .18 * side] });
  for (const z of [-.16, -.025, .11]) {
    S.box(.39, .055, .12, 0, .29, z, metal, { l: L_METAL, r: [0, .08 * side, .17 * side] });
    for (const x of [-.13, .13]) S.box(.035, .016, .072, x, .32, z, edge, { l: L_METAL });
  }
  S.box(.37, .13, .07, 0, .19, -.24, edge, { l: L_CLOTH });
  S.sph(.13, .035 * side, .16, .37, skin, { w: 6, h: 4, l: L_PLAIN });
  S.box(.25, .14, .21, .035 * side, .18, .44, metal, { l: L_METAL, r: [-.16, .11 * side, 0] });
  S.box(.27, .035, .13, .035 * side, .26, .41, edge, { l: L_METAL });
  for (const s of [-1, 1]) {
    const bend = s === side ? .10 : -.10, foot = s * .16 + bend;
    S.seg([s * .105, .15, -.22], [s * .14 + bend, .13, -.49], .10, .085, cloth, { n: 5, l: L_CLOTH });
    S.seg([s * .14 + bend, .13, -.49], [foot, .09, -.76], .085, .068, boots, { n: 5, l: L_WOOD });
    S.box(.15, .10, .19, foot, .072, -.78, boots, { l: L_WOOD });
    const hand = [s * .46, .065, s === side ? .35 : -.14];
    S.seg([s * .19, .19, .16], [s * .35, .10, .12], .085, .068, metal, { n: 5, l: L_METAL });
    S.seg([s * .35, .10, .12], hand, .068, .05, cloth, { n: 5, l: L_CLOTH });
  }
  S.box(.38, .06, .28, side * .56, .05, -.25, metal, { l: L_METAL, r: [.11, .4 * side, .07 * side] });
}

function scatterPlainBattlefield(B, free, occupied) {
  const rng = makeRng(B.sd + 2171);
  const ash = C(0x42392e), soot = C(0x302924), canvas = C(0xa9936e);
  const timber = { l: L_WOOD }, burned = C(0x49372c);
  const crossing = B.ravine;
  const sites = [
    ['works', crossing.x + 4, crossing.z + 2, 1.65, true],
    ['wagon', 9, 8, 1.75, true],
    ['fire', 11, -2, 1.52, true],
    ['flag', -6, 11, 1.05, false],
    ['wagon', -10, -5, 1.65, false],
    ['fire', -8, 6, 1.52, false],
    ['works', 1, -7, 1.55, false],
    ['flag', 12, 12, 1.1, true],
    ['fire', 6, -9, 1.38, false],
    ['fallen', crossing.x + 4, crossing.z + 2, 1.02, true],
    ['fallen', crossing.x - 4, crossing.z - 1, 1.02, false],
    ['fallen', 9, 8, 1.02, true],
    ['fallen', -6, 11, 1.02, false],
    ['fallen', 1, -7, 1.02, true],
  ];
  B.battlefield = [];
  for (const [kind, sx, sz, r, song] of sites) {
    let best = null, score = Infinity;
    for (let z = -14; z <= 14; z += 1) for (let x = -14; x <= 14; x += 1) {
      if (!free(x, z, r, ROAD_HALF + .25, 1.85)) continue;
      const h = B.heightAt(x, z);
      const uneven = Math.max(...[[r, 0], [-r, 0], [0, r], [0, -r]].map(([dx, dz]) => Math.abs(B.heightAt(x + dx, z + dz) - h)));
      if (uneven > (kind === 'fallen' ? .18 : .65)) continue;
      const s = dist2(x, z, sx, sz) + uneven * 9 + rng() * 2;
      if (s < score) { best = { x, z, r, kind }; score = s; }
    }
    if (!best) continue;
    const { x, z } = best, S = new Soup(), heading = rng() * TAU;
    const flag = new Soup(), cloth = song ? C(0x963c32) : C(0x33424b), trim = song ? C(0xb79961) : C(0x7a8585);
    const banner = (h, tip) => {
      flag.seg([0, -.12, 0], [0, h + .08, 0], .057, .039, burned, timber);
      flag.seg([-.37, h, 0], [.41, h, 0], .038, .029, COL.wood, timber);
      clothPanel(flag, { x0: -.35, x1: .38, yTop: h - .055, len: h * .53, z: .036, col: cloth, col2: trim, rng, sway: .8, rag: .58 });
      S.merge(flag, { p: [-r * .53, .03, -.22], ry: -.44, r: [0, 0, tip] });
    };
    if (kind === 'fallen') {
      plainFallenSoldier(S, song, rng);
    } else if (kind === 'wagon') {
      const W = new Soup();
      for (let i = -2; i <= 2; i++) W.box(.19, .12, 1.5, i * .2, .39, 0, mixC(burned, COL.woodL, rng() * .6), timber);
      for (const side of [-1, 1]) {
        W.box(.13, .22, 1.48, side * .49, .53, -.04, COL.wood, timber);
        W.seg([side * .36, .34, -.58], [side * .45, .18, -1.41], .065, .05, burned, timber);
      }
      S.merge(W, { p: [.25, .15, .05], r: [.17, 0, -.39] });
      for (let k = 0; k < 10; k++) {
        const a = k * TAU / 10, b = a + TAU / 10, p = a => [-.75 + .49 * Math.cos(a), .24 + .49 * Math.sin(a) * .26, .61 + .49 * Math.sin(a)];
        S.seg(p(a), p(b), .052, .05, burned, { n: 4, l: L_WOOD });
        if (k % 2 === 0) S.seg([-.75, .24, .61], p(a), .027, .024, COL.wood, { n: 4, l: L_WOOD });
      }
      PROP.crate(S, -.3, -.06, -1.07, .43, rng, .61);
      PROP.barrel(S, .98, -.01, .66, .73, rng);
      banner(1.74, .27);
    } else if (kind === 'works') {
      for (let k = -3; k <= 3; k++) {
        const px = k * .35, z0 = .15 + Math.abs(k) * .12;
        S.rock(rng.range(.31, .43), px, .14, z0, mixC(ash, COL.earth, rng()), { l: L_ROCK, d: 0, sq: .55 });
        if (k !== -1 && k !== 0) S.seg([px, .24, z0], [px + rng.range(-.22, .24), rng.range(.55, .92), z0 + rng.range(-.22, .12)], .071, .041, burned, { n: 5, l: L_WOOD });
      }
      S.seg([-.96, .24, .46], [1.25, .43, .59], .083, .056, COL.wood, timber);
      S.seg([-.81, .32, .46], [-.25, .14, 1.08], .073, .039, burned, timber);
      banner(1.57, -.36);
    } else if (kind === 'fire') {
      S.cyl(.83, .048, 0, .03, 0, soot, { n: 11, l: L_DIRT, jit: .095 });
      for (let k = 0; k < 10; k++) {
        const a = k * TAU / 10 + rng() * .18, d = rng.range(.43, .63);
        S.rock(rng.range(.13, .23), Math.cos(a) * d, .08, Math.sin(a) * d, mixC(ash, COL.stoneD, rng()), { l: L_ROCK, sq: .62, d: 0 });
      }
      for (let k = 0; k < 6; k++) {
        const a = rng() * TAU, dx = Math.cos(a), dz = Math.sin(a);
        S.seg([dx * .59, .08, dz * .59], [-dx * .20, .15, -dz * .20], .068, .037, soot, timber);
      }
      S.seg([-.88, -.03, -.66], [-.65, .68, -.54], .052, .032, burned, timber);
      S.tri([-.66, .65, -.55], [.59, .097, -.26], [.22, .11, -.87], canvas, L_CLOTH, .86);
      B.fires.push({ x, z, y: B.heightAt(x, z) + .10, size: .22 + rng() * .11,
        fx: { layers: 1, glow: .22, smoke: 2.35, embers: .45, r: .86, g: .50, b: .26 } });
    } else {
      banner(rng.range(1.7, 2.05), rng.range(-.29, .36));
      S.seg([-.53, .11, .51], [.65, .24, -.05], .054, .03, burned, timber);
      S.box(.48, .065, .58, .40, .088, .55, cloth, { l: L_CLOTH, r: [.10, -.37, .07] });
    }
    for (let k = 0; k < 4; k++) S.box(rng.range(.13, .26), .068, rng.range(.26, .55), rng.range(-.66, .64), .09, rng.range(-.91, .96), burned, { l: L_WOOD, r: [0, rng() * TAU, 0] });
    B.put(S, x, z, { ry: heading, ao: [0, .32, .72] });
    B.battlefield.push(best);
    occupied.push([x, z, r]);
  }
}


function buildReinforcementRoute(B) {
  const { pts, mergeS, cross } = B.lay.branch;
  const L = (pts.length - 1) * PATH_STEP;
  const path = { mergeS, startS: cross ? 0 : mergeS - L, L, independent: !!cross,
    n: pts.length, px: [], py: [], pz: [], tx: [], tz: [] };
  const road = new Soup(), rows = [], rng = makeRng(B.sd + 3902);
  const mergeY = B.py[Math.round(mergeS / PATH_STEP)];
  const water = cross ? B.swl[cross.i] : 0;
  const lo = cross ? cross.j - 17 : -2, hi = cross ? cross.j + 18 : -2;
  for (let i = 0; i < pts.length; i++) {
    const [x, z] = pts[i], a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    const dx = b[0] - a[0], dz = b[1] - a[1], length = Math.hypot(dx, dz) || 1;
    const tx = dx / length, tz = dz / length;
    const t = smooth(0, 2, (pts.length - 1 - i) * PATH_STEP);
    path.px.push(x); path.pz.push(z);
    path.tx.push(tx); path.tz.push(tz);
    const ground = B.heightAt(x, z) + .06;
    const deck = cross && i >= lo && i <= hi;
    const y = cross ? lerp(ground, Math.max(ground, water + .85), smooth(5.1, 3.6, Math.abs(i - cross.j) * PATH_STEP)) : lerp(mergeY, ground, t);
    path.py.push(y);
    rows.push([-ROAD_HALF, 0, ROAD_HALF].map(w => {
      const xx = clamp(x - tz * w, -B.half + .05, B.half - .05), zz = z + tx * w;
      return [xx, deck ? y + .035 : B.heightAt(xx, zz) + .05 - (cross ? 0 : (1 - t) * .06), zz];
    }));
  }
  if (cross) {
    const deck = rows.slice(lo, hi + 1), terrain = B.heightAt;
    buildPlainBridge(B, deck, water);
    B.reinforcementBridge = { x: cross.x, y: path.py[cross.j], z: cross.z };
    B.heightAt = (x, z) => {
      const h = terrain(x, z);
      if (dist2(x, z, cross.x, cross.z) > 7 ** 2) return h;
      let best = Infinity, nearest = 0;
      for (let i = 0; i < deck.length; i++) {
        const [gx, , gz] = deck[i][1], d = dist2(x, z, gx, gz);
        if (d < best) { best = d; nearest = i; }
      }
      return Math.max(h, plainDeckHeight(deck, nearest, x, z));
    };
  }
  for (let i = 0; i + 1 < rows.length; i++) {
    if (i >= lo && i < hi) continue;
    for (let j = 0; j < 2; j++) {
      road.quad(rows[i][j], rows[i][j + 1], rows[i + 1][j + 1], rows[i + 1][j],
        mixC(COL.road, COL.roadD, rng.range(.1, .32)), L_DIRT, .94);
    }
  }
  const [x, z] = pts[0], y = B.heightAt(x, z);
  B.structs.push({ soup: road, cx: x, cy: y, cz: z, kind: 'reinforcementRoad' });
  B.reinforcement = { x, y, z, path, warned: false };
  const mainRoad = B.dRoadAt;
  B.dRoadAt = (gx, gz) => Math.min(mainRoad(gx, gz), polyMinDist(pts, gx, gz)[0]);
}

function monsterPathAt(B, monster, out, s = monster.s) {
  const branch = monster.branch;
  return branch && (branch.independent || s < branch.mergeS) ? pathAt(branch, s - branch.startS, out) : pathAt(B, s, out);
}


// Huolu's command post is a field camp, not a permanent gatehouse.
function huoluBanner(S, h, width, cloth, trim, phase, forks = 2) {
  const pole = C(0x42302a), band = C(0xb98a49), top = h - .14;
  S.seg([0, -.18, 0], [0, h, 0], .063, .037, pole, { l: L_WOOD, n: 6 });
  S.ico(.10, 0, h + .048, 0, band, { d: 0, sc: [.76, 1.24, .76], l: L_METAL });
  S.seg([-width * .53, top, 0], [width * .53, top, 0], .029, .029, pole, { l: L_WOOD, n: 5 });

  const point = (u, v, n) => [width * (u - .5 + .24 * v ** 2),
    top - width * (1.72 * v + .46 * n), .025 + width * v * (.22 + .12 * Math.sin(u * 7 + phase + v * 3))];
  const face = (a, b, c, d, tint, flex) => {
    const opt = { sway: flex, uvs: .8 };
    S.quad(a, b, c, d, tint, L_CLOTH, .89, opt);
    S.quad(a, d, c, b, tint, L_CLOTH, .89, opt);
  };
  for (let i = 0; i < 8; i++) for (let j = 0; j < 6; j++) {
    const u = i / 8, u1 = (i + 1) / 8, v = j / 6, v1 = (j + 1) / 6;
    const tint = i === 0 || i === 7 || j === 0 || j === 5 || (j === 2 && (i === 3 || i === 4)) ? trim : cloth;
    face(point(u, v, 0), point(u1, v, 0), point(u1, v1, 0), point(u, v1, 0), mulC(tint, .93 + .11 * Math.sin(u * 9 + v * 4 + phase)), .16 + v * .55);
  }
  for (let i = 0; i < forks; i++) {
    const u = (i + .5) / forks, half = .5 / forks, end = u + .07;
    face(point(u - half, 1, 0), point(u + half, 1, 0), point(end + .025, 1.07, .86), point(end - .025, 1.08, 1), cloth, .91);
  }
}

function huoluDrum(S, x, y, z, radius) {
  const lacquer = C(0x8e372b), hide = C(0xdebb82), trim = C(0x533626), brass = C(0xc99956);
  const cy = y + radius * 1.68, d = radius * .72, r = [HPI, 0, 0];
  for (const side of [-1, 1]) for (const dz of [-d, d]) {
    S.seg([x + side * radius * .90, y - .09, z + dz], [x + side * radius * .57, cy, z + dz * .80], .074, .050, trim, { l: L_WOOD, n: 4 });
  }
  S.cyl(radius * .93, d * 2, x, cy, z, lacquer, { n: 12, l: L_WOOD, r });
  S.cyl(radius, d, x, cy, z, lacquer, { n: 12, l: L_WOOD, r });
  for (const side of [-1, 1]) {
    S.cyl(radius * .97, .062, x, cy, z + side * d, trim, { n: 12, l: L_WOOD, r });
    S.cyl(radius * .87, .035, x, cy, z + side * (d + .042), hide, { n: 12, l: L_CLOTH, r });
    for (let i = 0; i < 12; i++) {
      const a = i * TAU / 12;
      S.ico(.027, x + radius * .91 * Math.cos(a), cy + radius * .91 * Math.sin(a), z + side * (d + .041), brass, { l: L_METAL, d: 0 });
    }
  }
}

function buildHuoluCamp(B) {
  const end = B.n - 1, x = B.px[end], y = B.py[end], z = B.pz[end];
  const from = Math.max(0, end - 4), vx = x - B.px[from], vz = z - B.pz[from];
  const yaw = vx || vz ? Math.atan2(-vx, -vz) : 0;
  const c = Math.cos(yaw), s = Math.sin(yaw), rng = makeRng(B.sd + 4321);
  const camp = new Soup(), beacon = new Soup();
  const earth = C(0xa28054), shoulder = C(0xd0a46b), clay = C(0x765237);
  const pitch = C(0x40302b), post = C(0x6e4531), wine = C(0x542722), gold = C(0xdba855);
  const crimson = C(0xad4233), soot = C(0x403c39), wheat = C(0xe0c38e);
  const wood = { l: L_WOOD, n: 5 }, stone = { l: L_MASON }, metal = { l: L_METAL, n: 10 };
  const coords = (u, v) => [x + c * u + s * v, z - s * u + c * v];
  const ground = (u, v) => B.heightAt(...coords(u, v)) - y;
  const at = (u, v, dy = 0) => [u, ground(u, v) + dy, v];
  const put = (T, u, v, ry = 0, dy = 0) => camp.merge(T, { p: at(u, v, dy), ry });

  // The staggered earth banks follow the terrain. Their front tips leave the road open.
  const berm = (ax, az, bx, bz, height) => {
    const len = Math.hypot(bx - ax, bz - az), nx = (az - bz) / len, nz = (bx - ax) / len;
    const n = Math.ceil(len / .48), outline = [[-.66, -.16], [-.28, .54], [-.12, 1], [.22, .93], [.63, -.13]];
    const rows = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n, u = lerp(ax, bx, t), v = lerp(az, bz, t);
      const h = height * (i === 0 || i === n ? .23 : rng.range(.91, 1.08));
      rows.push(outline.map(([o, rise]) => at(u + nx * o, v + nz * o, h * rise)));
      if (i === 0 || i === n) continue;
      const rock = at(u - nx * .42, v - nz * .42, .063);
      camp.rock(rng.range(.13, .25), ...rock, mixC(clay, shoulder, rng() * .55), { d: 0, sq: .53 });
      if (i % 2 === 1 || t < .38) {
        const a = at(u + nx * .15, v + nz * .15, h * .62);
        const b = at(u + nx * .23, v + nz * .23, h + rng.range(.25, .56));
        camp.seg(a, b, .071, .050, post, wood);
        const low = at(u + nx * .38, v + nz * .38, .04);
        camp.seg(low, [b[0], b[1] - .27, b[2]], .045, .037, pitch, wood);
      }
    }
    for (let i = 0; i < n; i++) for (let j = 0; j < outline.length - 1; j++) {
      const tint = mulC([earth, clay, shoulder, earth][j], rng.range(.91, 1.05));
      camp.quad(rows[i][j], rows[i][j + 1], rows[i + 1][j + 1], rows[i + 1][j], tint, L_DIRT, .98, { uvs: .54 });
    }
  };
  for (const side of [-1, 1]) {
    berm(side * 1.91, .13, side * 4.34, -.64, .78);
    berm(side * 4.34, -.64, side * 4.37, -4.26, .66);
    berm(side * 4.37, -4.26, side * 2.81, -5.15, .67);
  }
  berm(-2.81, -5.15, 2.81, -5.15, .65);

  // Tall field standards flank the opening, with shorter ranks on both banks.
  for (const side of [-1, 1]) {
    for (let i = 0; i < 5; i++) {
      const [u, v, h, w] = [[1.97, -.09, 3.52, .94], [3.25, -.63, 2.71, .60],
        [4.13, -1.26, 2.54, .66], [4.15, -2.97, 2.92, .67], [3.81, -4.44, 3.34, .82]][i];
      const T = new Soup();
      huoluBanner(T, h + rng.range(-.12, .14), w, i === 2 ? soot : crimson, i === 2 ? wheat : gold, rng() * TAU, i % 2 === 0 ? 2 : 3);
      put(T, side * u, v, .22 + rng.range(-.20, .22));
    }
    const D = new Soup();
    huoluDrum(D, 0, 0, 0, .37);
    PROP.crate(D, side * .61, -.12, -.19, .39, rng, side * .22);
    if (side < 0) PROP.barrel(D, -.87, -.14, -.33, .89, rng);
    put(D, side * 2.89, -1.38, side * .22);
  }

  // Striped, hipped fabric over a raised open-sided map pavilion.
  const P = new Soup(), canopy = new Soup(), pu = 0, pv = -3.59;
  const deck = Math.max(.30, ...[-2.08, 2.08].flatMap(u => [-1.19, 1.19].map(v => ground(pu + u, pv + v) - ground(pu, pv) + .24)));
  for (let i = -5; i <= 5; i++) P.box(.377, .17, 2.38, i * .373, deck - .06, 0, mulC(post, rng.range(.83, 1.15)), wood);
  for (const u of [-1.66, 1.66]) P.box(.24, deck + .14, 2.18, u, deck / 2 - .07, 0, pitch, wood);
  for (let i = 0; i < 3; i++) {
    const rise = deck - (i + 1) * .12;
    P.box(1.61, .19, .39, 0, rise - .075, 1.19 + i * .22, i === 0 ? post : clay, wood);
  }
  const eave = deck + 2.03, tip = eave + 1.08;
  for (const side of [-1, 1]) for (const f of [-1, 1]) {
    const u = side * 1.82, v = f * 1.0;
    const base = ground(pu + u, pv + v) - ground(pu, pv);
    P.box(.34, .30, .33, u, base + .075, v, C(0x655849), stone);
    P.seg([u, base + .16, v], [u, eave + .09, v], .095, .073, wine, wood);
    P.seg([u, eave - .52, v], [u - side * .46, eave - .13, v], .055, .044, post, wood);
    P.seg([side * 2.04, eave - .025, f * 1.23], [side * 2.31, base + .055, f * 1.45], .019, .016, C(0xa28156), wood);
  }
  for (const f of [-1, 1]) P.box(3.86, .16, .17, 0, eave - .075, f * 1.02, wine, wood);
  const roof = (u, v, f) => [lerp(-2.13, 2.13, u) * (1 - v * .60),
    eave + v * 1.08 - .10 * Math.sin(v * PI) * Math.sin(u * PI), f * 1.27 * (1 - v)];
  for (const f of [-1, 1]) for (let i = 0; i < 11; i++) {
    const a = i / 11, b = (i + 1) / 11, cloth = [0, 1, 5, 9, 10].includes(i) ? crimson : wheat;
    const panel = (q, tint) => {
      if (f < 0) q.reverse();
      canopy.quad(...q, tint, L_CLOTH, .91, { uvs: .84 });
    };
    for (let j = 0; j < 3; j++) panel([roof(a, j / 3, f), roof(b, j / 3, f), roof(b, (j + 1) / 3, f), roof(a, (j + 1) / 3, f)], mulC(cloth, 1 - j * .055));
    const l = roof(a, 0, f), r = roof(b, 0, f), h = i % 2 ? .21 : .29;
    panel([l, [l[0], l[1] - h, l[2]], [r[0], r[1] - h, r[2]], r], i % 2 ? gold : wine);
  }
  for (const side of [-1, 1]) {
    const a = [side * 2.13, eave, -side * 1.27], b = [side * 2.13, eave, side * 1.27], peak = [side * .852, tip, 0];
    canopy.tri(b, a, peak, mulC(crimson, .83), L_CLOTH, .93);
    canopy.seg(a, peak, .040, .034, gold, wood);
    canopy.seg(b, peak, .040, .034, gold, wood);
  }
  canopy.seg([-.88, tip, 0], [.88, tip, 0], .046, .046, gold, wood);
  const badge = new Soup();
  huoluBanner(badge, 1.33, .78, crimson, gold, 2.09, 3);
  canopy.merge(badge, { p: [0, tip - .32, 0], ry: .32 });

  // A campaign map and scrolls read through the open front of the tent.
  P.box(1.55, .095, .66, 0, deck + .62, .12, post, wood);
  for (const u of [-.62, .62]) P.box(.13, .56, .51, u, deck + .32, .12, wine, wood);
  P.box(1.03, .023, .48, .01, deck + .681, .12, wheat, { l: L_CLOTH, r: [0, .08, 0] });
  P.seg([-.37, deck + .698, .18], [.39, deck + .698, .06], .015, .012, C(0x526679), { l: L_CLOTH, n: 4 });
  for (const u of [-.54, .53]) P.seg([u, deck + .697, -.13], [u, deck + .697, .37], .047, .047, gold, wood);
  for (const [u, v] of [[-.17, -.04], [.11, .12], [.25, .27]]) P.box(.053, .032, .043, u, deck + .707, v, crimson, wood);
  const [px, pz] = coords(pu, pv), py = y + ground(pu, pv);
  for (const [soup, kind] of [[P, 'huoluPavilion'], [canopy, 'huoluCanopy']]) {
    B.structs.push({ soup: new Soup().merge(soup, { p: [px, py, pz], ry: yaw }), cx: px, cy: py, cz: pz, kind });
  }
  addObjectiveDamage(B, px, pz, 'tent', [
    { kind: 'huoluCanopy', stage: 3, duration: .95, pitch: .33, roll: .44, drop: 2.1 },
    { kind: 'huoluPavilion', stage: 4, duration: 1.47, pitch: .71, roll: -.56, drop: 1.46 },
    { kind: 'beaconTower', stage: 4, delay: .28, duration: 1.05, pitch: -.87, roll: .44, drop: .7 },
  ]);

  // Open brazier on a nearby signal mound so the gameplay flame stays visible.
  const bu = 2.95, bv = -2.65, bp = at(bu, bv), [bx, bz] = coords(bu, bv), by = y + bp[1];
  beacon.cyl(.88, .51, 0, .06, 0, earth, { n: 8, l: L_DIRT, rt: .74 });
  beacon.cyl(.62, .15, 0, .36, 0, C(0x82735b), { n: 8, l: L_MASON });
  for (let i = 0; i < 3; i++) {
    const a = TAU * i / 3 + .45, dx = Math.cos(a), dz = Math.sin(a);
    beacon.seg([dx * .43, .42, dz * .43], [dx * .28, 1.18, dz * .28], .072, .057, COL.iron, metal);
  }
  beacon.cyl(.30, .35, 0, 1.22, 0, COL.iron, { ...metal, rt: 1.68 });
  beacon.cyl(.518, .076, 0, 1.414, 0, gold, metal);
  beacon.cyl(.445, .036, 0, 1.453, 0, C(0xb7502b), { n: 10, l: L_PLAIN, emis: .30 });

  const [, cz] = coords(0, -2.42);
  B.structs.push({ soup: new Soup().merge(camp, { p: [x, y, z], ry: yaw, ao: [0, .53, .75] }), cx: x - 2.42 * s, cy: y, cz, kind: 'huoluCamp' });
  B.structs.push({ soup: new Soup().merge(beacon, { p: [bx, by, bz], ry: yaw }), cx: bx, cy: by, cz: bz, kind: 'beaconTower' });
  B.gate = { x, y, z };
  B.beacon = { x: bx, y: by + 1.51, z: bz };
  const entry = Math.max(0, B.px.findIndex(px => px >= B.lay.cave.x));
  B.cave = { x: B.lay.cave.x, y: B.py[entry], z: B.zc, s: Math.max(.6, (entry - 5) * PATH_STEP) };
}

function dressHuoluBattlefield({ B, rng, drop, beside }) {
  const red = C(0xa34232), blue = C(0x48505a), gold = C(0xca9b52), pale = C(0xc9b28a);
  const wood = { l: L_WOOD, n: 4 }, plank = C(0x654935), wicker = C(0x9b7950);
  const nearRoad = (kind, r, build, lo, hi, distance) => {
    const p = beside(B.L * lo, B.L * hi, distance, r);
    const at = p && drop(build, r, { at: p, ry: -p[2] + .22 * p[3] });
    if (at) B.battlefield.push({ x: at[0], z: at[1], r, kind });
    return at;
  };
  const inField = (kind, r, build, o) => {
    const at = drop(build, r, o);
    if (at) B.battlefield.push({ x: at[0], z: at[1], r, kind });
  };
  B.battlefield ||= [];

  for (let i = 0; i < 4; i++) {
    nearRoad('rank', 1.17, S => {
      for (let k = -1; k <= 1; k++) {
        const T = new Soup();
        huoluBanner(T, rng.range(1.97, 2.61), k === 0 ? .69 : .44, red, gold, rng() * TAU);
        S.merge(T, { p: [k * .57, 0, Math.abs(k) * .34], r: [0, .24, -k * .05] });
      }
    }, .16 + i * .16, .29 + i * .16, 2.0);
  }
  for (let i = 0; i < 3; i++) {
    inField('wickerworks', 1.30, S => {
      for (let j = -1; j <= 1; j++) {
        if (i === 2 && j === 0) continue;
        const x = j * .65, z = .29 - .25 * Math.abs(j), h = rng.range(.45, .68);
        S.cyl(.30, h, x, h / 2 - .07, z, wicker, { n: 8, rt: 1.13, l: L_WOOD });
        S.rock(.32, x, h - .05, z, C(0x756049), { d: 0, sq: .26 });
        for (const y of [.09, h * .52, h * .84]) S.cyl(.307 + y * .047, .038, x, y, z, plank, { n: 8, l: L_WOOD });
      }
      const F = new Soup();
      huoluBanner(F, 1.68, .55, i === 1 ? red : blue, i === 1 ? gold : pale, rng() * TAU);
      S.merge(F, { p: [-.48, -.05, -.29], r: [.11, .24, .20] });
      S.seg([-.85, .07, -.22], [.75, .09, -.51], .053, .041, plank, wood);
    }, { near: 7.6, roadMin: .65 });
  }
  for (let i = 0; i < 3; i++) {
    inField('supplies', 1.34, S => {
      if (i === 0) huoluDrum(S, -.31, -.09, -.42, .31);
      else PROP.barrel(S, -.35, -.09, -.48, 1.04, rng);
      PROP.crate(S, .37, -.13, -.02, .54, rng, .11);
      PROP.crate(S, -.11, -.12, .47, .39, rng, -.31);
      for (let j = -1; j <= 1; j++) S.seg([-.76 + j * .07, .02, .16], [.57 + j * .06, .09, .51], .037, .028, plank, wood);
    }, { far: 3.15, roadMin: .64 });
  }
}


function makeDragonStandard() {
  const flag = new Soup(), mount = new Soup();
  const ink = C(0x222632), scarlet = C(0xbc2324), cinnabar = C(0xe34136), wine = C(0x4b161b), red = C(0xa04a39);
  const ochre = C(0xb87b39), gold = C(0xe9b85a), silk = C(0xffd887);
  const wood = { l: L_WOOD }, stone = { l: L_MASON }, metal = { l: L_METAL, rough: .59 }, cloth = { l: L_CLOTH };

  const pedestal = new Soup(), braces = new Soup();
  pedestal.box(1.94, .42, 1.49, 0, -.07, 0, COL.stoneD, stone);
  pedestal.box(1.68, .13, 1.25, 0, .16, 0, COL.stone, stone);
  pedestal.box(1.56, .19, .54, 0, .026, .83, COL.stone, stone);
  for (const side of [-1, 1]) {
    braces.seg([side * .61, .24, -.37], [side * .12, 1.02, -.10], .069, .056, wine, { ...wood, n: 4 });
    mount.seg([side * .77, .19, -.56], [side * .77, .19, .56], .033, .033, ochre, { ...metal, n: 4 });
  }
  mount.seg([0, -.13, -.16], [0, 5.83, -.16], .14, .078, wine, { ...wood, n: 8 });
  for (const h of [.37, .54, 1.28, 2.15, 5.29, 5.59]) mount.cyl(h < 3 ? .144 : .11, .094, 0, h, -.16, ochre, { ...metal, n: 8 });
  mount.seg([-2.04, 5.25, .09], [2.04, 5.25, .09], .081, .081, wine, { ...wood, n: 8 });
  for (const u of [-2.03, 2.03]) {
    mount.ico(.13, u, 5.25, .09, gold, { ...metal, d: 0, sc: [1.37, .72, .72] });
    mount.seg([u * .90, 5.24, .09], [u * .97, 4.79, .09], .031, .048, red, { ...cloth, n: 5 });
    mount.seg([u * .97, 4.82, .09], [u, 4.57, .07], .062, .014, ochre, { ...cloth, n: 5 });
  }
  mount.seg([0, 5.25, -.17], [0, 5.25, .16], .105, .09, ochre, { ...metal, n: 6 });
  mount.ico(.22, 0, 5.82, -.16, ochre, { ...metal, d: 0, sc: [1, .77, 1] });
  mount.cyl(.17, .10, 0, 6.02, -.16, ochre, { ...metal, n: 7 });
  const plume = new Soup(), hair = makeRng(10427);
  plume.ico(.23, 0, 6.12, -.14, ink, { d: 1, sc: [1, 1.07, 1.18] });
  for (let i = 0; i < 26; i++) {
    const spread = hair.range(-.26, .26), length = hair.range(.74, 1.32);
    const strand = t => [spread * (.55 + t) + .60 * t * length,
      6.12 + Math.sin(t * 2.55) * (.56 - spread * .22) - t * t * .17, -.14 + t * length];
    const color = i % 7 === 0 ? C(0x303038) : C(i % 3 === 0 ? 0x1d1c22 : 0x111015);
    for (let k = 0; k < 7; k++) {
      const t = k / 7, next = (k + 1) / 7;
      plume.seg(strand(t), strand(next), .058 * (1 - t), Math.max(.003, .058 * (1 - next)), color, { ...cloth, n: 4 });
    }
  }

  // Use the same folded surface for the silk and every embroidered stroke.
  const p = (u, h, lift = 0) => {
    const loose = sat((1.50 - h) / 3.65);
    return [u * 1.13, h + 3.68 + .51 * loose ** 2,
      .10 + loose * (.64 + .15 * Math.cos(u * 5.8 + h * 1.65)) + lift];
  };
  const stitch = { emis: .084, uvs: 1.7 }, weave = { emis: .036, uvs: 1.4 };
  const quad = (a, b, c, d, color, opt = weave) => {
    flag.quad(a, b, c, d, color, L_CLOTH, .93, opt);
    flag.quad(a, d, c, b, color, L_CLOTH, .93, opt);
  };
  const half = 1.76, top = 1.50, hem = -.99, cols = 30, rows = 20;
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
    const l = lerp(-half, half, i / cols), r = lerp(-half, half, (i + 1) / cols);
    const lo = lerp(hem, top, j / rows), hi = lerp(hem, top, (j + 1) / rows);
    const border = i < 2 || i >= cols - 2 || j === rows - 1 || j === 0;
    const fold = .5 + .5 * Math.cos((l + r) * 3.5 + lo * 1.85);
    const color = i === 1 || i === cols - 2 || j === rows - 2 ? ochre : border ? ink :
      mixC(mixC(wine, scarlet, .72 + .28 * fold), cinnabar, .40 * fold ** 2);
    quad(p(l, lo), p(r, lo), p(r, hi), p(l, hi), color);
  }
  for (const [u, length, drift] of [[-1.16, .88, -.21], [0, 1.14, .035], [1.16, .83, .19]]) {
    const tail = (k, v) => p(u + drift * v * v + k * .545 * (1 - v * .78), hem - length * v + k * .09 * v);
    const edges = [-1, -.77, -.64, .64, .77, 1], colors = [ink, ochre, scarlet, ochre, ink];
    for (let i = 0; i < 8; i++) for (let k = 0; k < colors.length; k++)
      quad(tail(edges[k], i / 8), tail(edges[k + 1], i / 8), tail(edges[k + 1], (i + 1) / 8), tail(edges[k], (i + 1) / 8), colors[k]);
    const a = tail(-1, 1), b = tail(1, 1), point = p(u + drift * 1.17, hem - length - .14);
    flag.tri(a, point, b, gold, L_CLOTH, .93, stitch);
    flag.tri(b, point, a, gold, L_CLOTH, .93, stitch);
  }

  // Variable-width satin stitches carry the dragon silhouette without external textures.
  const thread = (knots, color = gold, relief = .029) => {
    const curve = (a, b, c, d, t) => b + .5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * b - a - 3 * c + d)));
    const points = [];
    for (let i = 0; i < knots.length - 1; i++) {
      const a = knots[Math.max(i - 1, 0)], b = knots[i], c = knots[i + 1], d = knots[Math.min(i + 2, knots.length - 1)];
      const steps = Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / .085);
      for (let j = 0; j < steps; j++) points.push(b.map((_, k) => curve(a[k], b[k], c[k], d[k], j / steps)));
    }
    points.push(knots[knots.length - 1]);
    for (const side of [-1, 1]) {
      const rim = points.map(([u, h, w], i) => {
        const a = points[Math.max(i - 1, 0)], b = points[Math.min(i + 1, points.length - 1)];
        const dx = b[0] - a[0], dy = b[1] - a[1], n = Math.hypot(dx, dy) || 1;
        return [-1, 1].map(k => p(u - dy * w * k / n, h + dx * w * k / n, side * relief));
      });
      for (let i = 1; i < rim.length; i++) {
        const [a, b] = rim[i - 1], [c, d] = rim[i];
        const tint = i % 4 ? color : mixC(color, silk, .25);
        if (side > 0) flag.quad(a, c, d, b, tint, L_CLOTH, .84, stitch);
        else flag.quad(a, b, d, c, tint, L_CLOTH, .84, stitch);
      }
    }
  };
  const spine = [[.51, .77, .13], [.29, .48, .143], [-.22, .61, .164], [-.69, .59, .171], [-.95, .28, .17], [-.78, -.045, .161], [-.30, -.20, .148], [.24, -.10, .139], [.65, -.22, .117], [.65, -.52, .074], [.32, -.68, .058], [-.13, -.62, .045], [-.34, -.76, .012]];
  thread(spine.map(([u, h, w]) => [u, h, w + .035]), wine, .018);
  thread(spine);
  thread([[.48, .72, .142], [.64, .92, .207], [.88, .97, .151], [1.10, .88, .101], [1.23, .91, .044]], gold, .035);
  thread([[.64, .77, .072], [.85, .70, .065], [1.04, .74, .039], [1.15, .81, .010]], gold, .038);
  thread([[.72, .98, .052], [.54, 1.15, .043], [.48, 1.35, .016]], silk);
  thread([[.58, 1.09, .037], [.38, 1.15, .033], [.26, 1.27, .009]]);
  thread([[.82, 1.04, .045], [.79, 1.19, .034], [.94, 1.35, .011]]);
  thread([[1.06, .90, .031], [1.21, 1.03, .028], [1.37, 1.04, .025], [1.45, 1.15, .009]], silk, .041);
  thread([[1.09, .75, .032], [1.26, .62, .025], [1.34, .48, .027], [1.27, .40, .009]], silk, .041);
  thread([[.822, .969, .032], [.915, .945, .024]], ink, .047);
  thread([[.864, .975, .018], [.90, .967, .013]], silk, .055);
  for (const limb of [
    [[-.51, .66, .073], [-.73, .85, .061], [-1.01, .93, .053], [-1.19, .81, .045]],
    [[-.63, .04, .085], [-.79, -.36, .064], [-1.01, -.43, .052], [-1.19, -.33, .045]],
    [[.10, -.12, .080], [.24, .158, .063], [.45, .22, .051], [.60, .13, .046]],
    [[.55, -.38, .074], [.81, -.53, .065], [.96, -.44, .049], [1.10, -.45, .044]],
  ]) {
    thread(limb, ochre, .024);
    const [u, h] = limb[3], dir = Math.sign(u);
    for (const j of [-2, -1, 0, 1, 2]) {
      thread([[u, h, .025], [u + dir * (.14 - .017 * Math.abs(j)), h + j * .047, .022],
        [u + dir * (.23 - .035 * Math.abs(j)), h + j * .062 + .017, .009]], silk, .044);
    }
  }
  for (let i = 2; i < spine.length - 2; i++) {
    const [u, h, w] = spine[i];
    thread([[u - w * .4, h - .035, .017], [u, h + .035, .022], [u + w * .43, h + .012, .014]], silk, .043);
  }
  const cloud = [[-.24, -.025, .017], [-.15, .031, .029], [-.04, .034, .029], [.006, .117, .029], [.11, .137, .024], [.16, .075, .028], [.12, .032, .017], [.24, .027, .019]];
  for (const [u, h, dir] of [[-1.13, 1.10, 1], [1.12, -.68, -1], [-.68, -.72, -1]]) thread(cloud.map(([a, b, w]) => [u + a * dir, h + b, w]), ochre);
  for (const side of [-1, 1]) for (const u of [-1.44, 1.44]) for (let h = -.73; h < 1.35; h += .25) {
    const lift = side * .025, a = p(u, h + .056, lift), b = p(u - .046, h, lift), c = p(u, h - .056, lift), d = p(u + .046, h, lift);
    flag.quad(a, side > 0 ? b : d, c, side > 0 ? d : b, gold, L_CLOTH, .93, stitch);
  }
  return { pedestal, braces, mount, silk: flag.merge(plume, {}), wine, ochre, stone, wood, metal };
}

function buildSongStandard(B) {
  const end = B.n - 1, x = B.px[end], y = B.py[end], z = B.pz[end];
  const yaw = PI / 4, q = Math.SQRT1_2;
  const at = (u, v) => {
    const gx = x + (u + v) * q, gz = z - 1.72 + (v - u) * q;
    return [gx, B.heightAt(gx, gz), gz];
  };
  const post = at(0, 0), brazier = new Soup();
  const { pedestal, braces, mount, silk, wine, ochre, stone, wood, metal } = makeDragonStandard();
  const S = new Soup().merge(pedestal, { p: post, ry: yaw });
  const silkAndPlume = new Soup().merge(silk, { p: post, ry: yaw });

  B.standardPosts = [];
  for (const side of [-1, 1]) for (const front of [true, false]) {
    const [x, y, z] = at(side * (front ? 2.29 : 3.42), front ? .64 : -.56);
    B.standardPosts.push({ x, y, z });
  }

  const fire = at(-4.28, -.88);
  brazier.box(.69, .29, .63, 0, .03, 0, COL.stone, stone);
  brazier.cyl(.21, .86, 0, .53, 0, wine, { ...wood, n: 6, rt: .72 });
  brazier.cyl(.37, .28, 0, 1.01, 0, COL.iron, { ...metal, n: 8, rt: 1.42 });
  brazier.cyl(.535, .066, 0, 1.16, 0, ochre, { ...metal, n: 8 });
  brazier.cyl(.435, .034, 0, 1.204, 0, C(0xc45129), { l: L_PLAIN, n: 8, emis: .30 });

  B.structs.push({ soup: S, cx: post[0], cy: post[1], cz: post[2], kind: 'standardGuards' });
  B.structs.push({ soup: new Soup().merge(mount, { p: post, ry: yaw }), cx: post[0], cy: post[1], cz: post[2], kind: 'songStandard', extras: [{ soup: silkAndPlume, mat: MAT.songSilk }] });
  B.structs.push({ soup: new Soup().merge(brazier, { p: fire, ry: yaw }), cx: fire[0], cy: fire[1], cz: fire[2], kind: 'beaconTower' });
  B.structs.push({ soup: new Soup().merge(braces, { p: post, ry: yaw }), cx: post[0], cy: post[1], cz: post[2], kind: 'standardBraces' });
  addObjectiveDamage(B, post[0], post[2], 'flag', [
    { kind: 'standardBraces', stage: 3, duration: .76, pitch: -.84, roll: .45, drop: .48 },
    { kind: 'songStandard', stage: 4, duration: 1.62, pitch: .94, roll: -.91, drop: .55 },
    { kind: 'beaconTower', stage: 4, delay: .22, duration: .95, pitch: -.88, roll: .51, drop: .62 },
  ]);
  B.gate = { x, y, z };
  B.beacon = { x: fire[0], y: fire[1] + 1.24, z: fire[2] };
  B.songStandard = { x: post[0], y: post[1] + 3.68, z: post[2] };
  const entry = Math.max(0, B.px.findIndex(px => px >= B.lay.cave.x));
  B.cave = { x: B.lay.cave.x, y: B.py[entry], z: B.zc, s: Math.max(.6, (entry - 5) * PATH_STEP) };
}


function buildYaoPass(B) {
  const end = B.n - 1, x = B.px[end], y = B.py[end], z = B.pz[end];
  // Local +z faces the incoming road; local -z runs uphill into the pass.
  const heading = Math.atan2(B.px[Math.max(0, end - 4)] - x, B.pz[Math.max(0, end - 4)] - z);
  const cs = Math.cos(heading), sn = Math.sin(heading);
  const point = (u, v) => [x + u * cs + v * sn, z - u * sn + v * cs];
  const ground = (u, v) => B.heightAt(...point(u, v)) - y;
  const rng = makeRng(B.sd + 1939), pass = new Soup(), signal = new Soup();
  const stone = C(0x677171), seam = C(0x434c49), cap = C(0x93978a), moss = C(0x596753);
  const timber = C(0x4d382e), red = C(0x823a30), trim = C(0xb19562);
  const mason = () => ({ l: L_MASON, rough: .62, jit: .02 });
  const wood = () => ({ l: L_WOOD, rough: .74, jit: .02 });
  const blocks = (S, u, v, w, d, lo, hi, rows) => {
    const h = (hi - lo) / rows;
    S.box(w - .065, hi - lo, d - .085, u, (lo + hi) / 2, v, seam, mason());
    const longX = w >= d, len = longX ? w : d;
    for (let row = 0; row < rows; row++) {
      const yy = lo + (row + .5) * h, step = len / Math.max(2, Math.round(len / .6));
      for (let a = -len / 2 - (row % 2) * step * .52; a < len / 2 - .07;) {
        const next = a + step * rng.range(.87, 1.13);
        const l = Math.max(-len / 2, a), r = Math.min(len / 2, next) - .025;
        const t = (l + r) / 2, c = mixC(stone, row < 2 && rng() < .38 ? moss : cap, rng.range(0, .5));
        if (r - l > .065) S.box(longX ? r - l : w, h - .033, longX ? d : r - l,
          u + (longX ? t : 0), yy, v + (longX ? 0 : t), c, mason());
        a = next;
      }
    }
    S.box(w + .11, .11, d + .15, u, hi, v, cap, mason());
  };
  const foot = (u, v, w, d) => Math.min(...[-1, 1].flatMap(a => [-1, 1].map(b => ground(u + a * w / 2, v + b * d / 2)))) - .45;

  for (const side of [-1, 1]) {
    const jamb = side * 2.03, wing = side * 3.43;
    blocks(pass, jamb, -.2, 1.11, 1.54, Math.min(-.30, foot(jamb, -.2, 1.11, 1.54)), 2.66, 8);
    blocks(pass, wing, -.43, 1.83, 1.02, Math.min(-.28, foot(wing, -.43, 1.83, 1.02)), 2.12, 6);
    for (const [v, top, len] of [[-1.45, 2.22, 1.42], [-2.67, 2.52, 1.26], [-3.89, 2.81, 1.32]]) {
      const u = side * (v < -2 ? 3.9 : 4.13), hi = Math.max(top, ground(u, v) + 1.02);
      blocks(pass, u, v, .69, len, foot(u, v, .69, len), hi, 5);
      pass.box(.53, .28, .48, u, hi + .16, v, stone, mason());
    }
    // Corbel the opening above the road, with its timber leaves folded back.
    pass.box(.33, .25, 1.58, side * 1.55, 2.49, -.2, cap, mason());
    pass.box(.49, .22, 1.58, side * 1.48, 2.72, -.2, stone, mason());
    pass.box(.14, 2.15, .87, side * 1.43, 1.05, -.47, red, wood());
    for (const dy of [.52, 1.51]) pass.box(.19, .095, .92, side * 1.43, dy, -.47, timber, wood());
    songLantern(pass, side * 1.94, 2.16, .75);
    const [lx, lz] = point(side * 1.94, .75);
    B.fires.push({ x: lx, y: y + 2.16, z: lz, size: .25, fx: { layers: 0, glow: .36, smoke: 0, embers: 0 } });
  }
  pass.box(5.31, .34, 1.72, 0, 2.92, -.2, cap, mason());
  pass.box(5.0, .15, 1.61, 0, 3.15, -.2, timber, wood());

  const gallery = new Soup();
  for (const side of [-1, 1]) {
    const v = side * .68;
    gallery.box(4.52, .31, .14, 0, 3.42, v, red, wood());
    gallery.box(4.64, .15, .18, 0, 4.02, v, timber, wood());
    for (const u of [-2.18, -1.08, 0, 1.08, 2.18]) gallery.box(.15, .88, .17, u, 3.61, v, red, wood());
    for (const u of [-1.75, -1.49, -.69, -.42, .42, .69, 1.49, 1.75]) gallery.box(.071, .39, .10, u, 3.72, v, trim, wood());
  }
  songEaves(gallery, 4.12, 2.53, .99, .65, [[-1, -1], [1, -1], [1, 1], [-1, 1]]);
  const roof = new Soup().merge(gallery, { p: [0, 0, -.2] });
  pass.box(.86, .25, .09, 0, 2.92, .71, timber, wood());
  for (const u of [-.32, 0, .32]) pass.box(.075, .10, .02, u, 2.92, .765, trim, wood());
  const rear = ground(-1.7, -4.34);
  blocks(pass, -1.7, -4.34, 3.78, .64, foot(-1.7, -4.34, 3.78, .64), rear + 1.35, 5);

  // A steep stone stair connects the inner court with the exposed signal platform.
  const bx = 2.58, bz = -3.66, deck = Math.max(3.36, ground(bx, bz) + 2.11);
  blocks(signal, bx, bz, 2.18, 2.02, foot(bx, bz, 2.18, 2.02), deck, 9);
  const stairs = Math.min(deck - .95, ground(1.01, -1.44) - .12);
  for (let i = 0; i < 8; i++) {
    const v = -1.45 - i * .31, top = lerp(stairs, deck, (i + 1) / 8), bot = Math.min(top - .13, foot(1.04, v, .92, .32));
    signal.box(.92, top - bot, .32, 1.04, (top + bot) / 2, v, i % 2 ? stone : cap, mason());
  }
  for (const u of [1.61, 3.54]) for (const v of [-4.49, -2.81]) signal.box(.28, .49, .28, u, deck + .21, v, cap, mason());
  signal.box(2.07, .32, .16, bx, deck + .17, -4.49, stone, mason());
  signal.box(.17, .32, 1.67, 3.54, deck + .17, bz, stone, mason());
  signal.cyl(.52, .23, bx, deck + .15, bz, cap, { n: 8, l: L_MASON });
  signal.cyl(.37, .35, bx, deck + .40, bz, COL.iron, { n: 8, rt: 1.62, l: L_METAL, rough: .49 });
  signal.cyl(.56, .058, bx, deck + .58, bz, C(0xd76532), { n: 8, emis: .37 });
  const flag = new Soup();
  songFlag(flag, rng, 0, 0, 2.21, true);
  pass.merge(flag, { p: [-3.41, 2.19, -.55], ry: -.19 });

  const put = (S, u, v, kind) => {
    const [cx, cz] = point(u, v);
    B.structs.push({ soup: new Soup().merge(S, { p: [x, y, z], ry: heading, ao: [0, .8, .68] }), cx, cy: y, cz, kind });
  };
  put(pass, 0, -1.5, 'yaoPass');
  put(roof, 0, -.2, 'yaoRoof');
  put(signal, bx, bz, 'beaconTower');
  const [wx, wz] = point(bx, bz);
  addObjectiveDamage(B, x, z, 'stone', [
    { kind: 'yaoRoof', stage: 3, duration: 1.03, pitch: -.61, roll: .32, drop: 3.75 },
    { kind: 'yaoPass', stage: 4, duration: 1.6, pitch: .21, roll: -.27, drop: 3.4 },
    { kind: 'beaconTower', stage: 4, delay: .43, duration: 1.21, pitch: .44, roll: .28, drop: 3.7 },
  ]);
  B.gate = { x, y, z };
  B.beacon = { x: wx, y: y + deck + .7, z: wz };
  const entry = Math.max(0, B.px.findIndex(px => px >= B.lay.cave.x));
  B.cave = { x: B.lay.cave.x, y: B.py[entry], z: B.zc, s: Math.max(.6, (entry - 5) * PATH_STEP) };
}

function dressYaoBattlefield({ B, drop, beside }) {
  const rng = makeRng(B.sd + 3719);
  const wood = C(0x513c30), split = C(0x93754f), hemp = C(0x9c8a69), iron = C(0x5e6668);
  const beam = (S, a, b, r, c = wood) => S.seg(a, b, r, r * .78, c, { n: 5, l: L_WOOD });
  const rag = (S, a, b, c, col) => {
    S.tri(a, b, c, col, L_CLOTH, .91, { sway: .08 });
    S.tri(a, c, b, mulC(col, .83), L_CLOTH, .91, { sway: .08 });
  };
  const leanTo = S => {
    const a = [-.76, .98, -.31], b = [.60, .36, -.44], c = [.81, .11, .48], d = [-.68, .11, .64], fold = [.08, .31, .09];
    beam(S, [-.88, -.21, -.34], a, .065);
    beam(S, [.46, -.19, -.36], b, .061);
    beam(S, a, b, .045);
    beam(S, d, [.52, .12, .68], .057, split);
    rag(S, a, b, fold, C(0x9b876b));
    rag(S, b, c, fold, C(0x84765e));
    rag(S, c, [.13, .17, .37], fold, C(0x74634d));
    rag(S, a, fold, d, C(0x8d7962));
    S.seg(a, d, .023, .020, hemp, { n: 4, l: L_CLOTH });
    PROP.crate(S, .22, -.065, -.13, .36, rng, -.24);
  };
  const screen = S => {
    for (let k = 0; k < 7; k++) {
      const u = (k - 3) * .25, h = rng.range(.25, .69);
      S.rock(rng.range(.16, .26), u, .035, rng.range(-.08, .08), C(0x646960), { d: 0, sq: .52 });
      if (k === 3) continue;
      beam(S, [u, -.23, .04], [u + rng.range(-.18, .12), h, -.07], .057);
      beam(S, [u - .028, h - .13, -.05], [u + .02, h + .08, -.08], .027, split);
    }
    beam(S, [-.86, .34, .018], [.78, .19, .29], .052);
    const A = new Soup();
    beam(A, [0, -.18, 0], [0, 1.21, 0], .042);
    beam(A, [-.28, 1.17, 0], [.27, 1.17, 0], .026);
    clothPanel(A, { x0: -.25, x1: .25, yTop: 1.14, len: .62, z: .02,
      col: C(0x903b31), col2: C(0xb49362), rng, sway: .45, rag: .54 });
    S.merge(A, { p: [-.42, 0, -.12], r: [.13, .12, -.47] });
  };
  const kit = S => {
    const shield = new Soup();
    shield.cyl(.30, .051, 0, .067, 0, iron, { n: 8, rz: .39, l: L_METAL, rough: .47 });
    shield.cyl(.269, .042, 0, .082, 0, C(0x824639), { n: 8, rz: .354, l: L_WOOD });
    shield.cyl(.078, .067, 0, .125, 0, iron, { n: 7, rt: .67, l: L_METAL });
    for (let i = 0; i < 8; i++) {
      const a = i * TAU / 8;
      shield.sph(.023, Math.cos(a) * .238, .106, Math.sin(a) * .31, iron, { w: 5, h: 3, l: L_METAL });
    }
    S.merge(shield, { p: [.35, .018, .14], r: [.11, -.33, .17] });
    beam(S, [-.61, .08, .49], [.38, .11, -.51], .026, split);
    beam(S, [-.42, .05, -.56], [-.62, .13, -.77], .027);
    S.cyl(.15, .10, -.22, .07, .38, iron, { n: 7, rt: .92, l: L_METAL });
    S.cyl(.13, .085, -.22, .16, .38, iron, { n: 7, rt: .59, l: L_METAL });
    rag(S, [-.44, .043, .56], [-.43, .10, .19], [-.67, .037, .51], C(0x7b4137));
  };

  const sites = [[screen, .22, 1.13, 2.05], [leanTo, .37, 1.13, 2.14], [kit, .48, .89, 1.65],
    [screen, .59, 1.13, 2.05], [kit, .69, .89, 1.65], [leanTo, .80, 1.13, 2.14], [kit, .88, .89, 1.65]];
  for (const [build, t, r, d] of sites) {
    const p = beside(B.L * (t - .08), B.L * (t + .08), d, r);
    const ao = [0, .34, .66];
    const placed = p && drop(build, r, { at: p, ry: -p[2] + rng.range(-.44, .44), ao });
    const site = placed || drop(build, r, { roadMin: .15, near: ROAD_HALF + d + 1, maxSlope: .38, ao });
    if (site) (B.battlefield ??= []).push({ x: site[0], z: site[1] });
  }
}


// Stone pitching on the channel side of the raised road. Ground the stones in
// the shoulder and let the ends sink back into the mud by the landing and fields.
function buildFenBank(B) {
  const bank = B.lay.fenBank;
  if (!bank) return;
  const { lo, hi, side } = bank;
  const rng = makeRng(B.seed * 1933 + 69);
  const width = (hi - lo) * PATH_STEP;
  const frame = {};
  const at = (s, off) => {
    pathAt(B, lo * PATH_STEP + s, frame);
    const x = frame.x - frame.tz * side * off, z = frame.z + frame.tx * side * off;
    return { x, z, y: B.heightAt(x, z), angle: -Math.atan2(frame.tz, frame.tx) };
  };
  const free = (p, r) => B.dRoadAt(p.x, p.z) >= ROAD_HALF + r &&
    B.dStrAt(p.x, p.z) > 1.18 + r &&
    B.pads.every(q => dist2(q.x, q.z, p.x, p.z) >= (1.58 + r) ** 2);
  const stone = () => mixC(mixC(COL.stoneD, COL.stoneL, rng.range(.27, .72)), COL.moss, rng.range(.10, .42));
  for (const course of [0, 1]) {
    let s = course ? .32 : .1;
    while (s < width - .22) {
      const run = Math.min(rng.range(.46, .73), width - s - .12);
      const mid = s + run * .5;
      const taper = smooth(.08, .85, mid) * smooth(width - .04, width - .95, mid);
      const p = at(mid, (course ? 1.64 : 1.89) + rng.range(-.06, .07));
      if (free(p, course ? .24 : .32)) {
        const crest = at(mid, ROAD_HALF + .14);
        const cap = lerp(p.y + .10, crest.y + (course ? .17 : -.07), taper);
        const bottom = course ? Math.min(p.y - .08, cap - .21) : Math.min(p.y - .21, cap - .24);
        const S = B.chunkAt(p.x, p.z).soup;
        S.box(run - .045, cap - bottom, course ? .35 : .47, p.x, (cap + bottom) * .5, p.z, stone(), {
          r: [rng.range(-.07, .07), p.angle + rng.range(-.13, .13), rng.range(-.09, .09)], l: L_ROCK, jit: .13,
        });
      }
      s += run;
    }
  }
  // Loose riprap breaks up the bottom course where it meets the wet bank.
  for (let s = .36; s < width; s += rng.range(.39, .84)) {
    const p = at(s, rng.range(2.00, 2.36)), r = rng.range(.13, .24);
    if (!free(p, r)) continue;
    B.chunkAt(p.x, p.z).soup.rock(r, p.x, p.y + r * .14, p.z, stone(), { sq: .68, d: 0 });
  }
}


function makeAshenFord({ px, py, pz, SP, swl, cross, dRoadAt, streamIndexAt, dStrAt }) {
  const distance = (x, z) => Math.hypot(x - cross.x, z - cross.z);
  const depth = .14;
  // Project onto the nearest stream segment so the bed and water share the same grade.
  const waterAt = (x, z) => {
    const i = streamIndexAt(x, z);
    let best = Infinity, y = swl[i];
    for (let j = Math.max(0, i - 1); j < Math.min(i + 1, SP.length - 1); j++) {
      const [ax, az] = SP[j], [bx, bz] = SP[j + 1], dx = bx - ax, dz = bz - az;
      const t = sat(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1));
      const d = dist2(x, z, ax + dx * t, az + dz * t);
      if (d < best) { best = d; y = lerp(swl[j], swl[j + 1], t); }
    }
    return y;
  };
  const taper = (r, ds) => smooth(4.15, 3.2, r) * smooth(2.85, 1.43, ds);
  const profile = (y, x, z, ds, w) => w ? lerp(y, waterAt(x, z) + lerp(-depth, .10, smooth(.73, 1.47, ds)), w) : y;
  for (let i = 0; i < py.length; i++) {
    const x = px[i], z = pz[i], r = distance(x, z);
    if (r < 4.15) { const ds = dStrAt(x, z); py[i] = profile(py[i], x, z, ds, taper(r, ds)); }
  }
  return {
    depth, waterAt,
    floor(y, x, z) {
      const r = distance(x, z);
      if (r >= 4.15) return y;
      const ds = dStrAt(x, z), w = taper(r, ds) * smooth(2.65, 1.67, dRoadAt(x, z));
      return profile(y, x, z, ds, w);
    },
    roadY(y, x, z, hAt) {
      const r = distance(x, z);
      if (r >= 4.15) return y;
      const w = taper(r, dStrAt(x, z));
      return w ? lerp(y, hAt(x, z) + .025, w) : y;
    },
    width(i, w) {
      return lerp(w, 1.02, smooth(2.9, 1.25, Math.abs(i - cross.i - .5) * .5));
    },
  };
}

function dressAshenFord(B, ford) {
  const { x, z } = B.cross;
  B.bridge = B.ford = { x, y: B.heightAt(x, z), z, depth: ford.depth };
  const stones = makeRng(B.seed * 4093 + 317);
  const [ax, az] = B.SP[B.cross.i], [bx, bz] = B.SP[B.cross.i + 1];
  const d = Math.hypot(bx - ax, bz - az) || 1, tx = (bx - ax) / d, tz = (bz - az) / d;
  for (const side of [-1, 1]) for (let k = 0; k < 12; k++) {
    const along = side * stones.range(1.37, 2.31), off = stones.range(-1.43, 1.43);
    const gx = x + tx * along - tz * off, gz = z + tz * along + tx * off;
    if (B.dRoadAt(gx, gz) < 1.34) continue;
    const ds = B.dStrAt(gx, gz), r = stones.range(.08, .245), wet = ds < 1.06;
    const gy = wet ? ford.waterAt(gx, gz) - r * .26 : B.heightAt(gx, gz) + r * .03;
    const col = mixC(COL.stone, COL.stoneL, stones.range(.24, .77));
    B.chunkAt(gx, gz).soup.rock(r, gx, gy, gz, col, { sq: .48, d: 0, r: [.06, stones() * TAU, -.08] });
  }
}


// Each objective keeps its foundations and sheds the named upper sections in order.
function addObjectiveDamage(B, x, z, profile, parts) {
  const y = B.heightAt(x, z), rng = makeRng(B.sd + 6127);
  const stone = profile === 'stone', silk = profile === 'flag' || profile === 'tent';
  const colors = stone ? [COL.stoneD, COL.stoneL] : [C(0x413027), C(0x997450)];
  const rubble = new Soup();
  for (let i = 0; i < (profile === 'flag' ? 15 : 26); i++) {
    const a = rng() * TAU, r = Math.sqrt(rng()) * (stone ? 2.2 : 1.9);
    const gx = x + Math.cos(a) * r, gz = z + Math.sin(a) * r;
    const gy = B.heightAt(gx, gz), size = rng.range(.11, .35);
    const color = mixC(...colors, rng());
    if (stone) rubble.rock(size, gx, gy + size * .36, gz, color, { d: 0, sq: .69 });
    else rubble.box(size * 2.8, size * .48, size * .72, gx, gy + size * .44, gz, color,
      { l: L_WOOD, r: [.16, a, rng.range(-.25, .25)] });
  }
  if (silk) {
    const length = profile === 'flag' ? 2.6 : 1.7;
    const cloth = C(profile === 'flag' ? 0x9b1e25 : 0x9c714e);
    rubble.box(length, .065, .73, x, y + .19, z + .72, cloth, { l: L_CLOTH, r: [.07, .29, -.06] });
    rubble.box(length * .93, .046, .075, x, y + .23, z + 1.02, C(0xc29b56), { l: L_CLOTH, r: [.07, .29, -.06] });
  }
  B.structs.push({ soup: rubble, cx: x, cy: y, cz: z, kind: 'objectiveRubble', hidden: true });
  B.objectiveDamage = { x, y, z, profile, stage: 0, time: 0, since: 0, parts };
}

function updateObjectiveDamage(B, dt, lives, maxLives, phase) {
  const damage = B.objectiveDamage;
  if (!damage || phase === 'rise' || phase === 'crumble') return;
  if (!damage.rubble) {
    const locate = kind => B.pieces.find(piece => piece.kind === kind).mesh;
    damage.rubble = locate('objectiveRubble');
    damage.parts.forEach(part => {
      part.mesh = locate(part.kind);
      part.origin = part.mesh.position.clone();
    });
  }
  const { x, y, z, profile } = damage;
  const remaining = lives / maxLives;
  const stage = phase === 'defeat' ? 4 : remaining <= .28 ? 3 : remaining <= .62 ? 2 : remaining < 1 ? 1 : 0;
  damage.time += dt;
  if (stage > damage.stage) {
    damage.stage = stage;
    damage.since = damage.time;
    const fall = stage === 4;
    fxDust(x, y + (fall ? 1.4 : 1.9), z, fall ? 21 : 6, fall ? 1.08 : .47, { speed: 2.3, up: 1.2 });
    fxEmbers(x, y + 1.55, z, fall ? 15 : 5, .32);
    FX.shake = Math.max(FX.shake, fall ? .67 : .11);
    if (fall) sfx('crumble', x, z, .72);
  }
  const age = damage.time - damage.since;
  damage.rubble.visible = damage.stage === 4 && age >= .8;
  for (const part of damage.parts) {
    if (damage.stage >= part.stage && part.started === undefined) part.started = damage.time;
    const { mesh, origin } = part;
    const mirror = B.mirrored ? -1 : 1;
    const looseness = part.stage === 4 && profile === 'flag' ? .10 : .043;
    if (part.started === undefined) {
      const tremor = Math.sin(age * 26) * Math.exp(-age * 9) * .08;
      mesh.rotation.z = mirror * (Math.max(0, damage.stage - 1) * looseness + (damage.stage ? tremor : 0));
      mesh.position.y = origin.y - (profile !== 'flag' && damage.stage >= 2 ? .09 : 0);
      continue;
    }
    const u = sat((damage.time - part.started - (part.delay || 0)) / part.duration);
    const fall = u * u;
    mesh.rotation.set(part.pitch * fall, .13 * fall * mirror, part.roll * fall * mirror);
    mesh.position.set(origin.x, origin.y - part.drop * fall, origin.z);
    if (u >= .78 && !part.landed) {
      part.landed = true;
      fxDust(origin.x, B.heightAt(origin.x, origin.z) + .27, origin.z, 12, .75, { speed: 3, up: 1.3, life: 1.2 });
      FX.shake = Math.max(FX.shake, .31);
    }
    if (u >= 1) mesh.visible = false;
  }
}


const LT = {
  hemi: null, moon: null, fill: null, beacon: null, spots: [], towers: [], flashes: [], torches: [], env: [], envSrc: [], envK: 0,
  beaconBase: 1500, beaconMul: 1, beaconLevel: 1, bp: new THREE.Vector3(), tick: 0, shadowsAt: -1, beaconGutter: 0, beaconOn: 1, cold: 0, emitters: [], spotTimer: 0,
};
function initLights() {
  const S = R.scene;
  LT.hemi = new THREE.HemisphereLight(0x6d83bd, 0x1c1f2a, 1.15); S.add(LT.hemi);
  const sm = window.matchMedia && matchMedia('(pointer: coarse)').matches ? .75 : 1;
  const moon = LT.moon = new THREE.DirectionalLight(0xa9c0f6, 1.55); moon.castShadow = true; moon.shadow.mapSize.set(2048 * sm, 2048 * sm);
  const sc = moon.shadow.camera; sc.left = -BH * 1.7; sc.right = BH * 1.7; sc.top = BH * 1.7; sc.bottom = -BH * 1.7; sc.near = 5; sc.far = 130; moon.shadow.bias = -0.0005; moon.shadow.normalBias = 0.06;
  S.add(moon); S.add(moon.target);
  LT.fill = new THREE.DirectionalLight(0x4a5f96, 0.3); LT.fill.position.set(30, 14, 34); S.add(LT.fill);
  const b = LT.beacon = new THREE.PointLight(0xff8a3a, 0, 80, 2); b.castShadow = true; b.shadow.mapSize.set(1024 * sm, 1024 * sm);
  b.shadow.camera.near = .5; b.shadow.camera.far = 80; b.shadow.bias = -0.004; b.shadow.normalBias = 0.05; S.add(b);
  for (let i = 0; i < 3; i++) {
    const s = new THREE.SpotLight(0xff9646, 0, 17, 1.12, .85, 2); s.castShadow = true; s.shadow.mapSize.set(1024 * sm, 1024 * sm);
    s.shadow.camera.near = .4; s.shadow.camera.far = 18; s.shadow.bias = -0.0025; s.shadow.normalBias = 0.04;
    s.position.set(0, 4, 0); S.add(s); S.add(s.target); LT.spots.push({ l: s, owner: null, fade: 0, want: null });
  }
  for (let i = 0; i < 12; i++) { const l = new THREE.PointLight(0xff9646, 0, 11, 2); S.add(l); LT.towers.push(l); }
  for (let i = 0; i < 4; i++) { const l = new THREE.PointLight(0xffc070, 0, 22, 2); S.add(l); LT.flashes.push({ l, t: 1, dur: 1, i0: 0 }); }
  for (let i = 0; i < 5; i++) { const l = new THREE.PointLight(0xff9a50, 0, 7, 2); S.add(l); LT.torches.push({ l, owner: null, cur: 0 }); }
  for (let i = 0; i < 3; i++) { const l = new THREE.PointLight(0xff5a1e, 0, 9, 2); S.add(l); LT.env.push(l); }
}
function scheduleShadows(busy) {
  const f = LT.tick = (LT.tick + 1) % 3, all = LT.shadowsAt < 0 || !R.opt; LT.shadowsAt = 0;
  const set = (l, on) => { l.shadow.autoUpdate = false; l.shadow.needsUpdate = (on || all) && l.intensity > 0; };
  set(LT.moon, busy || f === 0);
  if (f === 1 || all) LT.beacon.position.copy(LT.bp);
  set(LT.beacon, f === 1);
  set(LT.spots[0].l, f === 0); set(LT.spots[1].l, f === 2); set(LT.spots[2].l, f === 2);
}
function lightFlash(x, y, z, color, intensity, dur, range = 24) {
  let best = LT.flashes[0];
  for (const f of LT.flashes) { if (f.t >= 1) { best = f; break; } if (f.l.intensity < best.l.intensity) best = f; }
  best.l.position.set(x, y, z); best.l.color.set(color); best.l.distance = range; best.i0 = intensity; best.t = 0; best.dur = dur; best.l.intensity = intensity;
}
function updateLights(dt, t, focusX, focusZ) {
  LT.beaconGutter = Math.max(0, LT.beaconGutter - dt * 1.6);
  const flick = .86 + .1 * n1(t * 6.3, 1) + .06 * n1(t * 17, 2);
  const lvl = LT.beaconLevel * LT.beaconOn * (1 - .55 * LT.beaconGutter * (0.6 + .4 * Math.sin(t * 40)));
  LT.beacon.intensity = LT.beaconBase * LT.beaconMul * (.35 + .65 * lvl) * (lvl > 0.001 ? 1 : 0) * flick * LT.beaconOn;
  if (LT.beaconPos) LT.bp.set(LT.beaconPos.x + n1(t * 5, 3) * .1, LT.beaconPos.y + .5 + n1(t * 4, 4) * .08, LT.beaconPos.z + n1(t * 5, 5) * .1);
  for (const f of LT.flashes) { if (f.t < 1) { f.t += dt / f.dur; const k = Math.max(0, 1 - f.t); f.l.intensity = f.i0 * k * k; } else f.l.intensity = 0; }
  LT.spotTimer -= dt;
  if (LT.spotTimer <= 0) {
    LT.spotTimer = .4;
    const lit = LT.emitters.filter(e => e && e.alive && e.on > .5 && e.spot);
    const key = e => dist2(e.x, e.z, focusX, focusZ) - (e._spot > .2 ? 12 : 0);
    lit.sort((a, b) => key(a) - key(b));
    const want = lit.slice(0, 3);
    for (const s of LT.spots) s.want = (s.owner && want.includes(s.owner)) ? s.owner : null;
    for (const e of want) if (!LT.spots.some(s => s.want === e)) { const s = LT.spots.find(s => !s.want); if (s) s.want = e; }
  }
  for (const e of LT.emitters) if (e) e._spot = 0;
  for (const s of LT.spots) {
    if (s.owner && (!s.owner.alive || s.owner.on < .05)) { if (s.want === s.owner) s.want = null; }
    if (s.owner !== s.want) { s.fade = Math.max(0, s.fade - dt * 4); if (s.fade <= 0) s.owner = s.want; }
    else if (s.owner) s.fade = Math.min(1, s.fade + dt * 3);
    const e = s.owner;
    if (e) {
      e._spot = s.fade;
      s.l.position.set(e.x, e.y + .25, e.z); s.l.target.position.set(e.x + (e.dx || 0) * 1.2, e.y - 3, e.z + (e.dz || 0) * 1.2);
      s.l.color.setRGB(e.r, e.g, e.b); s.l.intensity = e.I * e.on * (e.fl || 1) * s.fade * 1.25;
    } else s.l.intensity = 0;
  }
  for (let i = 0; i < LT.env.length; i++) {
    const l = LT.env[i], e = LT.envSrc[i];
    if (e && LT.envK > .01) { l.position.set(e.x, e.y, e.z); l.color.setHex(e.c); l.distance = e.d; l.intensity = e.I * LT.envK * (e.flick ? .82 + .18 * n1(t * 1.7 + i * 5, i + 11) : 1); } else l.intensity = 0;
  }
  for (let i = 0; i < LT.towers.length; i++) {
    const l = LT.towers[i], e = LT.emitters[i];
    if (e && e.alive) {
      e.fl = .86 + .1 * n1(t * 7 + e.seed, e.seed) + .05 * n1(t * 19 + e.seed, e.seed + 1);
      l.position.set(e.x, e.y, e.z); l.color.setRGB(e.r, e.g, e.b); l.distance = e.range;
      l.intensity = e.I * e.on * e.fl * (1 - .68 * (e._spot || 0));
    } else l.intensity = 0;
  }
}
function updateTorchLights(dt, cands, focusX, focusZ) {
  for (const c of cands) c._ls = c.lI / (1 + dist2(c.lx, c.lz, focusX, focusZ) * .03);
  cands.sort((a, b) => b._ls - a._ls);
  const top = cands.slice(0, 9);
  for (const s of LT.torches) if (s.owner && (!s.owner.alive || !top.includes(s.owner))) s.releasing = true;
  for (let i = 0; i < Math.min(5, top.length); i++) {
    const c = top[i]; if (LT.torches.some(s => s.owner === c)) continue;
    const s = LT.torches.find(s => !s.owner); if (s) { s.owner = c; s.releasing = false; s.cur = 0; }
  }
  for (const s of LT.torches) {
    const o = s.owner;
    if (!o) { s.l.intensity = 0; continue; }
    s.cur = damp(s.cur, s.releasing ? 0 : o.lI, s.releasing ? 20 : 12, dt);
    if (s.releasing && s.cur < .5) { s.owner = null; s.cur = 0; s.l.intensity = 0; continue; }
    if (o.alive) { s.l.position.set(o.lx, o.ly, o.lz); s.l.color.setHex(o.lCol || 0xff9a50); }
    s.l.intensity = s.cur * (.85 + .15 * n1(SH.uTime.value * 9, o.lseed || 0));
  }
}
function collectMistLights() {
  let k = 0; const put = (l, gain) => { if (k >= R.NL) return; R.lightPos[k].copy(l.position); R.lightCol[k].set(l.color.r, l.color.g, l.color.b).multiplyScalar(l.intensity * gain); k++; };
  put(LT.beacon, .05);
  for (const f of LT.flashes) put(f.l, .06);
  const tw = LT.towers.filter(l => l.intensity > 0).sort((a, b) => b.intensity - a.intensity);
  for (const l of tw) put(l, .16);
  for (const l of LT.env) if (l.intensity > 0) put(l, .1);
  for (; k < R.NL; k++) R.lightCol[k].set(0, 0, 0);
}

const SPR_VERT = `
attribute vec3 iPos; attribute vec4 iSize; attribute vec4 iCol; attribute vec4 iMisc;
varying vec2 vUv; varying vec4 vCol; varying vec4 vMisc;
#ifdef LIT
uniform vec3 uLightPos[${12}]; uniform vec3 uLightCol[${12}]; uniform vec3 uAmb;
#endif
void main(){
  vUv = position.xy; vCol = iCol; vMisc = iMisc;
  vec2 q = position.xy; q.y += iSize.w;
  float c = cos(iSize.z), s = sin(iSize.z); q = vec2(q.x * c - q.y * s, q.x * s + q.y * c) * iSize.xy * 0.5;
  #ifdef LIT
  vec3 L = uAmb; for (int i = 0; i < 12; i++) { vec3 d = uLightPos[i] - iPos; L += uLightCol[i] / (dot(d, d) + 3.0); }
  vCol.rgb *= L;
  #endif
  if (iMisc.w > 0.5) { gl_Position = projectionMatrix * viewMatrix * vec4(iPos + vec3(q.x, 0.0, q.y), 1.0); }
  else { vec4 mv = viewMatrix * vec4(iPos, 1.0); mv.xy += q; gl_Position = projectionMatrix * mv; }
}`;
const SPR_NOISE = `
float hash(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }`;
const SPR_FRAG_ADD = `
precision highp float; varying vec2 vUv; varying vec4 vCol; varying vec4 vMisc; uniform float uTime;
${SPR_NOISE}
void main(){
  int type = int(vMisc.x + 0.5); float seed = vMisc.y, age = vMisc.z; vec2 p = vUv; float r = length(p);
  vec3 col = vCol.rgb; float a = 0.0;
  if (type == 0) { a = smoothstep(1.0, 0.0, r); a *= a; }
  else if (type == 1) {
    float y = p.y * 0.5 + 0.5, t = uTime * 1.5 + seed * 17.0;
    float n1 = noise(vec2(p.x * 2.6 + seed * 7.0, y * 3.2 - t * 2.3)), n2 = noise(vec2(p.x * 5.5 - seed * 3.0, y * 6.0 - t * 3.9));
    float x = p.x + (n1 - 0.5) * 0.55 * y;
    float w = mix(0.66, 0.02, pow(y, 0.85));
    float body = 1.0 - smoothstep(w * 0.35, w, abs(x));
    float d = body * (1.08 - y) + (n1 * 0.62 + n2 * 0.38 - 0.5) * (0.28 + 0.6 * y) - smoothstep(0.0, 0.07, 0.07 - y) * 0.6;
    a = smoothstep(0.1, 0.16, d);
    col *= mix(vec3(1.0, 0.24, 0.03), vec3(1.0, 0.56, 0.1), smoothstep(0.26, 0.3, d));
    col = mix(col, vCol.rgb * vec3(1.0, 0.86, 0.42), smoothstep(0.46, 0.52, d));
    col = mix(col, vCol.rgb * vec3(1.15, 1.05, 0.8), smoothstep(0.7, 0.78, d));
  }
  else if (type == 2) { a = pow(max(0.0, 1.0 - r), 2.4); }
  else if (type == 3) {
    float n = noise(p * 2.4 + seed * 13.0 + vec2(0.0, -age * 1.6)) * 0.6 + noise(p * 5.2 - seed * 7.0) * 0.4;
    float d = (1.0 - r) + (n - 0.5) * 0.95 - age * 0.95;
    a = smoothstep(0.02, 0.1, d);
    vec3 hot = mix(vec3(0.9, 0.2, 0.03), vec3(1.0, 0.62, 0.16), smoothstep(0.16, 0.24, d));
    hot = mix(hot, vec3(1.1, 0.95, 0.7), smoothstep(0.42, 0.52, d));
    col *= hot * (1.0 - age * 0.55);
  }
  else if (type == 4) { float R0 = 0.25 + 0.75 * sqrt(age); a = smoothstep(0.14, 0.0, abs(r - R0)) * (1.0 - age) * (1.0 - age); }
  else if (type == 5) { float th = atan(p.y, p.x); a = pow(max(0.0, 1.0 - r), 1.6) * (0.25 + 0.75 * pow(abs(cos(th * 2.5 + seed)), 6.0)) * (1.0 - age); a += pow(max(0.0, 1.0 - r * 2.2), 2.0); }
  else if (type == 6) { a = smoothstep(1.0, 0.0, abs(p.y)) * smoothstep(1.0, 0.3, abs(p.x)); }
  else if (type == 7) {
    float th = atan(p.y, p.x), front = mix(-1.5, 1.5, smoothstep(0.0, 0.55, age));
    float band = smoothstep(0.5, 0.74, r) * smoothstep(1.0, 0.9, r);
    float trail = smoothstep(front - 1.5, front, th) * step(th, front) * step(-1.6, th);
    a = band * trail * (1.0 - smoothstep(0.45, 1.0, age));
  }
  gl_FragColor = vec4(col * a * vCol.a, 1.0);
}`;
const SPR_FRAG_ALPHA = `
precision highp float; varying vec2 vUv; varying vec4 vCol; varying vec4 vMisc; uniform float uTime;
${SPR_NOISE}
void main(){
  float seed = vMisc.y, age = vMisc.z; vec2 p = vUv; float r = length(p);
  float n = noise(p * 1.7 + seed * 9.0 + vec2(0.0, -age * 0.6)) * 0.65 + noise(p * 3.9 + seed * 5.0) * 0.35;
  float a = smoothstep(1.0, 0.25, r + (n - 0.5) * 0.9);
  a = floor(a * 4.0 + 0.5) / 4.0;
  gl_FragColor = vec4(vCol.rgb * (0.7 + 0.5 * n), a * vCol.a);
}`;

class SpriteBatch {
  constructor(cap, lit) {
    this.cap = cap; this.n = 0;
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    this.aPos = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3); this.aSize = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4);
    this.aCol = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); this.aMisc = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4);
    for (const a of [this.aPos, this.aSize, this.aCol, this.aMisc]) a.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('iPos', this.aPos); g.setAttribute('iSize', this.aSize); g.setAttribute('iCol', this.aCol); g.setAttribute('iMisc', this.aMisc);
    const uniforms = { uTime: SH.uTime };
    if (lit) { uniforms.uLightPos = { value: R.lightPos }; uniforms.uLightCol = { value: R.lightCol }; uniforms.uAmb = { value: new THREE.Vector3(.05, .065, .1) }; }
    const m = new THREE.ShaderMaterial({
      vertexShader: SPR_VERT, fragmentShader: lit ? SPR_FRAG_ALPHA : SPR_FRAG_ADD, uniforms, defines: lit ? { LIT: 1 } : {},
      transparent: true, depthWrite: false, depthTest: true,
      blending: lit ? THREE.NormalBlending : THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquation: THREE.AddEquation,
    });
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = lit ? 3 : 4; this.geo = g;
  }
  begin() { this.n = 0; }
  push(x, y, z, w, h, rot, anchor, r, g, b, a, type, seed, age, ground) {
    if (this.n >= this.cap) return; const i = this.n++;
    const P = this.aPos.array, S = this.aSize.array, C = this.aCol.array, M = this.aMisc.array;
    P[i * 3] = x; P[i * 3 + 1] = y; P[i * 3 + 2] = z; S[i * 4] = w; S[i * 4 + 1] = h; S[i * 4 + 2] = rot; S[i * 4 + 3] = anchor;
    C[i * 4] = r; C[i * 4 + 1] = g; C[i * 4 + 2] = b; C[i * 4 + 3] = a; M[i * 4] = type; M[i * 4 + 1] = seed; M[i * 4 + 2] = age; M[i * 4 + 3] = ground;
  }
  end() {
    this.geo.instanceCount = this.n;
    for (const a of [this.aPos, this.aSize, this.aCol, this.aMisc]) { a.clearUpdateRanges(); a.addUpdateRange(0, this.n * a.itemSize); a.needsUpdate = true; }
  }
}

class SegBatch {
  constructor(cap) {
    this.cap = cap; this.n = 0;
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    this.aA = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); this.aB = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); this.aCol = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4);
    for (const a of [this.aA, this.aB, this.aCol]) a.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('iA', this.aA); g.setAttribute('iB', this.aB); g.setAttribute('iCol', this.aCol);
    const m = new THREE.ShaderMaterial({
      vertexShader: `attribute vec4 iA; attribute vec4 iB; attribute vec4 iCol; varying vec4 vCol; varying vec2 vUv;
void main(){ vec4 a = viewMatrix * vec4(iA.xyz, 1.0), b = viewMatrix * vec4(iB.xyz, 1.0); vec2 d = b.xy - a.xy; float l = max(length(d), 1e-4); vec2 nrm = vec2(-d.y, d.x) / l;
  vec4 p = mix(a, b, position.x); p.xy += nrm * position.y * mix(iA.w, iB.w, position.x); vCol = iCol; vUv = position.xy; gl_Position = projectionMatrix * p; }`,
      fragmentShader: `precision highp float; varying vec4 vCol; varying vec2 vUv; void main(){ float a = 1.0 - abs(vUv.y); a = a * a * (3.0 - 2.0 * a); gl_FragColor = vec4(vCol.rgb * vCol.a * (0.35 + 0.65 * a) * step(0.0, a), 1.0); }`,
      transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
    });
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 5; this.geo = g;
  }
  begin() { this.n = 0; }
  push(ax, ay, az, aw, bx, by, bz, bw, r, g, b, a) {
    if (this.n >= this.cap) return; const i = this.n++ * 4;
    const A = this.aA.array, Bq = this.aB.array, C = this.aCol.array;
    A[i] = ax; A[i + 1] = ay; A[i + 2] = az; A[i + 3] = aw; Bq[i] = bx; Bq[i + 1] = by; Bq[i + 2] = bz; Bq[i + 3] = bw; C[i] = r; C[i + 1] = g; C[i + 2] = b; C[i + 3] = a;
  }
  end() { this.geo.instanceCount = this.n; for (const a of [this.aA, this.aB, this.aCol]) { a.clearUpdateRanges(); a.addUpdateRange(0, this.n * 4); a.needsUpdate = true; } }
}

class DecalBatch {
  constructor(cap) {
    this.cap = cap; this.G = 4; this.next = 0; this.slots = [];
    const vps = (this.G + 1) * (this.G + 1), g = new THREE.BufferGeometry();
    this.pos = new THREE.BufferAttribute(new Float32Array(cap * vps * 3), 3); this.uv = new THREE.BufferAttribute(new Float32Array(cap * vps * 2), 2); this.col = new THREE.BufferAttribute(new Float32Array(cap * vps * 4), 4);
    this.pos.setUsage(THREE.DynamicDrawUsage); this.col.setUsage(THREE.DynamicDrawUsage);
    const idx = [];
    for (let s = 0; s < cap; s++) {
      this.slots.push({ life: 0, max: 1, a: 0, seed: 0 });
      for (let j = 0; j <= this.G; j++) for (let i = 0; i <= this.G; i++) { const o = s * vps + j * (this.G + 1) + i; this.uv.array[o * 2] = i / this.G * 2 - 1; this.uv.array[o * 2 + 1] = j / this.G * 2 - 1; }
      for (let j = 0; j < this.G; j++) for (let i = 0; i < this.G; i++) { const a = s * vps + j * (this.G + 1) + i, b = a + 1, c = a + this.G + 2, d = a + this.G + 1; idx.push(a, d, c, a, c, b); }
    }
    g.setAttribute('position', this.pos); g.setAttribute('uv', this.uv); g.setAttribute('aCol', this.col); g.setIndex(idx);
    const m = new THREE.ShaderMaterial({
      vertexShader: 'attribute vec4 aCol; varying vec4 vCol; varying vec2 vUv; void main(){ vCol = aCol; vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `precision highp float; varying vec4 vCol; varying vec2 vUv; ${SPR_NOISE}
void main(){ float r = length(vUv); float sd = floor(vCol.a) ; float al = fract(vCol.a) * 1.02; float n = noise(vUv * 3.0 + sd * 3.7) * 0.6 + noise(vUv * 7.0 + sd) * 0.4;
  float a = smoothstep(1.0, 0.35, r + (n - 0.5) * 0.8); float th = atan(vUv.y, vUv.x); a *= 0.75 + 0.25 * noise(vec2(th * 3.0, sd));
  gl_FragColor = vec4(vCol.rgb, a * al); }`,
      transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4,
    });
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 1; this.vps = vps;
  }
  add(heightAt, x, z, size, r, g, b, alpha, life) {
    const s = this.next; this.next = (this.next + 1) % this.cap; const sl = this.slots[s];
    sl.life = life; sl.max = life; sl.a = alpha; sl.seed = Math.floor(rnd() * 90) + 1; sl.r = r; sl.g = g; sl.b = b;
    const P = this.pos.array, rot = rnd() * TAU, cs = Math.cos(rot), sn = Math.sin(rot);
    for (let j = 0; j <= this.G; j++) for (let i = 0; i <= this.G; i++) {
      const o = (s * this.vps + j * (this.G + 1) + i) * 3, lx = (i / this.G * 2 - 1) * size, lz = (j / this.G * 2 - 1) * size, wx = x + lx * cs - lz * sn, wz = z + lx * sn + lz * cs;
      P[o] = wx; P[o + 1] = heightAt(wx, wz) + .05; P[o + 2] = wz;
    }
    this.pos.needsUpdate = true;
  }
  update(dt) {
    const C = this.col.array;
    for (let s = 0; s < this.cap; s++) {
      const sl = this.slots[s]; if (sl.life <= 0 && sl.dead) continue;
      sl.life -= dt; const k = sl.life <= 0 ? 0 : Math.min(1, sl.life / (sl.max * .25)) * sl.a; sl.dead = sl.life <= 0;
      for (let v = 0; v < this.vps; v++) { const o = (s * this.vps + v) * 4; C[o] = sl.r; C[o + 1] = sl.g; C[o + 2] = sl.b; C[o + 3] = sl.seed + Math.min(.97, k); }
    }
    this.col.needsUpdate = true;
  }
  clear() { for (const sl of this.slots) sl.life = 0; }
}

const FX = {
  add: null, alpha: null, segs: null, decals: null,
  parts: [], smokes: [], flames: [], timed: [], bolts: [], shake: 0, shakeK: 1, shakeX: 0, shakeY: 0, groundAt: () => 0,
};
function initFX() {
  FX.add = new SpriteBatch(2600, false); FX.alpha = new SpriteBatch(700, true); FX.segs = new SegBatch(600); FX.decals = new DecalBatch(40);
  R.scene.add(FX.add.mesh, FX.alpha.mesh, FX.segs.mesh, FX.decals.mesh);
}
function fxPart(x, y, z, vx, vy, vz, life, size, r, g, b, o) {
  if (FX.parts.length > 1700) return;
  FX.parts.push({ x, y, z, vx, vy, vz, life, max: life, size, r, g, b, grav: o && o.grav || 0, drag: o && o.drag || 0, streak: o && o.streak || 0, rise: o && o.rise || 0, bounce: o && o.bounce || 0, seed: rnd() * 100, wob: o && o.wob || 0 });
}
function fxSmoke(x, y, z, vx, vy, vz, life, size, grow, r, g, b, a, o) {
  if (FX.smokes.length > 640) return;
  FX.smokes.push({ x, y, z, vx, vy, vz, life, max: life, size, grow, r, g, b, a, drag: o && o.drag !== undefined ? o.drag : 1.2, seed: rnd() * 100, rise: o && o.rise || 0 });
}
function fxSparks(x, y, z, n, speed, r, g, b, o = {}) {
  for (let i = 0; i < n; i++) {
    const a = rnd() * TAU, e = rr(o.lo === undefined ? .1 : o.lo, o.hi === undefined ? 1.3 : o.hi), s = speed * rr(.4, 1);
    fxPart(x, y, z, Math.cos(a) * Math.cos(e) * s, Math.sin(e) * s, Math.sin(a) * Math.cos(e) * s, rr(.25, .6) * (o.life || 1), o.size || .07, r, g, b, { grav: o.grav === undefined ? 9 : o.grav, drag: .6, streak: 1, bounce: .35 });
  }
}
function fxEmbers(x, y, z, n, spread, r = 1, g = .5, b = .12) {
  for (let i = 0; i < n; i++) fxPart(x + rr(-spread, spread), y + rr(0, spread), z + rr(-spread, spread), rr(-.25, .25), rr(.7, 1.9), rr(-.25, .25), rr(.9, 2.2), rr(.05, .09), r * rr(1.6, 3), g * rr(1.2, 2.4), b * 2, { drag: .3, wob: 1, rise: .25 });
}
function fxDust(x, y, z, n, size, o = {}) {
  const c = o.c || [.34, .3, .27];
  for (let i = 0; i < n; i++) { const a = rnd() * TAU, s = rr(.3, 1) * (o.speed || 1.3); fxSmoke(x + Math.cos(a) * size * .3, y + rr(0, .15), z + Math.sin(a) * size * .3, Math.cos(a) * s, rr(.2, .7) * (o.up || 1), Math.sin(a) * s, rr(.5, 1.1) * (o.life || 1), size * rr(.5, .9), size * 1.2, c[0], c[1], c[2], o.a || .5, { drag: 2.4 }); }
}
function fxTimed(type, x, y, z, w, h, r, g, b, a, life, o = {}) {
  FX.timed.push({ type, x, y, z, w, h, r, g, b, a, life, max: life, rot: o.rot || 0, ground: o.ground ? 1 : 0, grow: o.grow || 0, seed: rnd() * 50, anchor: o.anchor || 0 });
}
function fxExplosion(x, y, z, sc = 1) {
  lightFlash(x, y + 1.1, z, 0xffb060, 520 * sc * sc, .4, 20 + sc * 6);
  fxTimed(3, x, y + .45 * sc, z, 2.6 * sc, 2.6 * sc, 5.0, 4.2, 3.2, 1, .42, { grow: 1.3 });
  fxTimed(5, x, y + .4 * sc, z, 4.2 * sc, 4.2 * sc, 3.5, 2.4, 1.2, 1, .12);
  fxTimed(4, x, y + .08, z, 5.4 * sc, 5.4 * sc, 1.6, 1.0, .5, .55, .4, { ground: true });
  fxSparks(x, y + .2, z, Math.round(22 * sc), 7.5 * sc, 3.2, 1.7, .5, { size: .08 });
  for (let i = 0; i < 9 * sc; i++) { const a = rnd() * TAU, s = rr(.4, 1.6) * sc; fxSmoke(x + Math.cos(a) * .3, y + rr(.2, .7), z + Math.sin(a) * .3, Math.cos(a) * s, rr(.6, 1.7), Math.sin(a) * s, rr(1.6, 3.4), rr(.7, 1.1) * sc, 1.5 * sc, .2, .19, .19, .62, { drag: 1.5, rise: .25 }); }
  fxDust(x, y, z, 6, .9 * sc, { speed: 2.6 });
  FX.shake = Math.min(1.2, FX.shake + .32 * sc);
}
function fxBolt(a, b, life = .22, col = [.55, .8, 1.6], width = .09) {
  FX.bolts.push({ a: a.slice(), b: b.slice(), life, max: life, col, width, seed: Math.floor(rnd() * 1000), re: 0, pts: null });
}
function addFlame(o) {
  const f = Object.assign({ size: 1, r: 1, g: 1, b: 1, embers: 1, glow: 1, on: 1, seed: rnd() * 10, acc: rnd(), layers: 1, alive: true, smoke: 0 }, o);
  FX.flames.push(f); return f;
}
function removeFlame(f) { if (!f) return; f.alive = false; const i = FX.flames.indexOf(f); if (i >= 0) swapRemove(FX.flames, i); }

function updateFX(dt, t) {
  const A = FX.add, AL = FX.alpha, SG = FX.segs, groundAt = FX.groundAt;
  A.begin(); AL.begin(); SG.begin();
  const rx = Math.cos(CAM.yaw), rz = -Math.sin(CAM.yaw), se = Math.sin(CAM.elev), ce = Math.cos(CAM.elev), ux = -se * Math.sin(CAM.yaw), uy = ce, uz = -se * Math.cos(CAM.yaw);
  for (const f of FX.flames) {
    const on = f.on; if (on <= .01) continue;
    const s = f.size * (.9 + .1 * on), fl = .88 + .12 * n1(t * 8 + f.seed * 3, f.seed);
    for (let k = 0; k < f.layers; k++) {
      const kk = k / Math.max(1, f.layers), w = s * (1 - kk * .28) * (.92 + .08 * fl), h = s * (1.55 - kk * .2) * (.75 + .25 * on);
      A.push(f.x + (k ? Math.sin(f.seed * 9 + k * 2.1) * s * .16 : 0), f.y - s * .08, f.z + (k ? Math.cos(f.seed * 5 + k * 1.7) * s * .16 : 0), w, h, 0, 1, f.r * 3.3, f.g * 3.3, f.b * 3.3, on, 1, f.seed + k * 3.7, 0, 0);
    }
    if (f.glow > 0) A.push(f.x, f.y + s * .5, f.z, s * 4.2, s * 4.2, 0, 0, f.r * 1.0, f.g * .5, f.b * .16, .2 * f.glow * on * fl, 2, 0, 0, 0);
    f.acc += dt * (2.2 + 5 * s) * f.embers * on;
    while (f.acc >= 1) {
      f.acc -= 1;
      fxPart(f.x + rr(-.25, .25) * s, f.y + s * rr(.3, 1.1), f.z + rr(-.25, .25) * s, rr(-.3, .3), rr(.8, 2.0) * (0.7 + s * .3), rr(-.3, .3), rr(.8, 2.0) * (.7 + s * .35), rr(.045, .085), f.r * rr(1.8, 3.2), f.g * rr(.7, 1.4), f.b * .25, { drag: .25, wob: 1, rise: .3 });
    }
    if (f.smoke > 0) { f.sacc = (f.sacc || 0) + dt * f.smoke * on; while (f.sacc >= 1) { f.sacc -= 1; fxSmoke(f.x + rr(-.2, .2) * s, f.y + s * 1.3, f.z + rr(-.2, .2) * s, rr(-.15, .15), rr(.9, 1.5), rr(-.15, .15), rr(2.5, 4.5), s * .7, s * 1.6, .16, .15, .16, .22, { drag: .25, rise: .1 }); } }
  }
  const P = FX.parts;
  for (let i = P.length - 1; i >= 0; i--) {
    const p = P[i]; p.life -= dt; if (p.life <= 0) { swapRemove(P, i); continue; }
    p.vy += (p.rise - p.grav) * dt; const dr = Math.exp(-p.drag * dt); p.vx *= dr; p.vy *= dr; p.vz *= dr;
    if (p.wob) { p.vx += n1(t * 1.7 + p.seed, p.seed) * dt * 1.4; p.vz += n1(t * 1.3 + p.seed * 2, p.seed + 3) * dt * 1.4; }
    p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
    if (p.bounce) { const gy = groundAt(p.x, p.z) + .03; if (p.y < gy) { p.y = gy; p.vy = -p.vy * p.bounce; p.vx *= .6; p.vz *= .6; } }
    const k = p.life / p.max, fade = Math.min(1, k * 2.5) * (p.wob ? (.7 + .3 * Math.sin(t * 30 + p.seed)) : 1);
    if (p.streak) {
      const sx = p.vx * rx + p.vz * rz, sy = p.vx * ux + p.vy * uy + p.vz * uz, sp = Math.hypot(sx, sy);
      A.push(p.x, p.y, p.z, p.size * (1 + sp * .22), p.size * .8, Math.atan2(sy, sx), 0, p.r, p.g * (.4 + .6 * k), p.b * k, fade, 6, 0, 0, 0);
    } else A.push(p.x, p.y, p.z, p.size, p.size, 0, 0, p.r, p.g * (.35 + .65 * k), p.b * k, fade, 0, 0, 0, 0);
  }
  const Sm = FX.smokes;
  for (let i = Sm.length - 1; i >= 0; i--) {
    const p = Sm[i]; p.life -= dt; if (p.life <= 0) { swapRemove(Sm, i); continue; }
    const dr = Math.exp(-p.drag * dt); p.vx *= dr; p.vy = p.vy * dr + p.rise * dt; p.vz *= dr;
    p.x += (p.vx + .12) * dt; p.y += p.vy * dt; p.z += (p.vz + .05) * dt;
    const k = 1 - p.life / p.max, sz = p.size + p.grow * (1 - Math.exp(-k * 3));
    AL.push(p.x, p.y, p.z, sz, sz, p.seed, 0, p.r, p.g, p.b, p.a * Math.min(1, k * 8) * (1 - k) * (1 - k * .3), 0, p.seed, k, 0);
  }
  const Tm = FX.timed;
  for (let i = Tm.length - 1; i >= 0; i--) {
    const s = Tm[i]; s.life -= dt; if (s.life <= 0) { swapRemove(Tm, i); continue; }
    const k = 1 - s.life / s.max, g = 1 + s.grow * (1 - Math.exp(-k * 4));
    A.push(s.x, s.y, s.z, s.w * g, s.h * g, s.rot, s.anchor, s.r, s.g, s.b, s.a, s.type, s.seed, k, s.ground);
  }
  const Bo = FX.bolts;
  for (let i = Bo.length - 1; i >= 0; i--) {
    const b = Bo[i]; b.life -= dt; if (b.life <= 0) { swapRemove(Bo, i); continue; }
    b.re -= dt;
    if (!b.pts || b.re <= 0) {
      b.re = .045; const n = Math.max(3, Math.round(Math.hypot(b.b[0] - b.a[0], b.b[1] - b.a[1], b.b[2] - b.a[2]) / .45)), pts = [];
      for (let k = 0; k <= n; k++) { const u = k / n, j = Math.sin(u * PI) * .34; pts.push([lerp(b.a[0], b.b[0], u) + rr(-j, j), lerp(b.a[1], b.b[1], u) + rr(-j, j), lerp(b.a[2], b.b[2], u) + rr(-j, j)]); }
      b.pts = pts; b.fork = rnd() < .7 ? Math.floor(rr(1, n - 1)) : -1; b.fd = [rr(-1, 1), rr(-.2, .8), rr(-1, 1)];
    }
    const k = b.life / b.max, c = b.col, w = b.width * (.5 + .5 * k);
    for (let j = 0; j < b.pts.length - 1; j++) { const p = b.pts[j], q = b.pts[j + 1]; SG.push(p[0], p[1], p[2], w, q[0], q[1], q[2], w, c[0] * 4, c[1] * 4, c[2] * 4, k); SG.push(p[0], p[1], p[2], w * 3.5, q[0], q[1], q[2], w * 3.5, c[0], c[1], c[2], k * .35); }
    if (b.fork > 0) { const p = b.pts[b.fork]; SG.push(p[0], p[1], p[2], w * .7, p[0] + b.fd[0] * .7, p[1] + b.fd[1] * .7, p[2] + b.fd[2] * .7, w * .2, c[0] * 3, c[1] * 3, c[2] * 3, k); }
  }
  FX.decals.update(dt);
  FX.shake = Math.max(0, FX.shake - dt * 2.6);
  const sh = FX.shake * FX.shake * FX.shakeK; FX.shakeX = n1(t * 31, 7) * sh * .22; FX.shakeY = n1(t * 37, 9) * sh * .22;
}
function endFX() { FX.add.end(); FX.alpha.end(); FX.segs.end(); }
function clearFX() { FX.parts.length = 0; FX.smokes.length = 0; FX.timed.length = 0; FX.bolts.length = 0; FX.decals.clear(); }


const WEATHER_GRACE = 15;
const WEATHER_KINDS = ['rain', 'wind', 'snow', 'heat', 'clear'];
const WEATHER_WEIGHTS = {
  spring: [49, 16, 5, 6, 24], summer: [24, 12, 1, 45, 18],
  autumn: [24, 43, 6, 5, 22], winter: [9, 21, 53, 2, 15],
};
const WEATHER_PROFILES = {
  // Particle fields: density, velocity, turbulence, size, color, opacity/twinkle/stretch, height.
  // Look fields: plant sway, fog density, exposure, saturation, and RGB shadow lift offsets.
  rain: { label: '降雨', duration: [16, 29], look: [.32, .54, -.085, -.16, -.003, 0, .011],
    a: [.78, [2.4, -12, 1.3], [.06, .6], [.022, .045], [.51, .70, .93, .32], [.62, 0, 1.18], [-2, 17]],
    b: [.12, [1.6, -7, .9], [.10, .56], [.035, .053], [.53, .7, .91, .31], [.36, 0, .76], [-2, 13]] },
  wind: { label: '大风', duration: [14, 28], look: [1.15, .13, -.025, -.07, .010, .005, -.003],
    a: [.47, [8.1, -.32, 2.8], [.50, 1.85], [.027, .063], [.95, .65, .38, .55], [.56, 0, .72], [-.65, 5.1]],
    b: [.20, [5.3, .11, 2.2], [.78, 1.18], [.038, .087], [.96, .64, .30, .57], [.44, 0, .33], [-.2, 8.4]] },
  snow: { label: '飘雪', duration: [19, 34], look: [.23, .35, .038, -.17, .012, .019, .029],
    a: [.61, [.82, -1.66, .48], [.72, 1.05], [.041, .100], [.89, .98, 1.13, .23], [.76, 0, .11], [-1, 14.5]],
    b: [.26, [1.42, -.82, .75], [.77, .74], [.028, .059], [.68, .82, 1.04, .33], [.57, 0, .25], [-1, 11]] },
  heat: { label: '炎热', duration: [18, 34], look: [-.28, .20, .085, .075, .036, .014, -.011],
    a: [.14, [.48, .33, .24], [.93, 1.45], [.28, .81], [.74, .31, .085, .12], [.085, 0, .45], [-.4, 4.1]],
    b: [.18, [.39, .74, .16], [.68, 1.22], [.032, .065], [1.18, .54, .12, .13], [.39, 1.45, .13], [-.4, 7.5]] },
  clear: { label: '晴朗', duration: [15, 31], look: [-.16, -.44, .030, .045, -.005, -.005, -.005] },
};
const WX = { u: null, ambient: null, layers: [], amount: 50, rng: null, elapsed: 0, until: WEATHER_GRACE, fade: 1, from: null, to: null };

function weatherAmount(value = HASH.weather) {
  const n = value == null || String(value).trim() === '' ? NaN : Number(value);
  return Number.isFinite(n) ? clamp(n, 0, 100) : 50;
}

function initWeather() {
  const N = 2600, g = new THREE.InstancedBufferGeometry(), rng = makeRng(4242), seed = new Float32Array(N * 4);
  for (let i = 0; i < N; i++) { seed[i * 4] = rng(); seed[i * 4 + 1] = rng(); seed[i * 4 + 2] = rng(); seed[i * 4 + 3] = (i + .5) / N; }
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  g.setAttribute('iSeed', new THREE.InstancedBufferAttribute(seed, 4)); g.instanceCount = N;
  WX.ambient = weatherLayer(g, { value: new THREE.Vector3() }, 4, 0);
  WX.u = WX.ambient.u;
  WX.amount = weatherAmount();
  if (WX.amount > 0) WX.layers = [weatherLayer(g, WX.u.uAmb, 5, 41.7), weatherLayer(g, WX.u.uAmb, 5, 97.3)];
}

function weatherLayer(g, ambient, order, phase) {
  const v2 = () => ({ value: new THREE.Vector2() }), v3 = () => ({ value: new THREE.Vector3() }), v4 = () => ({ value: new THREE.Vector4() });
  const u = {
    uTime: SH.uTime, uPhase: { value: phase }, uLightPos: { value: R.lightPos }, uLightCol: { value: R.lightCol }, uAmb: ambient, uFade: { value: 1 }, uN: v2(),
    uVelA: v3(), uVelB: v3(), uSwayA: v2(), uSwayB: v2(), uSizeA: v2(), uSizeB: v2(), uColA: v4(), uColB: v4(), uAlA: v3(), uAlB: v3(), uYA: v2(), uYB: v2(),
  };
  const m = new THREE.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false, depthTest: true, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation,
    vertexShader: `attribute vec4 iSeed; varying vec4 vCol; varying vec2 vUv; varying float vAdd;
uniform float uTime; uniform float uPhase; uniform float uFade; uniform vec3 uLightPos[12]; uniform vec3 uLightCol[12]; uniform vec3 uAmb; uniform vec2 uN;
uniform vec3 uVelA; uniform vec3 uVelB; uniform vec2 uSwayA; uniform vec2 uSwayB; uniform vec2 uSizeA; uniform vec2 uSizeB; uniform vec4 uColA; uniform vec4 uColB; uniform vec3 uAlA; uniform vec3 uAlB; uniform vec2 uYA; uniform vec2 uYB;
void main(){
  if (iSeed.w > uN.x + uN.y) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  float isB = step(iSeed.w, uN.y), t = uTime + uPhase;
  vec3 vel = mix(uVelA, uVelB, isB), al = mix(uAlA, uAlB, isB); vec2 sway = mix(uSwayA, uSwayB, isB), sz = mix(uSizeA, uSizeB, isB), yr = mix(uYA, uYB, isB); vec4 cp = mix(uColA, uColB, isB);
  float r1 = fract(iSeed.w * 91.7 + iSeed.x * 3.1), r2 = fract(iSeed.w * 357.3 + iSeed.z * 5.7), span = max(yr.y - yr.x, 0.01);
  vec3 p = vec3(iSeed.x * 48.0, iSeed.y * span, iSeed.z * 48.0) + vel * t * (0.65 + 0.7 * r1);
  p.x += sin(t * sway.y * (0.6 + r2) + iSeed.y * 40.0) * sway.x; p.z += cos(t * sway.y * (0.5 + r1) + iSeed.x * 40.0) * sway.x; p.y += sin(t * sway.y * 0.7 + r1 * 30.0) * sway.x * 0.3;
  p.x = mod(p.x, 48.0) - 24.0; p.z = mod(p.z, 48.0) - 24.0; p.y = mod(p.y, span) + yr.x;
  float size = mix(sz.x, sz.y, r2);
  vec4 mv = viewMatrix * vec4(p, 1.0);
  vec3 vv = (viewMatrix * vec4(vel, 0.0)).xyz; float vl = length(vv.xy); vec2 dir = vl > 0.0001 ? vv.xy / vl : vec2(0.0, 1.0);
  mv.xy += position.x * vec2(-dir.y, dir.x) * size + position.y * dir * size * (1.0 + al.z * vl);
  gl_Position = projectionMatrix * mv;
  vec3 L = uAmb; for (int i = 0; i < 12; i++) { vec3 d = uLightPos[i] - p; L += uLightCol[i] / (dot(d, d) + 3.0); }
  float tw = al.y > 0.0 ? pow(max(0.0, sin(t * al.y * (0.5 + r1) + r2 * 60.0)), 4.0) : 1.0;
  float ef = smoothstep(24.0, 21.0, max(abs(p.x), abs(p.z))) * smoothstep(yr.x, yr.x + 0.5, p.y) * smoothstep(yr.y, yr.y - 1.2, p.y);
  vCol = vec4(cp.rgb * mix(vec3(1.0), L, cp.a), al.x * tw * ef * uFade); vAdd = 1.0 - cp.a; vUv = position.xy;
}`,
    fragmentShader: `precision highp float; varying vec4 vCol; varying vec2 vUv; varying float vAdd;
void main(){ float a = smoothstep(1.0, 0.25, length(vUv)) * vCol.a; gl_FragColor = vec4(vCol.rgb * a, a * (1.0 - vAdd)); }`,
  });
  const mesh = new THREE.Mesh(g, m); mesh.visible = false; mesh.frustumCulled = false; mesh.renderOrder = order; R.scene.add(mesh);
  return { u, mesh };
}

function setWeatherBoard(B, instant) {
  const w = B.bio.wx, u = WX.u;
  u.uN.value.fromArray(w.n); u.uVelA.value.fromArray(w.velA); u.uVelB.value.fromArray(w.velB); u.uSwayA.value.fromArray(w.swayA); u.uSwayB.value.fromArray(w.swayB);
  u.uSizeA.value.fromArray(w.sizeA); u.uSizeB.value.fromArray(w.sizeB); u.uColA.value.fromArray(w.colA); u.uColB.value.fromArray(w.colB); u.uAlA.value.fromArray(w.alA); u.uAlB.value.fromArray(w.alB); u.uYA.value.fromArray(w.yA); u.uYB.value.fromArray(w.yB);
  WX.fade = instant ? 1 : 0;
  if (!WX.rng) WX.rng = makeRng((B.seed | 0) ^ 0x07CA7E12);
}

function startWeather(at, amount) {
  const variety = .50 * amount * amount, rng = WX.rng;
  const weights = WEATHER_WEIGHTS[selectedSeason()].map((weight, i) =>
    G.B.bio.noRain && WEATHER_KINDS[i] === 'rain' ? 0 : lerp(weight, 20, variety));
  const previous = WX.to ? WEATHER_KINDS.indexOf(WX.to.kind) : -1;
  let roll = rng() * weights.reduce((total, weight, i) => i === previous ? total : total + weight, 0);
  const kind = WEATHER_KINDS.find((_, i) => i !== previous && (roll -= weights[i]) < 0);
  const profile = WEATHER_PROFILES[kind], layer = WX.to ? 1 - WX.to.layer : 0;
  WX.from = WX.to;
  WX.to = { kind, layer, start: at, fade: rng.range(2.1, 4.0), strength: amount * rng.range(.74, 1) };
  WX.until = at + WX.to.fade + rng.range(...profile.duration) * lerp(1.85, .78, amount);
  if (!profile.a) return;
  const u = WX.layers[layer].u, density = Math.sqrt(WX.to.strength);
  const angle = rng.range(-Math.PI, Math.PI), c = Math.cos(angle), s = Math.sin(angle);
  u.uN.value.set(profile.a[0] * density, profile.b[0] * density);
  for (const [tag, p] of [['A', profile.a], ['B', profile.b]]) {
    const [, v, sway, size, color, alpha, height] = p;
    u['uVel' + tag].value.set(v[0] * c - v[2] * s, v[1], v[0] * s + v[2] * c);
    for (const [name, value] of [['Sway', sway], ['Size', size], ['Col', color], ['Al', alpha], ['Y', height]]) u['u' + name + tag].value.fromArray(value);
  }
}

function weatherMix() { return WX.to ? smooth(0, WX.to.fade, WX.elapsed - WX.to.start) : 0; }

function weatherState() {
  const amount = WX.amount, mix = weatherMix(), kind = WX.from && mix < .5 ? WX.from.kind : WX.to?.kind ?? null;
  return { amount, season: selectedSeason(), phase: !amount ? 'off' : !WX.to ? 'grace' : mix < 1 ? 'transition' : 'steady',
    kind, from: mix < 1 ? WX.from?.kind ?? null : null, to: WX.to?.kind ?? null, mix, elapsed: WX.elapsed, remaining: amount ? Math.max(0, WX.until - WX.elapsed) : 0 };
}

function weatherLabel() {
  if (!WX.amount || !WX.to) return '';
  const current = WX.from && weatherMix() < .5 ? WX.from : WX.to;
  return WEATHER_PROFILES[current.kind].label;
}

function updateWeather(dt, look, baseSway) {
  const amount = WX.amount / 100;
  WX.elapsed += dt;
  if (amount) while (WX.until <= WX.elapsed) startWeather(WX.until, amount);
  const mix = weatherMix(), from = WX.from, to = WX.to;
  const ambientMix = from ? 1 : mix;
  WX.fade = Math.min(1, WX.fade + dt * .5);
  WX.u.uFade.value = WX.fade * (1 - .86 * ambientMix * amount);
  WX.ambient.mesh.visible = WX.u.uFade.value > 0;
  if (!to) return;

  const f0 = from ? from.strength * (1 - mix) : 0, f1 = to.strength * mix;
  const a = from ? WEATHER_PROFILES[from.kind] : WEATHER_PROFILES.clear, b = WEATHER_PROFILES[to.kind];
  const layer = WX.layers[to.layer], old = WX.layers[1 - to.layer];
  layer.u.uFade.value = mix * Math.sqrt(to.strength); layer.mesh.visible = !!b.a && mix > 0;
  old.u.uFade.value = from ? (1 - mix) * Math.sqrt(from.strength) : 0; old.mesh.visible = !!a.a && mix < 1;

  // Apply deltas to the already-interpolated biome look, never to gameplay state.
  const delta = i => a.look[i] * f0 + b.look[i] * f1;
  const gust = .86 + .14 * Math.sin(WX.elapsed * 2.13) + .10 * Math.sin(WX.elapsed * 3.67);
  SH.uWind.value = baseSway * (1 + delta(0) * gust);
  R.mats.atmo.uniforms.uMist.value.z = look.mist[2] * (1 + delta(1));
  const comp = R.mats.comp.uniforms;
  R.exposure = look.grade[1] + delta(2);
  comp.uGrade.value.y = look.grade[0] + delta(3);
  comp.uLift.value.set(look.lift[0] + delta(4), look.lift[1] + delta(5), look.lift[2] + delta(6));
}


let RIG_CAPTURE = null;
class PartBatch {
  constructor(build, cap, o = {}) {
    const S = new Soup(); build(S); const geo = S.build();
    this.cap = cap; this.n = 0;
    const m = this.mesh = new THREE.InstancedMesh(geo, MAT.inst, cap);
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3); m.instanceColor.setUsage(THREE.DynamicDrawUsage);
    this.flash = new THREE.InstancedBufferAttribute(new Float32Array(cap), 1); this.flash.setUsage(THREE.DynamicDrawUsage); geo.setAttribute('aFlash', this.flash);
    m.frustumCulled = false; m.castShadow = o.shadow !== false; m.receiveShadow = true; m.count = 0;
    this.rad = o.rad || .1;
    R.scene.add(m); PartBatch.all.push(this);
  }
  put(mat, flash = 0, tint = null) {
    if (RIG_CAPTURE) { RIG_CAPTURE(this, mat, tint); return; }
    if (this.n >= this.cap) return; const i = this.n++;
    mat.toArray(this.mesh.instanceMatrix.array, i * 16);
    const c = this.mesh.instanceColor.array;
    if (tint) { c[i * 3] = tint[0]; c[i * 3 + 1] = tint[1]; c[i * 3 + 2] = tint[2]; } else { c[i * 3] = c[i * 3 + 1] = c[i * 3 + 2] = 1; }
    this.flash.array[i] = flash;
  }
  end() {
    const m = this.mesh; m.count = this.n; m.visible = this.n > 0;
    if (this.n) {
      for (const a of [m.instanceMatrix, m.instanceColor, this.flash]) { a.clearUpdateRanges(); a.addUpdateRange(0, this.n * a.itemSize); a.needsUpdate = true; }
    }
  }
}
PartBatch.all = [];
function beginParts() { for (const b of PartBatch.all) b.n = 0; }
function endParts() { for (const b of PartBatch.all) b.end(); }

const _rq = new THREE.Quaternion(), _re = new THREE.Euler(), _rv = new THREE.Vector3(), _rs = new THREE.Vector3(), _rm = new THREE.Matrix4();
const _M = []; for (let i = 0; i < 28; i++) _M.push(new THREE.Matrix4());
function xf(out, parent, px, py, pz, rx, ry, rz, sx = 1, sy = 1, sz = 1) {
  _rq.setFromEuler(_re.set(rx, ry, rz, 'XYZ')); _rm.compose(_rv.set(px, py, pz), _rq, _rs.set(sx, sy, sz));
  if (parent) out.multiplyMatrices(parent, _rm); else out.copy(_rm); return out;
}

const KIT = {};
function initKits() {
  const iron = COL.iron, rust = mixC(COL.ironL, C(0x7a4a2a), .45);
  const E = KIT.item = {};
  E.sword = new PartBatch(S => { S.box(.035, .13, .035, 0, 0, 0, COL.woodD, {}); S.box(.17, .03, .05, 0, .075, 0, iron, { l: L_METAL }); S.box(.055, .5, .018, 0, .34, 0, rust, { l: L_METAL, rough: .5 }); S.cone(.03, .08, 0, .63, 0, rust, { n: 4, l: L_METAL, rough: .5, rz: .012 }); }, 100, { rad: .05, shadow: false });
  E.blade = new PartBatch(S => { S.box(.04, .13, .04, 0, 0, 0, COL.leather, {}); S.box(.2, .035, .055, 0, .075, 0, COL.brass, { l: L_METAL, rough: .4 }); S.box(.06, .52, .02, 0, .35, 0, mulC(COL.steel, 1.15), { l: L_METAL, rough: .3 }); S.cone(.032, .09, 0, .655, 0, mulC(COL.steel, 1.15), { n: 4, l: L_METAL, rough: .3 }); }, 40, { rad: .05, shadow: false });
  E.torch = new PartBatch(S => { S.box(.04, .42, .04, 0, .1, 0, COL.woodD, { l: L_WOOD }); S.cyl(.06, .1, 0, .34, 0, mulC(COL.black, 3), { n: 6 }); S.cyl(.05, .03, 0, .4, 0, COL.ember, { n: 6, emis: .5, jit: 0 }); }, 80, { rad: .05, shadow: false });
  E.shieldR = new PartBatch(S => { S.cyl(.27, .05, 0, 0, 0, COL.woodD, { n: 8, r: [HPI, 0, 0], l: L_WOOD }); S.add(gTorus(8, .13, 4), { s: .25, p: [0, 0, .01], c: iron, l: L_METAL }); S.sph(.075, 0, 0, .04, COL.ironL, { l: L_METAL, w: 6, h: 4, smooth: false }); for (let a = 0; a < 4; a++) S.box(.03, .42, .012, 0, 0, .03, iron, { l: L_METAL, r: [0, 0, a * PI / 4] }); }, 60, { rad: .2, shadow: false });
  E.shieldH = new PartBatch(S => { const sc = mulC(COL.clothB, 1.6); S.box(.36, .3, .045, 0, .08, 0, sc, { l: L_WOOD, jit: 0 }); S.box(.26, .12, .045, 0, -.12, 0, sc, { l: L_WOOD, jit: 0 }); S.box(.14, .1, .045, 0, -.22, 0, sc, { l: L_WOOD, jit: 0 }); S.box(.07, .5, .05, 0, -.02, .004, mulC(COL.gold, .8), { l: L_METAL, rough: .45, jit: 0 }); S.box(.36, .06, .05, 0, .1, .004, mulC(COL.gold, .8), { l: L_METAL, rough: .45, jit: 0 }); }, 40, { rad: .2, shadow: false });
  E.helm = new PartBatch(S => { S.add(gDome(8, 3), { s: [.18, .175, .195], p: [0, .16, 0], c: iron, l: L_METAL, rough: .5 }); S.box(.035, .13, .03, 0, .15, .185, COL.ironL, { l: L_METAL }); for (const s of [-1, 1]) S.box(.03, .14, .13, s * .165, .1, .03, iron, { l: L_METAL }); S.cone(.03, .16, 0, .4, 0, COL.ironL, { n: 4, l: L_METAL }); }, 60, { rad: .16, shadow: false });
  E.plate = new PartBatch(S => { S.box(.35, .31, .25, 0, .27, 0, iron, { l: L_METAL, rough: .5 }); S.box(.2, .2, .26, 0, .29, .005, COL.ironL, { l: L_METAL, rough: .45 }); for (const s of [-1, 1]) S.sph(.1, s * .21, .44, 0, COL.ironL, { l: L_METAL, w: 6, h: 4, smooth: false, sc: [1, .8, 1.1] }); }, 60, { rad: .2, shadow: false });
  E.bow = new PartBatch(S => { let p = [0, -.36, 0]; for (let i = 1; i <= 6; i++) { const t = i / 6 * 2 - 1, q = [0, t * .36, (1 - t * t) * .12]; S.seg(p, q, .016, .016, COL.woodL, { n: 4, l: L_WOOD }); p = q; } S.seg([0, -.36, 0], [0, .36, 0], .005, .005, COL.bone, { n: 3, jit: 0 }); }, 40, { rad: .1, shadow: false });
  KIT.arrow = new PartBatch(S => { S.box(.022, .022, .5, 0, 0, 0, COL.woodL, { jit: 0 }); S.cone(.035, .09, 0, 0, .29, COL.ember, { n: 4, r: [HPI, 0, 0], emis: .9, jit: 0 }); for (const r of [0, HPI]) S.box(.07, .006, .1, 0, 0, -.2, COL.bone, { r: [0, 0, r], jit: 0 }); }, 120, { shadow: false });
  KIT.shell = new PartBatch(S => { S.sph(.12, 0, 0, 0, mulC(COL.iron, .8), { l: L_METAL, w: 7, h: 5, smooth: false, rough: .5 }); S.box(.04, .04, .04, 0, .12, 0, COL.ember, { emis: 1, jit: 0 }); }, 24, {});
  KIT.coin = new PartBatch(S => { S.cyl(.075, .022, 0, 0, 0, COL.gold, { n: 8, l: L_METAL, rough: .35, emis: .16, jit: 0 }); S.cyl(.05, .026, 0, 0, 0, mulC(COL.gold, 1.3), { n: 8, l: L_METAL, rough: .3, emis: .2, jit: 0 }); }, 160, { shadow: false, rad: .05 });
  KIT.goo = new PartBatch(S => { S.ico(.08, 0, 0, 0, COL.slime, { d: 1, rough: .3, emis: .08 }); }, 200, { shadow: false, rad: .06 });
  KIT.rubble = new PartBatch(S => { S.rock(.14, 0, 0, 0, COL.stone, {}); }, 160, { rad: .1 });
  KIT.plank = new PartBatch(S => { S.box(.12, .6, .05, 0, 0, 0, COL.wood, { l: L_WOOD }); }, 100, { rad: .08 });
}

const SPEC = {
  foot: { hip: .59, pelvisH: .1, torsoH: .46, shX: .23, shY: .4, uArm: .27, lArm: .27, hipX: .09, uLeg: .29, lLeg: .29, stride: .55, lean: .06, stoop: 0, eyeX: 0, eyeY: 0, eyeZ: 0, top: 1.4 },
};
const RIGOUT = { headM: _M[3], handR: new THREE.Vector3(), handL: new THREE.Vector3(), tip: new THREE.Vector3(), torch: new THREE.Vector3() };
function rigHuman(kit, sp, e) {
  const s = e.scale || 1, mv = e.mv, ph = e.ph, fl = e.flash || 0, tint = e.tint || null, fz = e.flinch || 0;
  const sw = Math.sin(ph) * sp.stride * mv, cw = Math.cos(ph);
  let twist = Math.sin(ph) * .12 * mv, lean = sp.lean * mv + sp.stoop, lunge = 0, dip = 0;
  let shR = .25 * sw - .15, elR = -.35, bladeA = .55, shL = -.7 * sw - .1, elL = -.3, rzR = -.1, rzL = .1;
  if (e.shamble) { shR = -1.0 + .12 * Math.sin(ph); elR = -.7; shL = -.75 + .2 * Math.sin(ph + 1); elL = -.5; bladeA = .2; }
  if (e.shield) { shL = -.55; elL = -1.25; rzL = .2; }
  if (e.torch) { shL = -1.25 + .06 * Math.sin(ph * 2); elL = -.5; }
  if (e.heavy) { shR = -.3 + .3 * sw; elR = -.5; bladeA = 1.9; shL = -.2 - .5 * sw; elL = -.6; }
  if (e.claw) { shR = -1.25 + .45 * sw; elR = -.55; shL = -1.25 - .45 * sw; elL = -.55; }
  if (e.staff) { shR = -.75; elR = -.95; bladeA = .12; }
  if (e.cast > 0) { const u = easeInOut(Math.min(1, e.cast * 1.6)); shR = lerp(shR, -2.7, u); elR = lerp(elR, -.25, u); shL = lerp(shL, -2.3, u); elL = lerp(elL, -.4, u); }
  if (e.drum) { const b = Math.sin(e.beat || 0); shR = -.95 - .5 * Math.max(0, b); elR = -1.15; shL = -.95 - .5 * Math.max(0, -b); elL = -1.15; bladeA = .9; }
  let atk = e.atk;
  if (e.bow) {
    const d = e.draw || 0; shL = -HPI + (e.pitch || 0); elL = -.05; rzL = .05; shR = -HPI + (e.pitch || 0) + .1; elR = -.2 - d * 1.9; twist = .2 + d * .25; atk = -1;
  }
  if (atk >= 0) {
    const t = atk;
    if (t < .38) { const u = easeInOut(t / .38); shR = lerp(shR, -3.35, u); elR = lerp(elR, -.95, u); bladeA = lerp(bladeA, -2.95, u); twist = lerp(twist, -.42, u); lean = lerp(lean, -.12, u); }
    else if (t < .52) { const u = easeIn((t - .38) / .14); shR = lerp(-3.35, -.85, u); elR = lerp(-.95, -.12, u); bladeA = lerp(-2.95, 1.75, u); twist = lerp(-.42, .42, u); lean = lerp(-.12, .26, u); lunge = .14 * u; dip = .05 * u; }
    else { const u = easeOut((t - .52) / .48); shR = lerp(-.85, shR, u); elR = lerp(-.12, elR, u); bladeA = lerp(1.75, bladeA, u); twist = lerp(.42, twist, u); lean = lerp(.26, lean, u); lunge = .14 * (1 - u); dip = .05 * (1 - u); }
  }
  const bob = -sp.uLeg * (1 - Math.cos(sw)) - dip + (e.heavy ? Math.abs(Math.sin(ph)) * .035 * mv : Math.abs(Math.sin(ph)) * .02 * mv);
  const M0 = xf(_M[0], null, e.x, e.y, e.z, 0, e.yaw, 0, s, s, s);
  const M1 = xf(_M[1], M0, 0, sp.hip + sp.uLeg * 0 + bob, lunge - fz * .06, lean * .4 - fz * .18, twist * .5, (e.shamble ? Math.sin(ph) * .05 * mv : 0));
  kit.pelvis.put(M1, fl, tint);
  const M2 = xf(_M[2], M1, 0, sp.pelvisH, 0, lean * .6 - fz * .4, twist, 0);
  kit.torso.put(M2, fl, tint);
  const M3 = xf(_M[3], M2, 0, sp.torsoH, 0, -lean * .6 - fz * .35 + (e.shamble ? Math.sin(ph * 2) * .05 : 0), -twist * .8, e.shamble ? Math.sin(ph) * .1 * mv : 0);
  kit.head.put(M3, fl, tint);
  const M4 = xf(_M[4], M2, sp.shX, sp.shY, 0, shL + fz * .5, 0, rzL + fz * .3), M5 = xf(_M[5], M4, 0, -sp.uArm, 0, elL, 0, 0);
  kit.uArm.put(M4, fl, tint); kit.lArm.put(M5, fl, tint);
  const M6 = xf(_M[6], M2, -sp.shX, sp.shY, 0, shR + fz * .4, 0, rzR - fz * .3), M7 = xf(_M[7], M6, 0, -sp.uArm, 0, elR, 0, 0);
  kit.uArm.put(M6, fl, tint); kit.lArm.put(M7, fl, tint);
  RIGOUT.handR.set(0, -sp.lArm, 0).applyMatrix4(M7); RIGOUT.handL.set(0, -sp.lArm, 0).applyMatrix4(M5);
  const I = KIT.item, psiR = shR + elR + fz * .4, psiL = shL + elL + fz * .5;
  if (e.weapon) { const M8 = xf(_M[8], M7, 0, -sp.lArm, 0, bladeA - psiR, 0, 0, e.wScale || 1, e.wScale || 1, e.wScale || 1); e.weapon.put(M8, fl, null); RIGOUT.tip.set(0, .6, 0).applyMatrix4(M8); }
  if (e.shield) { const M9 = xf(_M[9], M5, .04, -sp.lArm * .6, .06, -psiL + .05, .25, 0); e.shield.put(M9, fl, e.shieldTint || null); }
  if (e.torch) { const M9 = xf(_M[9], M5, 0, -sp.lArm, 0, .25 - psiL, 0, 0); I.torch.put(M9, 0, null); RIGOUT.torch.set(0, .46, 0).applyMatrix4(M9); }
  if (e.bow) { const M9 = xf(_M[9], M5, 0, -sp.lArm, 0, HPI + .0, 0, 0); I.bow.put(M9, fl, null); }
  if (e.helm) I.helm.put(M3, fl, null);
  if (e.plate) I.plate.put(M2, fl, null);
  if (e.hood) I.hood.put(M3, fl, null); if (e.robe) I.robe.put(M2, fl, null); if (e.drum) I.drum.put(M2, fl, null); if (e.standard) I.standard.put(M2, 0, null);
  if (e.keg) I.keg.put(M2, fl, null); if (e.wraps) { I.wraps.put(M2, fl, null); I.wrapHead.put(M3, fl, null); } if (e.crown) I.crown.put(M3, fl, null);
  const kL = Math.max(0, cw) * 1.0 * mv, kR = Math.max(0, -cw) * 1.0 * mv;
  const M10 = xf(_M[10], M1, sp.hipX, 0, 0, -sw - kL * .25, 0, 0), M11 = xf(_M[11], M10, 0, -sp.uLeg, 0, kL, 0, 0);
  const M12 = xf(_M[12], M1, -sp.hipX, 0, 0, sw - kR * .25, 0, 0), M13 = xf(_M[13], M12, 0, -sp.uLeg, 0, kR, 0, 0);
  kit.uLeg.put(M10, fl, tint); kit.lLeg.put(M11, fl, tint); kit.uLeg.put(M12, fl, tint); kit.lLeg.put(M13, fl, tint);
  return M3;
}
const DEB = [];
const _dq = new THREE.Quaternion(), _dax = new THREE.Vector3(), _dp = new THREE.Vector3(), _ds = new THREE.Vector3(), _dm = new THREE.Matrix4();
function addDebris(batch, mat, tint, vx, vy, vz, spin, life, o = {}) {
  if (DEB.length > 520) return null;
  const d = { batch, p: new THREE.Vector3(), q: new THREE.Quaternion(), s: new THREE.Vector3(), vx, vy, vz, w: new THREE.Vector3(rr(-1, 1), rr(-1, 1), rr(-1, 1)).normalize(), ws: spin, life, max: life, tint: tint ? tint.slice() : null, rad: o.rad || batch.rad, rest: false, coin: o.coin || 0, bounce: o.bounce === undefined ? .32 : o.bounce, flash: o.flash || 0, goo: o.goo || 0, hold: o.hold || 0 };
  mat.decompose(d.p, d.q, d.s); d.rad *= Math.max(d.s.x, d.s.y); DEB.push(d); return d;
}
function shatter(rigFn, e, impulse, o = {}) {
  const ix = impulse[0], iy = impulse[1], iz = impulse[2], spread = o.spread === undefined ? 1.6 : o.spread;
  RIG_CAPTURE = (batch, mat, tint) => { addDebris(batch, mat, tint, ix + rr(-spread, spread), iy + rr(.4, 2.2) * (o.up || 1), iz + rr(-spread, spread), rr(3, 11), rr(3.2, 5.5) * (o.life || 1), { hold: o.hold ? rr(0, o.hold) : 0 }); };
  try { rigFn(e); } finally { RIG_CAPTURE = null; }
}
function updateDebris(dt, groundAt, onCoin) {
  for (let i = DEB.length - 1; i >= 0; i--) {
    const d = DEB[i]; d.life -= dt;
    if (d.life <= 0) { swapRemove(DEB, i); continue; }
    if (d.hold > 0) { d.hold -= dt; }
    else if (!d.rest) {
      d.vy -= 13 * dt; d.p.x += d.vx * dt; d.p.y += d.vy * dt; d.p.z += d.vz * dt;
      _dq.setFromAxisAngle(d.w, d.ws * dt); d.q.premultiply(_dq);
      const gy = groundAt(d.p.x, d.p.z) + d.rad;
      if (d.p.y < gy) {
        d.p.y = gy;
        if (d.goo) { d.life = 0; continue; }
        if (Math.abs(d.vy) < 1.2) { d.rest = true; d.vy = 0; } else { d.vy = -d.vy * d.bounce; }
        d.vx *= .55; d.vz *= .55; d.ws *= .5;
      }
    } else if (d.life < .9 && !d.coin) { d.p.y -= dt * .22; }
    if (d.coin && d.max - d.life > d.coin) { onCoin(d); swapRemove(DEB, i); continue; }
    let sc = 1; if (!d.coin && d.life < .5) sc = Math.max(.01, d.life / .5);
    _dm.compose(d.p, d.q, _ds.copy(d.s).multiplyScalar(sc));
    d.batch.put(_dm, d.flash, d.tint);
  }
}
function clearDebris() { DEB.length = 0; }


// 敌军血条高度按兵种默认比例给定；守军血条高度需乘以实际模型比例。
const SONG_RIG_TOP = { skel: 1.59, knight: 1.71, rat: 1.29, jinHeavy: 1.88, jinIron: 1.79, giant: 3.48, ogre: 3.48, loushi: 2.48 };
const SONG_DEFENDER_TOP = { militia: 1.58, armored: 1.58, scout: 1.29, heavy: 1.65, beiwei: 1.59 };
const SONG_HUMAN = { ...SPEC.foot, shX: .22, hip: .615, stoop: .025 };
const SONG_BAND = .31;
const SONG_TINT = { knight: [.91, 1.09, 1.18], giant: [1.06, 1.11, 1.18], ogre: [.82, 1.04, 1.08], guard: [.72, .83, .95] };
const songPose = {}, songGuard = { atk: -1, tint: SONG_TINT.guard };
let songKits, songDefenders;

function songBannerStrip(S, band, field, trim, ink) {
  // 旗帜双面都有连续的菱形纹样和分叉下摆。
  const cols = 12, rows = 3;
  const point = (x, y) => [(x / cols - .5) * 1.06, -y * SONG_BAND / rows, 0];
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    const t = band * rows + y, d = Math.abs(x + .5 - cols / 2), dy = Math.abs(t + .5 - 6.5);
    if ((t === 14 && d < 2) || (t === 13 && d < 1)) continue;
    const color = x === 0 || x === cols - 1 || t === 0 || t === 14 ? trim :
      d + dy * .8 < 2.15 ? ink : d + dy * .8 < 3.7 ? trim : field;
    const c = mulC(color, .9 + ((x * 3 + t * 5) % 7) * .033);
    const a = point(x, y), b = point(x + 1, y), p = point(x + 1, y + 1), q = point(x, y + 1);
    S.quad(a, q, p, b, c, L_CLOTH, .87); S.quad(a, b, p, q, c, L_CLOTH, .87);
  }
}

function buildSongKits(friendly = false) {
  const slate = friendly ? C(0x96403a) : JIN_STEEL, lacquer = friendly ? C(0x652827) : JIN_INK;
  const brass = C(friendly ? 0xc49956 : 0x899599), trim = friendly ? SONG_RED : C(0x394851);
  const cloth = friendly ? SONG_RED : C(0x2b353c), leather = C(0x302d2a), skin = C(0xb58b71);
  const iron = { l: L_METAL, rough: .51, jit: .03 }, weave = { l: L_CLOTH, jit: .04 };
  const part = (build, rad, cap = 128, shadow = true) => new PartBatch(build, cap, { rad, shadow });
  const k = { human: {}, horse: {} }, h = k.human, horse = k.horse;
  h.pelvis = part(S => {
    S.box(.306, .16, .224, 0, -.035, 0, cloth, { ...weave });
    for (const x of [-1, 1]) {
      S.box(.114, .255, .262, x * .111, -.088, 0, cloth, { ...weave, r: [0, 0, x * .11] });
      for (let r = 0; r < 3; r++) for (const z of [-1, 1]) S.box(.107, .046, .022, x * (.108 + r * .008), -.029 - r * .06, z * .134, r % 2 ? slate : lacquer, { ...iron });
    }
    S.box(.34, .054, .241, 0, .054, 0, leather, {});
    S.box(.07, .049, .019, 0, .054, .129, brass, { ...iron });
  }, .14);
  h.torso = part(S => {
    S.box(.364, .341, .221, 0, .19, 0, lacquer, { ...iron });
    for (let r = 0; r < 4; r++) for (let i = 0; i < 5; i++) {
      const y = .078 + r * .074, x = (i - 2 + (r % 2 ? .15 : -.15)) * .065;
      for (const z of [-1, 1]) S.box(.061, .059, .027, x, y, z * .119, (i + r) % 3 ? slate : lacquer, { ...iron });
      S.box(.025, .018, .01, x, y + .015, .134, r % 2 ? trim : brass, { ...weave });
    }
    S.box(.376, .066, .224, 0, .374, 0, trim, { ...weave });
    S.cyl(.107, .072, 0, .431, 0, trim, { n: 7, ...weave });
  }, .2);
  h.head = part(S => {
    S.box(.177, .171, .168, 0, .107, .028, skin, { jit: .03 });
    S.box(.158, .052, .173, 0, .032, .021, trim, { ...weave });
    S.add(gDome(8, 3), { s: [.143, .158, .137], p: [0, .176, 0], c: slate, ...iron });
    S.cyl(.151, .03, 0, .176, 0, brass, { n: 8, ...iron });
    S.cyl(.035, .085, 0, .328, 0, trim, { n: 5, ...weave });
    S.box(.136, .109, .037, 0, .104, -.095, leather, { ...weave });
    for (const x of [-1, 1]) {
      S.box(.039, .128, .152, x * .117, .105, -.021, slate, { ...iron, r: [0, 0, x * -.12] });
      S.box(.032, .024, .01, x * .049, .129, .116, COL.black, { jit: 0 });
    }
  }, .14);
  h.uArm = part(S => {
    S.box(.11, .246, .112, 0, -.12, 0, cloth, { ...weave });
    for (let i = 0; i < 3; i++) S.box(.171 - i * .021, .046, .165 - i * .015, 0, -.027 - i * .043, .006, i === 0 ? brass : slate, { ...iron });
  }, .08, 256, false);
  h.lArm = part(S => {
    S.box(.091, .207, .097, 0, -.104, 0, lacquer, { ...iron });
    S.box(.106, .053, .109, 0, -.155, 0, trim, { ...weave });
    S.box(.088, .082, .084, 0, -.245, 0, leather, {});
  }, .07, 256, false);
  h.uLeg = part(S => S.box(.108, .298, .116, 0, -.141, 0, lacquer, { ...weave }), .07, 256, false);
  h.lLeg = part(S => {
    S.box(.101, .248, .103, 0, -.115, 0, leather, {});
    S.box(.108, .093, .039, 0, -.092, .056, slate, { ...iron });
    S.box(.115, .068, .187, 0, -.268, .038, leather, {});
  }, .08, 256, false);

  if (friendly) {
    k.shield = part(S => {
      S.box(.37, .43, .055, 0, .02, 0, SONG_RED, { l: L_WOOD });
      S.box(.27, .12, .055, 0, -.21, 0, SONG_RED, { l: L_WOOD });
      S.box(.05, .41, .025, 0, .018, .038, brass, { l: L_METAL });
      S.box(.34, .055, .025, 0, .12, .038, brass, { l: L_METAL });
    }, .2, 40, false);
  }

  const bay = C(friendly ? 0x695044 : 0x494445), mane = C(0x29292d), blaze = C(0x82726a), tack = C(0x2c2b2e);
  horse.body = part(S => {
    S.ico(.24, 0, 0, -.024, bay, { sc: [.71, .65, 1.61], d: 1 });
    for (const z of [-.225, .19]) S.ico(.143, 0, .004, z, bay, { sc: [1, 1, 1.13], d: 1 });
    S.box(.258, .052, .37, 0, .133, -.055, trim, { ...weave });
    S.box(.223, .062, .267, 0, .178, -.08, tack, {});
    for (const x of [-1, 1]) {
      S.box(.03, .208, .319, x * .145, .043, -.056, trim, { ...weave });
      S.box(.032, .038, .322, x * .146, -.052, -.056, brass, { ...weave });
    }
  }, .26);
  horse.neck = part(S => {
    S.seg([0, -.033, -.007], [0, .258, .127], .133, .078, bay, { n: 7 });
    S.seg([0, .03, -.096], [0, .278, .066], .051, .046, mane, { n: 5 });
  }, .12);
  horse.head = part(S => {
    S.ico(.108, 0, .008, .055, bay, { sc: [.74, .89, 1.27], d: 1 });
    S.ico(.083, 0, -.051, .146, blaze, { sc: [.76, .69, 1.18], d: 1 });
    S.box(.136, .059, .044, 0, -.034, .164, tack, { r: [-.37, 0, 0] });
    for (const x of [-1, 1]) {
      S.cone(.027, .099, x * .057, .113, .01, mane, { n: 5, r: [0, 0, -x * .25] });
      S.box(.015, .02, .023, x * .076, .028, .087, COL.black, { jit: 0 });
    }
  }, .12);
  horse.thigh = part(S => S.seg([0, .025, 0], [0, -.202, 0], .067, .039, bay, { n: 6 }), .07, 512, false);
  horse.shin = part(S => {
    S.seg([0, .013, 0], [0, -.184, 0], .039, .03, mane, { n: 5 });
    S.box(.081, .059, .105, 0, -.188, .01, tack, {});
  }, .06, 512, false);
  horse.tail = part(S => S.seg([0, 0, 0], [0, -.167, -.129], .05, .018, mane, { n: 6 }), .07);

  if (!friendly) {
    k.pole = part(S => {
      S.seg([0, -.6, 0], [0, 2.24, 0], .032, .029, C(0x694a31), { l: L_WOOD, n: 6 });
      S.seg([-.56, 2.05, 0], [.56, 2.05, 0], .024, .024, brass, { ...iron, n: 5 });
      S.ico(.074, 0, 2.22, 0, brass, { ...iron, d: 0, sc: [.73, 1.6, .73] });
      for (const x of [-.55, .55]) S.ico(.047, x, 2.05, 0, brass, { ...iron, d: 0 });
    }, .16, 12);
    k.banner = [
      [JIN_INK, C(0xa4adad), C(0x101a23)],
      [C(0x283843), C(0x8b9aa1), C(0x101e27)],
    ].map(([field, trim, ink]) => Array.from({ length: 5 }, (_, band) =>
      part(S => songBannerStrip(S, band, field, trim, ink), .16, 12)));
  }

  // 按兵种替换整组部件，沿用相同的动作和碎裂逻辑。
  const tunic = friendly ? SONG_RED : C(0x30373b), wornRed = C(0x763c36);
  const wraps = friendly ? C(0x82362e) : C(0x535456), soft = { l: L_CLOTH, rough: .94, jit: .04 };
  const coat = (patch = false) => part(S => {
    S.box(.338, .353, .206, 0, .183, 0, tunic, soft);
    S.box(.34, .052, .213, 0, .042, 0, wraps, soft);
    for (const z of [-1, 1]) {
      S.box(.056, .318, .012, -.012, .205, z * .108, wraps, { ...soft, r: [0, 0, -.45] });
      if (patch) {
        S.box(.149, .117, .014, .067, .231, z * .119, wornRed, { ...soft, r: [0, 0, -.23] });
        S.box(.102, .036, .015, .081, .17, z * .119, C(0x572f2a), { ...soft, r: [0, 0, .11] });
      }
    }
    S.cyl(.099, .073, 0, .402, 0, wraps, { n: 7, ...soft });
  }, .18);
  const cap = (band) => part(S => {
    S.box(.167, .169, .157, 0, .108, .026, skin, { jit: .03 });
    S.box(.167, .165, .088, 0, .133, -.065, leather, soft);
    S.cyl(.108, .042, 0, .197, .014, band, { n: 8, ...soft });
    S.add(gDome(7, 2), { s: [.105, .075, .097], p: [0, .207, .011], c: tunic, ...soft });
    S.box(.046, .107, .022, -.066, .129, -.107, band, { ...soft, r: [0, 0, -.16] });
    for (const x of [-1, 1]) S.box(.026, .017, .01, x * .047, .129, .108, COL.black, { jit: 0 });
  }, .11);
  const light = {
    pelvis: part(S => {
      S.box(.29, .152, .193, 0, -.047, 0, tunic, soft);
      S.box(.315, .043, .212, 0, .041, 0, leather, soft);
      for (const x of [-1, 1]) S.box(.136, .128, .208, x * .079, -.108, 0, wraps, { ...soft, r: [0, 0, x * .1] });
    }, .13),
    torso: coat(!friendly), head: cap(friendly ? SONG_RED : wornRed),
    uArm: part(S => S.box(.107, .245, .104, 0, -.12, 0, tunic, soft), .07, 256, false),
    lArm: part(S => {
      S.box(.091, .207, .091, 0, -.104, 0, tunic, soft);
      S.box(.099, .064, .098, 0, -.173, 0, wraps, soft);
      S.box(.083, .084, .079, 0, -.242, 0, skin, { jit: .02 });
    }, .07, 256, false),
    uLeg: part(S => S.box(.102, .298, .107, 0, -.141, 0, leather, soft), .06, 256, false),
    lLeg: part(S => {
      S.box(.09, .248, .095, 0, -.115, 0, wraps, soft);
      S.box(.108, .068, .172, 0, -.268, .034, leather, soft);
    }, .07, 256, false),
  };
  k.light = light;
  k.torsoArmor = { ...light, torso: h.torso, head: friendly ? light.head : cap(trim) };
  k.scout = { ...light, torso: friendly ? light.torso : coat(), head: part(S => {
    S.box(.166, .169, .157, 0, .108, .026, skin, { jit: .03 });
    S.box(.158, .061, .16, 0, .044, .018, trim, soft);
    S.cyl(.145, .034, 0, .187, .018, trim, { n: 8, ...soft });
    S.add(gDome(8, 2), { s: [.112, .103, .108], p: [0, .196, .012], c: tunic, ...soft });
    for (const x of [-1, 1]) S.box(.027, .017, .01, x * .046, .129, .108, COL.black, { jit: 0 });
  }, .13) };
  k.full = { ...h, uLeg: part(S => {
    S.box(.108, .298, .116, 0, -.141, 0, lacquer, weave);
    for (let i = 0; i < 3; i++) for (const z of [-1, 1]) {
      S.box(.116 - i * .008, .058, .026, 0, -.113 - i * .054, z * .064, i % 2 ? lacquer : slate, iron);
    }
  }, .08, 256, false) };

  // 马铠跟随战马颈部和头部的动作。
  k.barding = {
    body: part(S => {
      for (const x of [-1, 1]) {
        S.box(.078, .257, .61, x * .15, .011, -.029, lacquer, { ...iron, r: [0, 0, x * -.12] });
        for (let row = 0; row < 4; row++) for (let col = 0; col < 7; col++) {
          const z = (col - 3 + (row % 2 ? .15 : -.15)) * .084 - .028;
          S.box(.035, .062, .079, x * (.187 + row * .006), .116 - row * .07, z, (row + col) % 4 ? slate : lacquer, iron);
        }
        S.box(.038, .031, .6, x * .209, -.117, -.026, brass, iron);
      }
      for (const z of [-.313, .263]) S.box(.27, .205, .09, 0, .012, z, slate, { ...iron, r: [z > 0 ? -.19 : .21, 0, 0] });
      S.box(.3, .034, .46, 0, .153, -.053, trim, weave);
    }, .29),
    neck: part(S => {
      for (let i = 0; i < 4; i++) S.box(.265 - i * .031, .082, .199 - i * .014, 0, .022 + i * .056, .052 + i * .026,
        i % 2 ? slate : lacquer, { ...iron, r: [.41, 0, 0] });
      S.seg([0, -.01, .153], [0, .225, .213], .025, .018, brass, { ...iron, n: 5 });
    }, .14),
    head: part(S => {
      S.box(.133, .064, .198, 0, .051, .112, slate, { ...iron, r: [.56, 0, 0] });
      S.box(.041, .031, .173, 0, .081, .114, brass, { ...iron, r: [.56, 0, 0] });
      for (const x of [-1, 1]) S.box(.027, .056, .093, x * .071, -.033, .169, lacquer, iron);
    }, .12),
  };
  if (!friendly) k.loushi = buildLoushiKit(k.full, part);
  return k;
}

function buildLoushiKit(base, part) {
  const bronze = C(0xc59a53), blue = C(0x34576b), steel = C(0x384c59), cloth = C(0x294956);
  const skin = C(0xbd9071), leather = C(0x362723), ivory = C(0xe1cba5);
  const metal = { l: L_METAL, rough: .48 }, weave = { l: L_CLOTH, rough: .92 };
  const human = { ...base, head: part(S => {
    S.box(.18, .177, .172, 0, .11, .027, skin, {});
    S.add(gDome(8, 3), { s: [.157, .18, .147], p: [0, .177, -.002], c: steel, ...metal });
    S.cyl(.16, .035, 0, .177, -.002, bronze, { n: 8, ...metal });
    S.box(.04, .094, .035, 0, .145, .149, bronze, metal);
    for (const side of [-1, 1]) {
      S.box(.047, .142, .145, .127 * side, .107, -.018, steel, { ...metal, r: [0, 0, -.19 * side] });
      S.box(.032, .017, .013, .049 * side, .13, .116, leather, { jit: 0 });
      S.box(.052, .032, .018, .032 * side, .072, .116, leather, { r: [0, 0, .15 * side] });
    }
    S.seg([0, .09, .104], [0, -.009, .09], .063, .024, leather, { n: 5, l: L_CLOTH });
    S.sph(.047, 0, .333, -.025, bronze, { w: 6, h: 4, ...metal });
    S.seg([0, .36, -.03], [0, .48, -.113], .044, .032, blue, { n: 5, ...weave });
    S.seg([0, .48, -.113], [0, .406, -.205], .032, .011, blue, { n: 5, ...weave });
  }, .19, 12) };
  const regalia = part(S => {
    for (const side of [-1, 1]) {
      S.box(.167, .053, .255, side * .151, .376, -.002, steel, { ...metal, r: [0, 0, -.28 * side] });
      S.seg([side * .07, .413, .127], [side * .225, .367, .127], .018, .018, bronze, { n: 4, ...metal });
      S.seg([side * .185, .338, .135], [side * .043, .121, .142], .022, .018, bronze, { n: 4, ...metal });
    }
    S.ico(.073, 0, .254, .145, bronze, { d: 0, sc: [.85, .85, .3], ...metal });
    S.ico(.042, 0, .254, .172, blue, { d: 0, sc: [.85, .85, .32], ...metal });
    S.seg([-.153, .015, -.153], [-.249, .488, -.148], .074, .063, leather, { n: 6, l: L_WOOD });
    for (let j = 0; j < 3; j++) {
      const x = -.274 + j * .031;
      S.seg([x + .062, .391, -.148], [x, .57 + j * .019, -.152], .008, .008, bronze, { n: 4, l: L_WOOD });
      S.box(.023, .074, .022, x, .555 + j * .019, -.151, ivory, weave);
    }
  }, .23, 12);
  const cape = part(S => {
    for (let i = 0; i < 5; i++) {
      const x = (i - 2) * .069;
      S.box(.073, .526 - .022 * Math.abs(i - 2), .027, x, -.235, .017 * (i % 2), mulC(cloth, .87 + (i % 2) * .25), { ...weave, r: [0, 0, .072 * (i - 2)] });
    }
    S.box(.302, .027, .035, 0, -.459, .015, bronze, weave);
  }, .25, 12);
  const bow = part(S => {
    const points = [[0, -.53, -.013], [0, -.445, .014], [0, -.31, .142], [0, -.14, .073], [0, 0, 0],
      [0, .14, .073], [0, .31, .142], [0, .445, .014], [0, .53, -.013]];
    for (let i = 1; i < points.length; i++) {
      S.seg(points[i - 1], points[i], .025, .025, i < 3 || i > 6 ? ivory : bronze, { n: 5, l: L_WOOD });
    }
    S.cyl(.037, .14, 0, 0, 0, leather, { n: 7, l: L_CLOTH });
  }, .17, 12, false);
  const string = part(S => S.seg([0, 0, 0], [0, 1, 0], .008, .008, ivory, { n: 4, jit: 0 }), .05, 24, false);
  return { human, regalia, cape, bow, string };
}

function getSongKits(friendly = false) {
  if (!(friendly ? songDefenders : songKits)) {
    // 首次调用可能来自碎裂采样；生成模型后恢复共享的随机数状态。
    const saved = soupRng; soupRng = makeRng(5201);
    try {
      const kits = buildSongKits(friendly);
      if (friendly) songDefenders = kits; else songKits = kits;
    } finally { soupRng = saved; }
  }
  return friendly ? songDefenders : songKits;
}

function songDefenderTop(f) {
  return (G.B?.bio.song ? SONG_DEFENDER_TOP[f.songRole] : undefined) ?? 1.55;
}

function rigDefender(f) {
  const k = getSongKits(true), role = f.songRole, shield = f.shield;
  if (role === 'scout' || role === 'beiwei') return rigSongMounted(k, f, role === 'beiwei', f.weapon, shield && k.shield);
  const human = role === 'militia' ? k.light : role === 'heavy' ? k.full : k.torsoArmor;
  if (shield) f.shield = k.shield;
  try { return rigHuman(human, SONG_HUMAN, f); } finally { f.shield = shield; }
}

function rigSongMounted(k, e, armored, weapon, shield = null) {
  const loushi = e.loushi, general = loushi && k.loushi;
  const h = k.horse, r = general?.human ?? (armored ? k.full : k.scout), bard = armored ? k.barding : null;
  const horseScale = armored ? 1.14 : 1, riderScale = general ? .72 : armored ? .7 : .58;
  const s = e.scale * horseScale, mv = e.mv, ph = e.ph * (armored ? .94 : 1.15), fl = e.flash, f = e.flinch;
  const surge = e.atk < 0 ? 0 : Math.sin(e.atk * PI);
  const root = xf(_M[0], null, e.x, e.y, e.z, 0, e.yaw, 0, s, s, s);
  const torso = xf(_M[1], root, 0, .42 + .04 * Math.abs(Math.sin(ph)) * mv + .025 * surge, 0, .08 * Math.sin(ph) * mv - f * .13 - surge * .18, 0, 0);
  h.body.put(torso, fl); bard?.body.put(torso, fl);
  const neck = xf(_M[2], torso, 0, .015, .225, -.04 + .11 * Math.sin(ph + .7) * mv - surge * .18, 0, 0);
  h.neck.put(neck, fl); bard?.neck.put(neck, fl);
  const horseHead = xf(_M[3], neck, 0, .276, .129, .15 * Math.sin(ph + 1.4) * mv + surge * .18, .16 * f, 0);
  h.head.put(horseHead, fl); bard?.head.put(horseHead, fl);
  for (let i = 0; i < 4; i++) {
    const x = i % 2 ? 1 : -1, front = i < 2, p = ph + (front === (x > 0) ? PI : 0) + (front ? 0 : .24);
    const bend = Math.max(0, Math.cos(p)) * mv;
    const leg = xf(_M[4], torso, x * .104, -.022, front ? .215 : -.242, (front ? -.05 : .14) + Math.sin(p) * .85 * mv, 0, x * .055);
    h.thigh.put(leg, fl);
    h.shin.put(xf(_M[5], leg, 0, -.19, 0, (front ? .04 : -.12) + (front ? 1.1 : .81) * bend, 0, 0), fl);
  }
  h.tail.put(xf(_M[6], torso, 0, .071, -.361, .15 + .45 * mv, .3 * Math.sin(ph + 1) * mv, 0), fl);
  const rider = xf(_M[7], torso, 0, .188, -.072, (armored ? .08 : .15) + surge * .24 + .08 * f, 0, .036 * Math.sin(ph) * mv,
    riderScale, riderScale, riderScale);
  r.pelvis.put(rider, fl);
  const body = xf(_M[8], rider, 0, .1, 0, 0, 0, 0);
  r.torso.put(body, fl);
  const aim = general ? easeInOut(loushi.pose) : 0;
  const pitch = general ? clamp(loushi.pitch, -.32, .53) : 0;
  const head = xf(_M[9], body, 0, .44, 0, -.11 - .3 * aim * pitch, 0, 0);
  r.head.put(head, fl);
  if (general) {
    general.regalia.put(body, fl);
    general.cape.put(xf(_M[15], body, 0, .372, -.129, .48 + .48 * mv + .13 * Math.sin(G.t * 6.4), 0, .06 * Math.sin(G.t * 4)), fl);
  }
  for (const x of [-1, 1]) {
    const leg = xf(_M[10], rider, x * .16, -.003, 0, -.84, 0, -x * .49);
    r.uLeg.put(leg, fl);
    r.lLeg.put(xf(_M[11], leg, 0, -.28, 0, 1.17, 0, 0), fl);
    const left = x > 0, swing = left ? 0 : surge;
    let lift = left && e.torch ? -1.33 : -.95 - .49 * swing;
    let elbow = -.46 + .11 * Math.sin(ph) * mv - .22 * swing;
    let shoulderRoll = x * .12;
    if (general) {
      lift = lerp(left ? -.59 : lift, (left ? -1.55 : -1.88) - pitch, aim);
      elbow = lerp(elbow, left ? -.08 : -1.57, aim);
      if (!left) shoulderRoll = lerp(shoulderRoll, .41, aim);
    }
    const arm = xf(_M[12], body, x * .2, .39, 0, lift, 0, shoulderRoll);
    const forearm = xf(_M[13], arm, 0, -.26, 0, elbow, 0, 0);
    r.uArm.put(arm, fl); r.lArm.put(forearm, fl);
    const hand = left ? RIGOUT.handL : RIGOUT.handR;
    hand.set(0, -.245, 0).applyMatrix4(forearm);
    if (left && e.torch) {
      const torch = xf(_M[14], forearm, 0, -.245, 0, .25 - lift - elbow, 0, 0, 1.16, 1.16, 1.16);
      KIT.item.torch.put(torch);
      RIGOUT.torch.set(0, .46, 0).applyMatrix4(torch);
    } else if (left && shield) {
      shield.put(xf(_M[14], forearm, .045, -.17, .06, .05 - lift - elbow, .32, 0), fl);
    } else if (!left && weapon && (!general || aim < .2)) {
      const blade = xf(_M[14], forearm, 0, -.245, 0, .65 + swing * .75 - lift - elbow, 0, 0);
      weapon.put(blade, fl);
      RIGOUT.tip.set(0, .6, 0).applyMatrix4(blade);
    }
  }
  if (general) rigLoushiBow(general, e, aim, pitch, s * riderScale);
  return head;
}

function rigLoushiBow(kit, e, aim, pitch, scale) {
  const hand = RIGOUT.handL, draw = e.loushi.target ? aim : 0;
  const grip = xf(_M[15], null, hand.x, hand.y, hand.z, 0, e.yaw, 0, scale, scale, scale);
  const bow = xf(_M[16], grip, 0, 0, 0, lerp(.28, -pitch, aim), 0, -.75 * (1 - aim));
  kit.bow.put(bow, e.flash);
  const pull = -.013 - .44 * draw;
  for (const side of [-1, 1]) {
    const dy = .53 * side, dz = -.013 - pull;
    kit.string.put(xf(_M[17], bow, 0, 0, pull, Math.atan2(dz, dy), 0, 0, 1, Math.hypot(dy, dz), 1));
  }
  if (draw > .4 && !RIG_CAPTURE) {
    KIT.arrow.put(xf(_M[17], bow, 0, 0, .28 + pull, 0, 0, 0));
    const muzzle = RIGOUT.tip.set(0, 0, .55 + pull).applyMatrix4(bow);
    e.loushi.muzzle = { x: muzzle.x, y: muzzle.y, z: muzzle.z };
  }
}

function rigSongLeader(k, e, scale) {
  const cy = Math.cos(e.yaw), sy = Math.sin(e.yaw);
  for (const side of [-1, 1]) {
    const x = side * .61 * scale, z = (side < 0 ? -.45 : -.32) * scale;
    songGuard.x = e.x + x * cy + z * sy; songGuard.z = e.z - x * sy + z * cy;
    songGuard.y = e.y; songGuard.yaw = e.yaw + side * .13;
    songGuard.scale = .84 * scale; songGuard.mv = e.mv; songGuard.ph = e.ph * 2.1 + side * .95;
    songGuard.flash = e.flash; songGuard.flinch = e.flinch; songGuard.shield = KIT.item.shieldR;
    rigHuman(k.human, SONG_HUMAN, songGuard);
  }
  const head = rigHuman(k.human, SONG_HUMAN, songPose);
  const hand = RIGOUT.handL, time = G.t + e.lseed;
  const pole = xf(_M[14], null, hand.x, hand.y, hand.z, .13 + .09 * Math.sin(time * 2.2) + .19 * e.flinch,
    e.yaw + .55 + .18 * Math.sin(time * 1.7), -.11 + .06 * Math.sin(time * 2.5), scale, scale, scale);
  k.pole.put(pole, e.flash);
  const bands = k.banner[e.type === 'giant' ? 0 : 1];
  let prev = pole;
  for (let i = 0; i < bands.length; i++) {
    prev = xf(_M[15 + i], prev, 0, i === 0 ? 2.05 : -SONG_BAND, 0,
      .09 + Math.sin(time * 6.4 - i * .93) * (.17 + i * .065), 0, 0);
    bands[i].put(prev, e.flash);
  }
  return head;
}

function rigSongMonster(e) {
  const k = getSongKits(), type = e.type;
  if (type === 'loushi') return rigSongMounted(k, e, false, KIT.item.sword);
  if (type === 'rat' || type === 'jinIron' || e.def.rig === 'jinIron') {
    return rigSongMounted(k, e, type !== 'rat', KIT.item.sword);
  }
  const variation = e.scale / e.def.scale, leader = type === 'giant' || type === 'ogre';
  const human = type === 'skel' ? k.light : type === 'knight' ? k.torsoArmor : k.full;
  songPose.x = e.x; songPose.y = e.y; songPose.z = e.z; songPose.yaw = e.yaw;
  songPose.scale = leader ? variation * 1.1 : e.scale;
  songPose.mv = e.mv; songPose.ph = e.ph * (leader ? 2.1 : 1);
  songPose.flinch = e.flinch; songPose.flash = e.flash; songPose.atk = e.atk;
  songPose.tint = SONG_TINT[type] || e.tint; songPose.torch = !leader && e.torch;
  songPose.weapon = KIT.item.sword;
  songPose.shield = ['knight', 'jinHeavy', 'hanchang', 'huonu'].includes(type) ? KIT.item.shieldR : null;
  return leader ? rigSongLeader(k, e, variation) : rigHuman(human, SONG_HUMAN, songPose);
}


const SONG_TIMBER = C(0x846043), SONG_BEAM = C(0x573529), SONG_EDGE = C(0xa77a51);
const SONG_ROOF = C(0x505d57), SONG_TRIM = C(0xc49a61);

function songEaves(S, y, W, D, rise, corners) {
  const profile = [[1, 1, 0], [.79, .76, .05], [.51, .4, .36], [.37, .025, 1]];
  const at = (row, face, t) => {
    const [wx, dz, h] = profile[row], [a, b] = corners[face], [c, d] = corners[(face + 1) % 4];
    const tip = row === 0 ? .23 * Math.pow(Math.abs(2 * t - 1), 4) : 0;
    return [lerp(a, c, t) * (W * wx + tip * .34), y + h * rise + tip, lerp(b, d, t) * (D * dz + tip * .34)];
  };
  for (let face = 0; face < 4; face++) {
    const n = face % 2 === 0 ? 8 : 6;
    for (let k = 0; k < n; k++) {
      const t = k / n, u = (k + 1) / n;
      for (let r = 0; r < profile.length - 1; r++) {
        const a = at(r, face, t), b = at(r + 1, face, t), c = at(r + 1, face, u), d = at(r, face, u);
        S.quad(a, b, c, d, mulC(SONG_ROOF, k % 2 ? .88 : 1.07), L_SLATE, .86);
        if (r === 0) {
          const low = p => [p[0], p[1] - .085, p[2]];
          S.quad(a, d, low(d), low(a), SONG_RED, L_WOOD, .92);
          S.quad(low(a), low(d), low(c), low(b), SONG_BEAM, L_WOOD, .94);
        }
      }
    }
    for (let r = 0; r < profile.length - 1; r++) S.seg(at(r, face, 0), at(r + 1, face, 0), .034, .028, SONG_ROOF, { n: 4, l: L_SLATE });
  }
  S.box(W * .83, .095, .14, 0, y + rise + .035, 0, SONG_ROOF, { l: L_SLATE });
  for (const sg of [-1, 1]) S.seg([sg * W * .36, y + rise + .07, 0], [sg * W * .48, y + rise + .18, 0], .052, .022, SONG_RED, { l: L_WOOD, n: 4 });
}

function songPennant(S, x, y, z, w, h) {
  S.box(w + .09, .048, .072, x, y, z, SONG_EDGE, { l: L_WOOD });
  const a = [x - w / 2, y, z], b = [x + w / 2, y, z], c = [x + w * .38, y - h * .62, z + .025], d = [x - w * .38, y - h * .62, z + .025];
  const e = [x, y - h, z + .06];
  S.quad(a, d, c, b, SONG_RED, L_CLOTH, .96, { sway: .3 });
  S.quad(a, b, c, d, SONG_RED, L_CLOTH, .96, { sway: .3 });
  S.tri(d, e, c, SONG_RED, L_CLOTH, .96, { sway: .45 });
  S.tri(c, e, d, SONG_RED, L_CLOTH, .96, { sway: .45 });
}

function songArcherSkin(lvl, piece, mounts, corners, brazier, H, ports) {
  const W = [.81, .92, 1.04][lvl], B = [.22, .56, .9][lvl], E = H + 1.32;
  const fx = -W - .1, fy = H + .16, fz = -W + .06, bs = [.39, .49, .56][lvl];
  piece('base', 0, S => {
    S.box(1.72 + lvl * .14, B, 1.66 + lvl * .1, 0, B / 2, 0, COL.stoneD, { l: L_MASON });
    S.box(1.58 + lvl * .13, .1, 1.53 + lvl * .1, 0, B, 0, COL.stoneL, { l: L_MASON });
    for (const [a, b] of corners) S.box(.28, .19, .28, a * .65, B + .07, b * .61, COL.stone, { l: L_MASON });
    if (lvl) S.box(.6, .14, .31, 0, .07, .95, COL.stone, { l: L_MASON });
  });
  piece('posts', 1, S => {
    for (const [a, b] of corners) {
      const x = a * (W - .17), z = b * (W - .13);
      S.box(.17, E - B, .17, x, (E + B) / 2, z, SONG_BEAM, { l: L_WOOD });
      for (const y of [B + .13, H - .11, E - .11]) S.box(.23, .1, .23, x, y, z, SONG_EDGE, { l: L_WOOD });
      S.box(.39, .09, .34, x, E - .02, z, SONG_RED, { l: L_WOOD });
    }
  });
  piece('braces', 2, S => {
    for (let k = 0; k < 4; k++) {
      const [a, b] = corners[k], [c, d] = corners[(k + 1) % 4];
      const point = (x, z, y) => [x * (W - .17), y, z * (W - .13)];
      S.seg(point(a, b, B + .18), point(c, d, H - .1), .06, .06, SONG_TIMBER, { l: L_WOOD, n: 4 });
      if (lvl) S.seg(point(c, d, B + .18), point(a, b, H - .1), .052, .052, SONG_TIMBER, { l: L_WOOD, n: 4 });
      S.seg(point(a, b, (B + H) / 2), point(c, d, (B + H) / 2), .06, .06, SONG_BEAM, { l: L_WOOD, n: 4 });
    }
    if (lvl === 2) {
      S.box(W * 1.96, .13, W * 1.94, 0, H - .83, 0, SONG_TIMBER, { l: L_WOOD });
      for (const sg of [-1, 1]) S.box(W * 1.99, .12, .08, 0, H - .74, sg * W * .91, SONG_RED, { l: L_WOOD });
    }
  });
  piece('gallery', 3, S => {
    S.box(W * 2.06, .19, W * 2, 0, H + .005, 0, SONG_TIMBER, { l: L_WOOD });
    for (const sg of [-1, 1]) {
      S.box(W * 2.14, .1, .12, 0, H + .13, sg * W, SONG_RED, { l: L_WOOD });
      S.box(.12, .1, W * 2.04, sg * W, H + .13, 0, SONG_RED, { l: L_WOOD });
      for (const u of [-.64, -.32, 0, .32, .64]) {
        S.box(.16, .24, .08, W * u, H + .28, sg * W, SONG_TIMBER, { l: L_WOOD });
        S.box(.08, .24, .16, sg * W, H + .28, W * u, SONG_TIMBER, { l: L_WOOD });
      }
    }
    for (const [x, y, z] of ports) {
      S.box(.2, .65, .2, x, y + .325, z, SONG_TIMBER, { l: L_WOOD });
      S.cyl(.13, .23, x, y + .745, z, SONG_BEAM, { n: 6, l: L_WOOD, rt: .73 });
    }
  });
  piece('shelter', 4, S => {
    songEaves(S, E, W + .3, W + .23, .56 + lvl * .07, corners);
    if (lvl === 2) songEaves(S, E + .57, W * .73, W * .65, .43, corners);
  });
  piece('light', 5, S => {
    S.box(.48, .11, .42, fx + .06, fy - .05, fz, SONG_BEAM, { l: L_WOOD });
    brazier(S, fx, fy, fz, bs);
  });
  piece('pennants', 6, S => {
    for (const sg of lvl ? [-1, 1] : [1]) songPennant(S, sg * W * .74, H + 1.25, W + .1, .25 + lvl * .018, .63 + lvl * .05);
  });
  if (lvl) piece('side pennants', 7, S => {
    const T = new Soup();
    songPennant(T, 0, H + 1.24, 0, .28, .75);
    for (const sg of [-1, 1]) S.merge(T, { p: [sg * (W + .11), 0, -W * .62], ry: sg * HPI });
  });
  mounts.crossbow = true;
  mounts.flame = [fx, fy + bs * .73, fz]; mounts.flameSize = bs;
  mounts.top = E + (lvl === 2 ? 1.18 : .74 + lvl * .07);
}

function songBombardSkin(lvl, piece, mounts, corners, brazier, H) {
  const W = [1.25, 1.37, 1.51][lvl], D = [1.03, 1.14, 1.24][lvl];
  const deck = .45 + lvl * .16, fx = -W * .85, fy = deck + .02, fz = D * .69, bs = .33 + lvl * .04;
  piece('footing', 0, S => {
    S.box(W * 2 + .18, .18, D * 2 + .15, 0, .09, 0, COL.stoneD, { l: L_MASON });
    for (const [a, b] of corners) S.box(.43, .16, .4, a * W * .87, .16, b * D * .86, COL.stone, { l: L_MASON });
  });
  piece('timber apron', 1, S => {
    S.box(W * 2, deck - .17, D * 2, 0, (deck + .17) / 2, 0, SONG_TIMBER, { l: L_WOOD });
    for (const sg of [-1, 1]) {
      for (let y = .27; y < deck; y += .18) {
        S.box(W * 2.02, .115, .12, 0, y, sg * D, SONG_EDGE, { l: L_WOOD });
        S.box(.12, .115, D * 2.02, sg * W, y, 0, SONG_BEAM, { l: L_WOOD });
      }
      S.box(.73, .13, .42, 0, .11, sg * (D + .13), SONG_TIMBER, { l: L_WOOD });
    }
  });
  if (lvl) piece('wings', 2, S => {
    for (const sg of [-1, 1]) {
      S.box(.36, .22, D * 1.55, sg * (W - .13), deck + .1, 0, SONG_BEAM, { l: L_WOOD });
      S.box(.46, .09, D * 1.65, sg * (W - .13), deck + .24, 0, SONG_EDGE, { l: L_WOOD });
      if (lvl === 2) S.box(.3, .27, D * 1.13, sg * (W - .13), deck + .35, -.06, SONG_RED, { l: L_WOOD });
    }
  });
  if (lvl) piece('markings', 3, S => {
    for (const sg of [-1, 1]) songPennant(S, sg * W * .65, deck + .21, D + .075, .33, .32 + .13 * lvl);
  });
  piece('raised deck', 4, S => {
    for (let k = -2; k <= 2; k++) {
      const y = lerp(deck + .15, H + .08, 1 - Math.abs(k) * .24), w = .91 - Math.abs(k) * .17;
      S.box(w * 2, y - deck, .35, 0, (y + deck) / 2, k * .31, k % 2 ? SONG_EDGE : SONG_TIMBER, { l: L_WOOD });
    }
    S.box(1.49, .13, 1.07, 0, H + .085, .05, SONG_BEAM, { l: L_WOOD });
  });
  piece('rails', 5, S => {
    for (const [a, b] of corners) {
      S.box(.17, .4 + lvl * .06, .17, a * (W - .1), deck + .12, b * (D - .09), SONG_BEAM, { l: L_WOOD });
      S.box(.22, .1, .22, a * (W - .1), deck + .34 + lvl * .03, b * (D - .09), SONG_EDGE, { l: L_WOOD });
    }
    for (const sg of [-1, 1]) S.box(.12, .11, D * 1.7, sg * (W - .1), deck + .26, 0, SONG_RED, { l: L_WOOD });
  });
  piece('stone bins', 6, S => {
    for (const sg of lvl ? [-1, 1] : [1]) {
      const x = sg * W * .68, z = -.63;
      S.box(.6, .16, .52, x, deck + .075, z, SONG_BEAM, { l: L_WOOD });
      for (const j of [-1, 1]) S.box(.63, .12, .08, x, deck + .19, z + j * .24, SONG_EDGE, { l: L_WOOD });
      for (const [dx, dz, s] of [[-.15, -.07, .125], [.12, -.1, .14], [.04, .115, .15]]) S.rock(s + lvl * .013, x + dx, deck + .23, z + dz, COL.stoneL, { d: 0, sq: .85 });
      if (lvl === 2) S.rock(.16, x - .07, deck + .4, z, COL.stone, { d: 0, sq: .88 });
    }
  });
  piece('light', 7, S => {
    brazier(S, fx, fy, fz, bs);
    if (lvl === 2) brazier(S, -fx, fy, fz, bs);
  });
  mounts.thrower = true;
  mounts.flame = [fx, fy + bs * .73, fz]; mounts.flameSize = bs;
  mounts.flame2 = lvl === 2 ? [-fx, fy + bs * .73, fz] : null;
  mounts.top = H + 1.14;
}

function songBarricadeSkin(lvl, piece, mounts) {
  const ribs = [[-.62, .62], [-.84, 0, .84], [-1.05, -.35, .35, 1.05]][lvl];
  const w = [1.68, 2.08, 2.53][lvl], crown = [1.28, 1.46, 1.58][lvl];
  const wood = { l: L_WOOD, n: 4 }, hewn = { l: L_WOOD, n: 5 };
  piece('low footing', 0, S => {
    S.box(w + .23, .13, 1.38 + .13 * lvl, 0, .065, 0, COL.stoneD, { l: L_MASON });
    for (const z of [-.48, .43]) S.box(w, .14, .24, 0, .15, z, SONG_BEAM, { l: L_WOOD });
    if (lvl === 2) for (const x of [-.94, .94]) for (const z of [-.51, .49]) {
      S.rock(.23, x, .14, z, COL.stone, { d: 0, sq: .8 });
    }
  });
  piece('crossed silhouettes', 1, S => {
    for (let i = 0; i < ribs.length; i++) {
      const x = ribs[i], y = crown - .07 * (i % 2);
      S.seg([x - .065, .18, -.54], [x + .05, y - .2, .45], .114, .077, SONG_TIMBER, hewn);
      S.seg([x + .05, y - .2, .45], [x + .076, y, .65], .077, .021, SONG_EDGE, hewn);
      S.seg([x + .065, .18, .53], [x - .07, y - .29, -.37], .111, .076, SONG_BEAM, hewn);
      S.seg([x - .07, y - .29, -.37], [x - .084, y - .12, -.56], .076, .025, SONG_TIMBER, hewn);
    }
  });
  piece('weathered boards', 2, S => {
    S.box(w, .16 + .024 * lvl, .2, 0, .56 + .05 * lvl, .02, SONG_EDGE, { l: L_WOOD });
    if (lvl > 0) S.box(w + .035, .22, .12, 0, .39, .39, SONG_TIMBER, { l: L_WOOD });
    if (lvl === 2) for (const sg of [-1, 1]) {
      S.seg([sg * .93, .17, -.63], [sg * .51, .68, -.17], .075, .052, SONG_BEAM, wood);
    }
  });
  piece('cloth and ties', 3, S => {
    for (const x of ribs) for (const dy of [-.04, .01, .06]) {
      S.box(.24, .027, .24, x, .65 + .055 * lvl + dy, .02, COL.rope, { l: L_WOOD, jit: 0 });
    }
    if (lvl > 0) songPennant(S, 0, .66 + .05 * lvl, .48, lvl === 2 ? .51 : .33, .29 + .08 * lvl);
    else S.box(.18, .18, .028, -.62, .57, .13, SONG_RED, { l: L_WOOD });
  });
  mounts.top = crown + .06;
}

function songCrossbowGeo(lvl) {
  const S = new Soup(), w = .34 + lvl * .02;
  S.box(.15, .14, .69, 0, 0, -.035, SONG_TIMBER, { l: L_WOOD });
  S.box(.09, .03, .55, 0, .064, .025, SONG_EDGE, { l: L_WOOD });
  S.box(.22, .16, .15, 0, -.015, -.24, SONG_BEAM, { l: L_WOOD });
  for (const j of [-1, 1]) {
    const a = [0, .04, .22], b = [j * w * .6, .045, .19], c = [j * w, .065, .035];
    S.seg(a, b, .057, .045, SONG_EDGE, { l: L_WOOD, n: 4 });
    S.seg(b, c, .045, .023, SONG_EDGE, { l: L_WOOD, n: 4 });
    S.seg(c, [0, .071, -.16], .012, .012, COL.rope, { n: 4 });
    S.box(.07, .06, .08, j * .107, .046, .192, SONG_TRIM, { l: L_WOOD });
  }
  return S.build();
}

function songThrowerGeo(base, arm, L, lvl) {
  const w = .47 + lvl * .055;
  base.cyl(w, .13, 0, .065, 0, SONG_BEAM, { n: 8, l: L_WOOD });
  for (const sg of [-1, 1]) {
    const x = sg * w * .69;
    base.box(.2, .13, 1.13, x, .1, -.02, SONG_TIMBER, { l: L_WOOD });
    base.seg([x, .12, -.54], [x, .43, 0], .088, .078, SONG_EDGE, { n: 4, l: L_WOOD });
    base.seg([x, .12, .53], [x, .43, 0], .088, .078, SONG_EDGE, { n: 4, l: L_WOOD });
    base.cyl(.137, .12, x + sg * .05, .4, 0, SONG_BEAM, { r: [0, 0, HPI], n: 8, l: L_WOOD });
  }
  base.box(w * 1.66, .12, .16, 0, .4, 0, SONG_TIMBER, { l: L_WOOD });
  const cupZ = L - .2, cupR = .21 + lvl * .022;
  arm.seg([0, 0, -.56], [0, 0, cupZ], .105, .058, SONG_EDGE, { n: 4, l: L_WOOD });
  arm.box(.29 + lvl * .03, .27, .27, 0, -.025, -.48, SONG_BEAM, { l: L_WOOD });
  arm.box(.31 + lvl * .03, .1, .16, 0, -.035, -.48, SONG_RED, { l: L_WOOD });
  arm.cyl(cupR, .09, 0, .035, cupZ, SONG_BEAM, { n: 8, l: L_WOOD, rt: 1.15 });
  arm.cyl(cupR * 1.12, .06, 0, .093, cupZ, SONG_EDGE, { n: 8, l: L_WOOD });
  const stone = new Soup();
  stone.rock(cupR * .85, 0, .11, cupZ, COL.stoneL, { d: 1, sq: .9 });
  return stone.build();
}

const StructureConstruction = (() => {
  function scaffoldGeo(w, h) {
    const S = new Soup(), c = mulC(COL.woodL, .9), c2 = COL.wood;
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) S.seg([a * w, 0, b * w], [a * w, h, b * w], .04, .035, c, { l: L_WOOD, n: 4 });
    for (let y = .9; y < h; y += 1.05) for (let k = 0; k < 4; k++) { const q = [[-1, -1], [1, -1], [1, 1], [-1, 1]], [a, b] = q[k], [cc, d] = q[(k + 1) % 4]; S.seg([a * w, y, b * w], [cc * w, y, d * w], .03, .03, c2, { l: L_WOOD, n: 4 }); if (k & 1) S.seg([a * w, y - .9, b * w], [cc * w, y, d * w], .022, .022, c, { l: L_WOOD, n: 3 }); }
    S.box(w * 1.2, .05, .34, 0, Math.min(h - .2, 1.95), w + .12, c2, { l: L_WOOD }); S.box(.34, .05, w * 1.2, -w - .12, Math.min(h - .25, .95), 0, c, { l: L_WOOD });
    return S.build();
  }

  function mesh(soup) {
    const model = new THREE.Mesh(soup.build(), MAT.world);
    model.castShadow = model.receiveShadow = true;
    return model;
  }

  function parts(parent, blueprints, start, gap, makeMesh = mesh) {
    return blueprints.map(({ soup, y = 0 }, i) => {
      const model = makeMesh(soup);
      model.visible = false;
      parent.add(model);
      return { mesh: model, y, t0: start + i * gap, landed: false, soup };
    });
  }

  function scaffold(parent, width, height, castShadow = true) {
    const model = new THREE.Mesh(scaffoldGeo(width, height), MAT.world);
    model.castShadow = castShadow;
    model.scale.y = .01;
    parent.add(model);
    return model;
  }

  function dispose(model) {
    if (!model) return;
    model.removeFromParent();
    model.traverse(node => node.geometry?.dispose());
  }

  const drop = progress => 1 - sat(progress) ** 2;

  function update(scaffold, parts, time, end, origin, dropTime = .24, dropHeight = 2.2) {
    if (scaffold) scaffold.scale.y = Math.max(.01, easeOutBack(time / .3) * (1 - smooth(end - .25, end, time)));
    for (const p of parts) {
      const u = (time - p.t0) / dropTime;
      if (u < 0) continue;
      p.mesh.visible = true;
      p.mesh.position.y = p.y + dropHeight * drop(u);
      const settle = sat((u - 1) / .5);
      p.mesh.scale.y = 1 - .1 * Math.sin(settle * PI) * (1 - settle);
      if (u >= 1 && !p.landed) {
        p.landed = true;
        fxDust(origin.x + rr(-.5, .5), origin.y + p.y + .18, origin.z + rr(-.5, .5), 4, .67, { speed: 1.4 });
        sfx('hammer', origin.x, origin.z, .55);
      }
    }
  }

  return { mesh, parts, scaffold, update, dispose, drop };
})();


const G = {
  B: null, t: 0, gold: 0, lives: 20, maxLives: 20, wave: 0, slain: 0, level: 0, run: 1,
  towers: [], mons: [], men: [], arrows: [], shells: [], stuck: [], hbars: [], phase: 'play',
};
const TOWER = {
  archer: { name: '箭塔', short: '弓箭手', icon: 'archer', cost: [70, 90, 140], range: [6.2, 6.8, 7.4], dmg: [9, 11, 14], rate: [.85, .78, .7], n: [1, 2, 3], air: true, ground: true, light: [80, 105, 140], desc: ['快速发射火焰箭。', '可攻击飞行敌人。'] },
  bombard: { name: '火炮', short: '火炮', icon: 'bombard', cost: [120, 130, 190], range: [7.4, 8.0, 8.6], minRange: 2.3, dmg: [36, 60, 98], splash: [1.55, 1.8, 2.1], rate: [2.9, 2.7, 2.5], air: false, ground: true, light: [50, 62, 80], desc: ['炮弹飞行缓慢，落地爆炸。', '仅攻击地面敌人。'] },
  spire: { name: '风暴尖塔', short: '尖塔', icon: 'spire', cost: [110, 120, 180], range: [5.5, 6.0, 6.5], dmg: [17, 25, 35], jumps: [3, 4, 6], rate: [2.3, 2.1, 1.9], slow: [.36, .42, .48], slowT: [1.3, 1.5, 1.7], air: true, ground: true, light: [16, 20, 26], desc: ['连锁闪电可使敌人减速。', '可攻击飞行敌人。'] },
  guard: { name: '卫兵哨所', short: '卫兵', icon: 'guard', cost: [80, 90, 150], range: [3.4, 3.7, 4.0], n: [2, 3, 3], hp: [62, 90, 135], dmg: [7, 10, 15], rate: [7, 6, 5], air: false, ground: true, light: [55, 70, 90], desc: ['派出步兵拦截敌人，', '在道路上近身作战。'] },
};
const TOWER_KINDS = ['archer', 'bombard', 'spire', 'guard'];
const SONG_BARRICADE = {
  cost: TOWER.spire.cost, range: [3.5, 4, 4.5], dmg: [5, 8, 11], cap: [2, 3, 4], rate: [1.6, 1.45, 1.3],
  slow: [.30, .37, .44], slowT: [1.05, 1.15, 1.25], air: false, ground: true, light: [0, 0, 0],
};
function towerDefinition(kind) { return kind === 'spire' && G.B?.bio?.song === true ? SONG_BARRICADE : TOWER[kind]; }

function blueprint(kind, lvl) {
  const pieces = [], mounts = {};
  const piece = (id, order, fn) => {
    const S = new Soup(); fn(S); if (!S.verts) return; let minY = 1e9; for (let i = 1; i < S.P.length; i += 3) minY = Math.min(minY, S.P[i]);
    for (let i = 1; i < S.P.length; i += 3) S.P[i] -= minY; pieces.push({ id, order, y: minY, soup: S });
  };
  const w = COL.wood, wd = COL.woodD, wl = COL.woodL, st = COL.stone, sdk = COL.stoneD, sl = COL.stoneL, iron = COL.iron, rng = soupRng;
  const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  const brazier = (S, x, y, z, bs) => {
    for (let k = 0; k < 3; k++) { const a = k * TAU / 3 + .5; S.seg([x + Math.cos(a) * bs * .42, y, z + Math.sin(a) * bs * .42], [x + Math.cos(a) * bs * .2, y + bs * .5, z + Math.sin(a) * bs * .2], .028, .028, iron, { l: L_METAL, n: 4 }); }
    S.cyl(bs * .3, bs * .22, x, y + bs * .56, z, iron, { n: 8, l: L_METAL, rt: 1.5, rough: .6 });
    S.cyl(bs * .4, .04, x, y + bs * .68, z, COL.ember, { n: 8, emis: .55, jit: 0 });
  };
  if (kind === 'archer') {
    const bH = [.25, 1.0, 1.9][lvl], H = [2.0, 2.7, 3.35][lvl], W = [.75, .85, .93][lvl], bs = [.5, .62, .8][lvl];
    mounts.archers = [[[.12, H + .1, .28]], [[-.3, H + .1, .42], [.42, H + .1, .1]], [[-.35, H + .1, .5], [.5, H + .1, .3], [.25, H + .1, -.4]]][lvl];
    songArcherSkin(lvl, piece, mounts, corners, brazier, H, mounts.archers);
    return { pieces, mounts };
  } else if (kind === 'bombard') {
    const Rr = [1.0, 1.08, 1.15][lvl], H = [1.1, 1.5, 1.9][lvl];
    mounts.gun = [0, H + .15, .05]; mounts.gunLen = [.95, 1.12, 1.25][lvl]; mounts.gunR = [.15, .18, .215][lvl];
    songBombardSkin(lvl, piece, mounts, corners, brazier, H);
    return { pieces, mounts };
  } else if (kind === 'spire') {
    songBarricadeSkin(lvl, piece, mounts);
    return { pieces, mounts };
  } else {
    const W = [1.5, 1.7, 1.9][lvl], D = [1.3, 1.4, 1.5][lvl], wh = [1.05, 1.25, 1.5][lvl], stoneWalls = lvl === 2;
    piece('floor', 0, S => { S.box(W + .5, .16, D + .7, 0, .08, .1, sdk, { l: L_MASON }); S.box(.7, .1, .4, 0, .05, D / 2 + .55, st, { l: L_MASON }); });
    piece('walls', 1, S => {
      const wc = stoneWalls ? st : G.B?.bio.song ? C(0x83372d) : C(0x8f8468), wlay = stoneWalls ? L_MASON : L_PLAIN;
      if (lvl === 1) S.box(W + .04, .5, D + .04, 0, .41, 0, st, { l: L_MASON });
      S.box(W, wh, D, 0, .16 + wh / 2, 0, wc, { l: wlay, jit: .03 });
      if (!stoneWalls) { for (const [a, b] of corners) S.box(.12, wh + .04, .12, a * W / 2, .16 + wh / 2, b * D / 2, wd, { l: L_WOOD }); for (const sg of [-1, 1]) { S.box(W, .1, .08, 0, .16 + wh * .55, sg * D / 2, wd, { l: L_WOOD }); S.seg([sg * W * .5, .2, D / 2 + .01], [sg * W * .22, .16 + wh, D / 2 + .01], .04, .04, wd, { l: L_WOOD, n: 4 }); } S.box(.08, .1, D, W / 2, .16 + wh * .55, 0, wd, { l: L_WOOD }); S.box(.08, .1, D, -W / 2, .16 + wh * .55, 0, wd, { l: L_WOOD }); }
      S.box(.5, .82, .12, 0, .57, D / 2, COL.black, { jit: 0 }); S.box(.66, .1, .16, 0, 1.02, D / 2 + .02, wd, { l: L_WOOD }); for (const sg of [-1, 1]) S.box(.09, .86, .16, sg * .29, .59, D / 2 + .02, wd, { l: L_WOOD });
      S.box(.24, .24, .08, W * .32, .16 + wh * .62, D / 2 + .01, COL.black, { jit: 0 }); S.box(.08, .3, .3, W / 2 + .01, .16 + wh * .6, 0, COL.black, { jit: 0 });
    });
    piece('roof', 2, S => {
      const rl = lvl === 0 ? L_THATCH : L_SLATE, rc = lvl === 0 ? COL.thatch : COL.slate, y0 = .16 + wh, rh = [.75, .85, .9][lvl], sl2 = Math.atan2(rh, D / 2 + .2), len = Math.hypot(rh, D / 2 + .2) + .12;
      for (const sg of [-1, 1]) S.box(W + .36, .09, len, 0, y0 + rh / 2 - .02, sg * (D / 4 + .1), rc, { l: rl, r: [sg * sl2, 0, 0] });
      for (const sg of [-1, 1]) { const T = [[sg * W / 2, y0, -D / 2], [sg * W / 2, y0, D / 2], [sg * W / 2, y0 + rh, 0]]; const gc = stoneWalls ? st : C(0x8f8468); if (sg > 0) S.tri(T[0], T[2], T[1], gc, stoneWalls ? L_MASON : L_PLAIN, .95); else S.tri(T[0], T[1], T[2], gc, stoneWalls ? L_MASON : L_PLAIN, .95); }
      S.box(W + .44, .1, .14, 0, y0 + rh + .02, 0, wd, { l: L_WOOD });
      S.box(.26, .5, .26, -W * .3, y0 + rh * .7 + .1, -D * .2, sdk, { l: L_MASON });
    });
    piece('rack', 3, S => { const x = -W / 2 - .28; S.box(.06, .7, .06, x, .5, -.3, wd, { l: L_WOOD }); S.box(.06, .7, .06, x, .5, .3, wd, { l: L_WOOD }); S.box(.05, .05, .7, x, .78, 0, w, { l: L_WOOD }); for (const z of [-.2, 0, .2]) { S.seg([x + .06, .12, z], [x - .04, 1.5, z], .018, .018, wl, { l: L_WOOD, n: 4 }); S.cone(.035, .14, x - .045, 1.56, z, COL.steel, { n: 4, l: L_METAL }); } if (lvl >= 1) { S.cyl(.2, .04, W / 2 + .03, .75, -.25, (G.B?.bio.song ? SONG_RED : COL.clothB), { n: 8, r: [0, 0, HPI], l: L_WOOD }); } });
    if (lvl === 2) piece('turret', 4, S => { const x = W / 2 - .2, z = -D / 2 + .2, th = 2.7; S.box(.8, th, .8, x, th / 2 + .16, z, st, { l: L_MASON }); S.box(.94, .16, .94, x, th + .2, z, sl, { l: L_MASON }); for (const [a, b] of corners) S.box(.24, .26, .24, x + a * .35, th + .4, z + b * .35, mixC(sdk, sl, rng()), { l: L_MASON }); S.box(.1, .4, .06, x, th * .7, z + .41, COL.black, { jit: 0 }); });
    const fx = W / 2 + .12, fz = D / 2 + .5, bs = [.34, .46, .6][lvl];
    piece('fire', 5, S => { if (lvl === 0) { S.seg([fx, 0, fz], [fx, 1.05, fz], .04, .035, wd, { l: L_WOOD, n: 4 }); S.cyl(.07, .12, fx, 1.1, fz, iron, { n: 6, l: L_METAL, rt: 1.4 }); } else brazier(S, fx, .08, fz, bs + .1); });
    piece('flag', 6, S => { const x = lvl === 2 ? W / 2 - .2 : -W / 2 + .1, z = lvl === 2 ? -D / 2 + .2 : -D / 2 + .1, y0 = lvl === 2 ? 3.1 : .2, y1 = lvl === 2 ? 4.5 : 2.9; S.seg([x, y0, z], [x, y1, z], .04, .028, wd, { l: L_WOOD, n: 4 }); const T = new Soup(); clothPanel(T, { x0: 0, x1: .7, yTop: 0, len: .46, z: 0, col: (G.B?.bio.song ? SONG_RED : COL.clothB), col2: mulC(COL.gold, .6), rng, nx: 4, ny: 3, rag: .2, sway: 1.1 }); S.merge(T, { p: [x + .03, y1 - .06, z], ao: null }); });
    mounts.flame = lvl === 0 ? [fx, 1.2, fz] : [fx, .08 + (bs + .1) * .72, fz]; mounts.flameSize = bs; mounts.door = [0, 0, D / 2 + .45]; mounts.top = lvl === 2 ? 3.4 : 2.2;
  }
  pieces.sort((a, b) => a.order - b.order);
  return { pieces, mounts };
}

let TOWER_STUN = false;
function findTarget(x, z, range, air, ground, minRange = 0) {
  if (G.phase !== 'play' || TOWER_STUN) return null;
  let best = null, bp = -1; const r2 = range * range, m2 = minRange * minRange;
  for (const m of G.mons) {
    if (m.dead || m.hp <= 0 || !m.vis) continue; if (m.fly ? !air : !ground) continue;
    const d = dist2(x, z, m.x, m.z); if (d > r2 || d < m2) continue;
    const sc = m.prog + (m.fly ? 2 : 0) + (m.def.boss ? -.0 : 0); if (sc > bp) { bp = sc; best = m; }
  }
  return best;
}
function aimPoint(m, dt, out) {
  if (m.fly) { out.x = m.x + m.vx * dt; out.y = m.y; out.z = m.z + m.vz * dt; return out; }
  const B = G.B, adv = (m.blocked || m.heroBlock || m.loushi?.locked || m.officer?.locked) ? 0 : m.spdNow * dt, s2 = Math.min(B.L - .1, m.s + adv);
  monsterPathAt(B, m, out, s2); out.x += -out.tz * m.lat; out.z += out.tx * m.lat; out.y += m.hitH; return out;
}

const _tv = new THREE.Vector3(), _tq = new THREE.Quaternion(), _tm = new THREE.Matrix4(), _tz = new THREE.Vector3(0, 0, 1), _ts = new THREE.Vector3(1, 1, 1), _ap = { x: 0, y: 0, z: 0, tx: 0, tz: 0 };

class Tower {
  constructor(pad, kind, idx) {
    this.pad = pad; this.kind = kind; this.idx = idx; this.lvl = 0; this.def = towerDefinition(kind);
    this.x = pad.x; this.y = pad.y; this.z = pad.z; this.yaw = pad.face; this.cs = Math.cos(this.yaw); this.sn = Math.sin(this.yaw);
    this.spent = this.def.cost[0]; this.state = 'build'; this.bt = 0; this.cool = rr(.2, .8); this.kills = 0; this.dealt = 0; this.alive = true; this.recent = 0;
    this.group = new THREE.Group(); this.group.position.set(this.x, this.y, this.z); this.group.rotation.y = this.yaw; R.scene.add(this.group);
    this.pieces = []; this.staticMesh = null; this.scaf = null; this.flame = null; this.flame2 = null; this.archers = []; this.men = []; this.respawn = 0;
    this.em = { x: this.x, y: this.y + 3, z: this.z, r: 1, g: .56, b: .26, I: 0, range: 13, on: 0, alive: true, seed: rnd() * 50, spot: kind !== 'spire', dx: this.sn, dz: this.cs, fl: 1, _spot: 0 };
    LT.emitters[idx] = this.em; pad.tower = this;
    this.gunYaw = 0; this.recoil = 0; this.charge = 0; this.spin = rnd() * 6; this.hover = 0; this.appear = 0;
    this.begin();
  }
  get range() { return this.def.range[this.lvl]; }
  w(l, out) { out.x = this.x + l[0] * this.cs + l[2] * this.sn; out.y = this.y + l[1]; out.z = this.z - l[0] * this.sn + l[2] * this.cs; return out; }
  begin() {
    const bp = blueprint(this.kind, this.lvl); this.bp = bp; this.mounts = bp.mounts; this.bt = 0; this.state = this.lvl ? 'upgrade' : 'build';
    this.clearModel(true);
    const n = bp.pieces.length, gap = Math.min(.2, 1.45 / n);
    this.pieces = StructureConstruction.parts(this.group, bp.pieces, .32, gap);
    this.tEnd = .32 + n * gap + .3;
    this.scaf = StructureConstruction.scaffold(this.group, 1.25, Math.min(4.4, bp.mounts.top + .3));
    fxDust(this.x, this.y + .1, this.z, 7, 1.0, { speed: 1.6 });
    sfx('hammer', this.x, this.z, .8, .3);
  }
  clearModel(keepLights) {
    for (const p of this.pieces) { StructureConstruction.dispose(p.mesh); } this.pieces.length = 0;
    for (const k of ['staticMesh', 'scaf', 'carriage', 'crystal']) if (this[k]) { this.group.remove(this[k]); this[k].traverse(o => { if (o.geometry) o.geometry.dispose(); }); this[k] = null; }
    if (this.crossbows) {
      this.group.remove(this.crossbows); this.crossbows.children[0].geometry.dispose(); this.crossbows = null;
    }
    this.barrel = null; this.loadedStone = null; this.shards = null; this.ringG = null;
    removeFlame(this.flame); removeFlame(this.flame2); this.flame = this.flame2 = null; this.em.on = keepLights ? this.em.on * .4 : 0;
    this.archers.length = 0;
  }
  finish() {
    const M = new Soup(); for (const p of this.pieces) M.merge(p.soup, { p: [0, p.y, 0], ao: [0, 1.0, .72] });
    for (const p of this.pieces) { StructureConstruction.dispose(p.mesh); } this.pieces.length = 0;
    this.staticMesh = new THREE.Mesh(M.build(), MAT.world); this.staticMesh.castShadow = this.staticMesh.receiveShadow = true; this.group.add(this.staticMesh);
    if (this.scaf) { StructureConstruction.dispose(this.scaf); this.scaf = null; }
    const mt = this.mounts, lvl = this.lvl, d = this.def;
    if (mt.flame) { const p = this.w(mt.flame, {}); this.flame = addFlame({ x: p.x, y: p.y, z: p.z, size: mt.flameSize, on: 0, layers: mt.flameSize > .7 ? 2 : 1, glow: 1 }); this.em.x = p.x; this.em.y = p.y + .25; this.em.z = p.z; this.em.r = 1; this.em.g = .56; this.em.b = .26; }
    if (mt.flame2) { const p = this.w(mt.flame2, {}); this.flame2 = addFlame({ x: p.x, y: p.y, z: p.z, size: mt.flameSize, on: 0 }); }
    if (mt.lightAt) { const p = this.w(mt.lightAt, {}); this.em.x = p.x; this.em.y = p.y; this.em.z = p.z; this.em.r = .45; this.em.g = .72; this.em.b = 1; }
    this.em.I = d.light[lvl]; this.em.range = this.kind === 'archer' ? 12 : 10.5;
    if (this.kind === 'archer') {
      mt.archers.forEach((a, i) => this.archers.push({ l: a, yaw: this.yaw, draw: 0, cool: .4 + i * .3, e: { scale: .82, ph: 0, mv: 0, atk: -1, bow: true, draw: 0, pitch: 0, tint: [1, .9, .7], x: 0, y: 0, z: 0, yaw: 0, flash: 0 } }));
      if (mt.crossbow) this.makeCrossbows();
    }
    if (this.kind === 'bombard') this.makeGun();
    if (mt.crystal) this.makeCrystal();
    if (this.kind === 'guard') { this.respawn = .2; }
    this.state = 'active'; this.appear = 0;
    fxDust(this.x, this.y + .2, this.z, 10, 1.3, { speed: 2.2 });
    sfx('buildDone', this.x, this.z, 1);
    if (this.flame) fxEmbers(this.flame.x, this.flame.y, this.flame.z, 10, .2);
  }
  makeCrossbows() {
    this.crossbows = new THREE.Group(); this.group.add(this.crossbows);
    const geo = songCrossbowGeo(this.lvl);
    for (const a of this.archers) {
      const mesh = new THREE.Mesh(geo, MAT.world); mesh.castShadow = mesh.receiveShadow = true;
      mesh.position.set(a.l[0], a.l[1] + .94, a.l[2]); this.crossbows.add(mesh); a.fixture = mesh;
    }
  }
  makeGun() {
    const mt = this.mounts, L = mt.gunLen, r = mt.gunR, S = new Soup(), Bq = new Soup();
    let stoneGeo = null;
    if (mt.thrower) stoneGeo = songThrowerGeo(S, Bq, L, this.lvl);
    else {
      const br = this.lvl === 2 ? COL.iron : COL.bronze, o = () => ({ n: 8, l: L_METAL, r: [HPI, 0, 0], rough: .42 });
      S.cyl(.42, .12, 0, .06, 0, COL.woodD, { n: 8, l: L_WOOD }); for (const sg of [-1, 1]) { S.box(.09, .34, .62, sg * (r + .07), .26, 0, COL.wood, { l: L_WOOD }); S.cyl(.17, .07, sg * (r + .16), .17, -.12, COL.woodD, { n: 8, r: [0, 0, HPI], l: L_WOOD }); }
      Bq.cyl(r, L, 0, 0, L / 2 - .28, br, Object.assign(o(), { rt: .8 })); Bq.cyl(r * 1.16, .12, 0, 0, L - .3, br, o()); Bq.cyl(r * .62, .03, 0, 0, L - .235, COL.black, Object.assign(o(), { jit: 0 }));
      for (const z of [-.2, L * .25, L * .55]) Bq.cyl(r * 1.1 - z * .03, .07, 0, 0, z, mulC(br, .8), o());
      Bq.sph(r * .9, 0, 0, -.3, br, { l: L_METAL, w: 6, h: 4, smooth: false, rough: .42 }); Bq.sph(r * .32, 0, 0, -.3 - r * .9, mulC(br, .8), { l: L_METAL, w: 5, h: 3, smooth: false });
    }
    this.carriage = new THREE.Mesh(S.build(), MAT.world); this.carriage.castShadow = this.carriage.receiveShadow = true; this.carriage.position.set(mt.gun[0], mt.gun[1], mt.gun[2]); this.group.add(this.carriage);
    this.barrel = new THREE.Mesh(Bq.build(), MAT.world); this.barrel.castShadow = this.barrel.receiveShadow = true; this.barrel.position.set(0, .4, 0); this.barrel.rotation.x = -.42; this.carriage.add(this.barrel);
    if (stoneGeo) {
      this.loadedStone = new THREE.Mesh(stoneGeo, MAT.world); this.loadedStone.castShadow = this.loadedStone.receiveShadow = true; this.barrel.add(this.loadedStone);
    }
    this.gunYaw = this.yaw;
  }
  makeCrystal() {
    const mt = this.mounts, mk = (sx, sy) => { const S = new Soup(); S.add(gOct(), { s: [sx, sy, sx], c: [1, 1, 1], jit: 0, cf: v => .55 + .45 * smooth(-sy, sy, v.y) + (v.x > 0 ? .12 : 0) }); return S.build(); };
    this.cmat = new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color(.3, .6, 1) });
    this.crystal = new THREE.Group(); this.crystal.position.set(mt.crystal[0], mt.crystal[1], mt.crystal[2]);
    const c = new THREE.Mesh(mk(mt.crystalS, mt.crystalS * 1.9), this.cmat); c.castShadow = true; this.crystal.add(c); this.core = c;
    this.shards = [];
    for (let i = 0; i < mt.shards; i++) { const s = new THREE.Mesh(mk(.07, .16), this.cmat); this.crystal.add(s); this.shards.push(s); }
    if (mt.rings) { const S = new Soup(); for (let k = 0; k < 7; k++) { if (k === 3) continue; const a = k / 7 * TAU; S.box(.5, .16, .2, Math.cos(a) * 1.0, 0, Math.sin(a) * 1.0, COL.basaltL, { l: L_ROCK, r: [0, -a + HPI, 0] }); } this.ringG = new THREE.Mesh(S.build(), MAT.world); this.ringG.castShadow = true; this.ringG.position.y = -1.25; this.crystal.add(this.ringG); }
    this.group.add(this.crystal);
  }
  upgrade() { if (this.lvl >= 2 || this.state !== 'active') return false; this.lvl++; this.spent += this.def.cost[this.lvl]; for (const m of this.men) m.lvlUp = true; this.begin(); return true; }
  sell() {
    this.alive = false; this.em.alive = false; this.em.on = 0; LT.emitters[this.idx] = null; this.pad.tower = null;
    const wooden = this.kind === 'archer' || this.kind === 'guard' || this.def === SONG_BARRICADE;
    for (let i = 0; i < 14; i++) { _tm.compose(_tv.set(this.x + rr(-.7, .7), this.y + rr(.3, this.def === SONG_BARRICADE ? this.mounts.top : 2.4), this.z + rr(-.7, .7)), _tq.set(rr(-1, 1), rr(-1, 1), rr(-1, 1), 1).normalize(), _ts.set(1, 1, 1)); addDebris(wooden ? KIT.plank : KIT.rubble, _tm, null, rr(-2, 2), rr(1, 4), rr(-2, 2), rr(3, 9), rr(2, 3.5)); }
    fxDust(this.x, this.y + .4, this.z, 16, 1.6, { speed: 2.6 }); sfx('sell', this.x, this.z, 1);
    for (const m of this.men) m.leave = true;
    this.clearModel(false); R.scene.remove(this.group);
  }
  update(dt) {
    const d = this.def, lvl = this.lvl; this.recent = Math.max(0, this.recent - dt * .25);
    if (this.state !== 'active') {
      this.bt += dt; const bt = this.bt;
      StructureConstruction.update(this.scaf, this.pieces, bt, this.tEnd, this);
      this.em.on = damp(this.em.on, 0, 4, dt);
      if (bt >= this.tEnd) this.finish();
      return;
    }
    this.appear = Math.min(1, this.appear + dt * 2.2);
    TOWER_STUN = this.stun > 0;
    if (TOWER_STUN) {
      this.stun -= dt;
      if (G.B?.bio?.song !== true) { const k = Math.min(1, this.stun * 2); FX.add.push(this.x, this.y + 1.7, this.z, 4.2, 5.6, 0, 0, .2, .5, 1.2, .3 * k, 2, 0, 0, 0); if (rnd() < dt * 5) { const a = rnd() * TAU, h = rr(.6, 3); fxBolt([this.x + Math.cos(a) * .8, this.y + h, this.z + Math.sin(a) * .8], [this.x + Math.cos(a + 1.2) * .8, this.y + h + rr(-.5, .5), this.z + Math.sin(a + 1.2) * .8], .12, [.5, .85, 1.5], .03); } if (rnd() < dt * 18) fxPart(this.x + rr(-.7, .7), this.y + rr(.4, 3.2), this.z + rr(-.7, .7), 0, rr(-.5, .1), 0, rr(.4, .9), rr(.05, .08), .6, 1.1, 2.0, { drag: .5 }); }
    }
    this.em.on = damp(this.em.on, TOWER_STUN ? .12 : 1, TOWER_STUN ? 8 : 3, dt);
    if (this.flame) this.flame.on = this.em.on; if (this.flame2) this.flame2.on = this.em.on;
    this.cool -= dt;
    if (this.kind === 'archer') this.updArcher(dt, d, lvl);
    else if (this.kind === 'bombard') this.updBombard(dt, d, lvl);
    else if (d === SONG_BARRICADE) this.updBarricade(d, lvl);
    else if (this.kind === 'spire') this.updSpire(dt, d, lvl);
    else this.updGuard(dt, d, lvl);
    TOWER_STUN = false;
  }
  updArcher(dt, d, lvl) {
    const tgt = TOWER_STUN ? null : heroArcherTarget(this, d.range[lvl]) || findTarget(this.x, this.z, d.range[lvl], true, true);
    for (const a of this.archers) {
      const p = this.w(a.l, _ap), e = a.e; e.x = p.x; e.y = p.y - (1 - easeOut(this.appear)) * .5; e.z = p.z; e.scale = .82 * (.3 + .7 * this.appear);
      a.cool -= dt;
      if (tgt) {
        const T = clamp(Math.hypot(tgt.x - p.x, tgt.z - p.z) / 14, .22, .62), q = aimPoint(tgt, T, _ap2);
        a.yaw = angDamp(a.yaw, Math.atan2(q.x - p.x, q.z - p.z), 12, dt);
        e.pitch = clamp(Math.atan2(q.y - (p.y + 1), Math.hypot(q.x - p.x, q.z - p.z)) * .7 + .2, -.5, .6);
        a.draw = a.cool < .34 ? Math.min(1, a.draw + dt * 3.6) : Math.max(0, a.draw - dt * 6);
        if (a.cool <= 0 && a.draw > .95) {
          a.cool = d.rate[lvl] * rr(.9, 1.12); a.draw = 0;
          shootArrow(p.x + Math.sin(a.yaw) * .3, p.y + 1.0, p.z + Math.cos(a.yaw) * .3, tgt, d.dmg[lvl], this);
          sfx('bow', p.x, p.z, .6, rnd());
        }
      } else { a.draw = Math.max(0, a.draw - dt * 3); a.yaw = angDamp(a.yaw, this.yaw + Math.sin(G.t * .5 + a.l[0] * 3) * .5, 2, dt); e.pitch = damp(e.pitch, 0, 4, dt); if (a.cool < .3) a.cool = .3; }
      e.yaw = a.yaw; e.draw = a.draw;
      if (a.fixture) a.fixture.rotation.set(e.pitch, a.yaw - this.yaw, 0, 'YXZ');
      else rigDefender(e);
    }
  }
  updBombard(dt, d, lvl) {
    const tgt = findTarget(this.x, this.z, d.range[lvl], false, true, d.minRange);
    this.recoil = Math.max(0, this.recoil - dt * 1.6);
    let aligned = false;
    if (tgt) {
      const dist = Math.hypot(tgt.x - this.x, tgt.z - this.z), T = clamp(dist / 7.2, .75, 1.45), q = aimPoint(tgt, T, _ap2);
      const want = Math.atan2(q.x - this.x, q.z - this.z); this.gunYaw = angDamp(this.gunYaw, want, 5, dt); aligned = Math.abs(angDiff(this.gunYaw, want)) < .12;
      if (aligned && this.cool <= 0) {
        this.cool = d.rate[lvl] * rr(.95, 1.08); this.recoil = 1;
        this.carriage.updateMatrixWorld(true); const mz = _tv.set(0, 0, this.mounts.gunLen - .2).applyMatrix4(this.barrel.matrixWorld);
        const gy = G.B.heightAt(q.x, q.z);
        const stone = this.mounts.thrower === true;
        G.shells.push({ x0: mz.x, y0: mz.y, z0: mz.z, tx: q.x, ty: Math.max(gy, q.y - tgt.hitH) + .05, tz: q.z, t: 0, T, dmg: d.dmg[lvl], splash: d.splash[lvl], tower: this, x: mz.x, y: mz.y, z: mz.z, sm: 0, arc: 1.5 + dist * .2, stone });
        if (stone) {
          fxDust(mz.x, mz.y, mz.z, 5, .4, { speed: 1.25, life: .56, a: .42 });
          if (this.headquarters) fxTimed(5, mz.x, mz.y, mz.z, 1.4, 1.4, 3.8, 2.4, 1.1, .9, .28);
        }
        else {
          const dx = Math.sin(this.gunYaw), dz = Math.cos(this.gunYaw);
          lightFlash(mz.x, mz.y + .2, mz.z, 0xffc880, 420, .16, 15);
          fxTimed(5, mz.x + dx * .2, mz.y + .1, mz.z + dz * .2, 1.9, 1.9, 4, 3, 1.6, 1, .1); fxTimed(3, mz.x + dx * .3, mz.y + .12, mz.z + dz * .3, .9, .9, 4, 3.2, 2.2, 1, .2, { grow: .8 });
          for (let i = 0; i < 6; i++) fxSmoke(mz.x + dx * .3, mz.y + .1, mz.z + dz * .3, dx * rr(1, 3.4) + rr(-.5, .5), rr(.3, 1.2), dz * rr(1, 3.4) + rr(-.5, .5), rr(1.2, 2.4), rr(.35, .6), .9, .3, .29, .28, .5, { drag: 2.2, rise: .2 });
          fxSparks(mz.x + dx * .2, mz.y, mz.z + dz * .2, 8, 5, 3, 1.8, .6, { lo: 0, hi: .6 });
        }
        sfx('cannon', this.x, this.z, 1, lvl / 2); FX.shake = Math.min(1, FX.shake + .12);
      }
    } else this.gunYaw = angDamp(this.gunYaw, this.yaw + Math.sin(G.t * .3 + this.idx) * .7, 1.2, dt);
    this.carriage.rotation.y = this.gunYaw - this.yaw;
    const k = this.recoil;
    if (this.loadedStone) {
      // 发射后摆动抛臂，并在下一发之前回到初始姿态。
      this.barrel.rotation.x = -.42 - .68 * k * k;
      this.loadedStone.visible = k < .2;
    } else {
      this.barrel.position.z = -.3 * k * k; this.barrel.rotation.x = -.42 - .1 * k * k;
    }
    if (!this.mounts.thrower && this.cool > 0 && this.cool < 1.2 && rnd() < dt * 5) { this.carriage.updateMatrixWorld(true); const mz = _tv.set(0, 0, this.mounts.gunLen - .2).applyMatrix4(this.barrel.matrixWorld); fxSmoke(mz.x, mz.y, mz.z, rr(-.1, .1), rr(.3, .6), rr(-.1, .1), 1.2, .18, .35, .3, .3, .3, .22, { drag: 1 }); }
  }
  updBarricade(d, lvl) {
    if (this.cool > 0 || TOWER_STUN || G.phase !== 'play') return;
    const r2 = d.range[lvl] ** 2;
    const nearby = G.mons.filter(m => !m.dead && m.hp > 0 && m.vis && !m.fly && dist2(this.x, this.z, m.x, m.z) <= r2);
    if (!nearby.length) return;
    nearby.sort((a, b) => b.prog - a.prog);
    this.cool = d.rate[lvl];
    fxDust(this.x + this.sn * .58, this.y + .12, this.z + this.cs * .58, 4, .6, { speed: 1, a: .4 });
    for (let i = 0, n = Math.min(nearby.length, d.cap[lvl]); i < n; i++) {
      const m = nearby[i];
      fxDust(m.x, m.y + .10, m.z, 4, .58, { speed: 1.25, life: .55, a: .5 });
      slowMonster(m, d.slow[lvl], d.slowT[lvl]);
      hitMonster(m, d.dmg[lvl], 'barricade', 0, 0, this);
    }
    const lead = nearby[0];
    sfx('hammer', lead.x, lead.z, .45, .38);
  }
  updSpire(dt, d, lvl) {
    const tgt = findTarget(this.x, this.z, d.range[lvl], true, true);
    const was = this.charge;
    this.charge = tgt ? Math.min(1, this.charge + dt / d.rate[lvl]) : Math.max(0, this.charge - dt * .25);
    if (was < .68 && this.charge >= .68 && tgt) sfx('charge', this.x, this.z, .5);
    const c = this.charge, pulse = .85 + .15 * Math.sin(G.t * (6 + c * 20));
    this.spin += dt * (.8 + c * 5); this.core.rotation.y = this.spin; this.core.position.y = Math.sin(G.t * 1.6 + this.idx) * .05;
    this.shards.forEach((s, i) => { const a = this.spin * .7 + i * TAU / this.shards.length; s.position.set(Math.cos(a) * .58, Math.sin(a * 1.3) * .14 - .05, Math.sin(a) * .58); s.rotation.y = -a * 2; });
    if (this.ringG) this.ringG.rotation.y = -this.spin * .25;
    const k = (.9 + 4.5 * c * c) * pulse * this.appear; this.cmat.color.setRGB(.28 * k, .62 * k, 1.15 * k);
    this.em.I = (d.light[lvl] + 70 * c * c) * pulse;
    const cp = this.w(this.mounts.crystal, _ap);
    FX.add.push(cp.x, cp.y, cp.z, 1.5 + c, 1.5 + c, 0, 0, .25, .55, 1.0, (.1 + .22 * c) * pulse, 2, 0, 0, 0);
    if (c > .5 && rnd() < dt * 14 * c) { const a = rnd() * TAU; fxBolt([cp.x, cp.y, cp.z], [cp.x + Math.cos(a) * .7, cp.y + rr(-.5, .5), cp.z + Math.sin(a) * .7], .1, [.45, .7, 1.4], .035); }
    if (c >= 1 && tgt) {
      this.charge = 0; let from = [cp.x, cp.y, cp.z], cur = tgt, dmg = d.dmg[lvl]; const hit = [];
      for (let j = 0; j < d.jumps[lvl] && cur; j++) {
        hit.push(cur); const to = [cur.x, cur.y + cur.hitH, cur.z];
        fxBolt(from, to, .26 - j * .015, [.5, .78, 1.6], .1 - j * .008);
        fxSparks(to[0], to[1], to[2], 5, 3.5, 1.2, 2, 4, { grav: 3, size: .06 }); fxTimed(2, to[0], to[1], to[2], 1.6, 1.6, .5, .9, 2, .7, .16);
        const cx = cur.x, cz = cur.z; slowMonster(cur, d.slow[lvl], d.slowT[lvl]); hitMonster(cur, dmg, 'bolt', 0, 0, this);
        dmg *= .86; from = to; let nb = null, nd = 3.0 * 3.0;
        for (const m of G.mons) { if (m.dead || m.hp <= 0 || !m.vis || hit.includes(m)) continue; const dd = dist2(cx, cz, m.x, m.z); if (dd < nd) { nd = dd; nb = m; } }
        cur = nb;
      }
      lightFlash(tgt.x, tgt.y + 1.2, tgt.z, 0x9fd0ff, 520, .22, 16); lightFlash(cp.x, cp.y, cp.z, 0x9fd0ff, 300, .18, 12);
      sfx('zap', this.x, this.z, 1, lvl / 2); FX.shake = Math.min(1, FX.shake + .08);
    }
  }
  updGuard(dt, d, lvl) {
    for (let i = this.men.length - 1; i >= 0; i--) if (this.men[i].gone) this.men.splice(i, 1);
    if (this.men.length < d.n[lvl]) { this.respawn -= dt; if (this.respawn <= 0) { this.respawn = this.men.length === 0 && G.t < 4 ? .5 : d.rate[lvl]; spawnFootman(this); } }
  }
  dispose() { this.alive = false; this.em.alive = false; LT.emitters[this.idx] = null; this.clearModel(false); R.scene.remove(this.group); this.pad.tower = null; }
}
const _ap2 = { x: 0, y: 0, z: 0, tx: 0, tz: 0 };

function shootArrow(x, y, z, m, dmg, tower, heroId) {
  const dist = Math.hypot(m.x - x, m.z - z), T = clamp(dist / 14, .22, .62), q = aimPoint(m, T, _ap2);
  G.arrows.push({ x0: x, y0: y, z0: z, tx: q.x, ty: q.y, tz: q.z, t: 0, T, m, dmg, tower, heroId, x, y, z, dx: 0, dy: 0, dz: 1, arc: .25 + dist * .07, alive: true, lI: 22, lCol: 0xff9040, lx: x, ly: y, lz: z, lseed: rnd() * 9, ember: 0 });
  if (tower?.headquarters) fxTimed(5, x, y, z, 1.05, 1.05, 4.3, 3.1, 1.35, .95, .24);
}

function headquartersTracer(p, u, stone) {
  let x = p.x, y = p.y, z = p.z;
  for (let i = 1; i <= 4; i++) {
    const v = Math.max(0, u - i * (stone ? .045 : .073));
    const qx = lerp(p.x0, p.tx, v), qz = lerp(p.z0, p.tz, v);
    const qy = lerp(p.y0, p.ty, v) + p.arc * 4 * v * (1 - v);
    const fade = 1 - (i - 1) * .2;
    const landingFade = stone ? 1 - smooth(.75, 1, u) : 1;
    FX.segs.push(x, y, z, (stone ? .22 : .14) * fade, qx, qy, qz, 0, 4.3, stone ? 2.2 : 3.1, .9, .92 * fade * landingFade);
    x = qx; y = qy; z = qz;
  }
}
function arrowMatrix(x, y, z, dx, dy, dz) { _tq.setFromUnitVectors(_tz, _tv.set(dx, dy, dz).normalize()); return _tm.compose(_tv.set(x, y, z), _tq, _ts.set(1, 1, 1)); }
function updateProjectiles(dt) {
  const A = G.arrows, B = G.B;
  for (let i = A.length - 1; i >= 0; i--) {
    const a = A[i]; a.t += dt; const u = Math.min(1, a.t / a.T), m = a.m;
    if (m && !m.dead && m.hp > 0) { const q = aimPoint(m, Math.max(0, a.T - a.t), _ap2), k = Math.min(1, dt * 9); a.tx = lerp(a.tx, q.x, k); a.ty = lerp(a.ty, q.y, k); a.tz = lerp(a.tz, q.z, k); }
    const px = a.x, py = a.y, pz = a.z;
    a.x = lerp(a.x0, a.tx, u); a.z = lerp(a.z0, a.tz, u); a.y = lerp(a.y0, a.ty, u) + a.arc * 4 * u * (1 - u);
    const dx = a.x - px, dy = a.y - py, dz = a.z - pz, l = Math.hypot(dx, dy, dz) || 1; a.dx = dx / l; a.dy = dy / l; a.dz = dz / l;
    a.lx = a.x; a.ly = a.y; a.lz = a.z;
    KIT.arrow.put(arrowMatrix(a.x, a.y, a.z, a.dx, a.dy, a.dz), 0, null);
    if (a.tower?.headquarters) headquartersTracer(a, u, false);
    const hx = a.x + a.dx * .25, hy = a.y + a.dy * .25, hz = a.z + a.dz * .25;
    FX.segs.push(hx, hy, hz, .055, hx - a.dx * .95, hy - a.dy * .95, hz - a.dz * .95, .0, 2.6, 1.05, .25, .85);
    FX.add.push(hx, hy, hz, .3, .3, 0, 0, 3.6, 1.9, .5, 1, 0, 0, 0, 0); FX.add.push(hx, hy, hz, 1.0, 1.0, 0, 0, 1, .45, .12, .22, 2, 0, 0, 0);
    a.ember += dt * 26; while (a.ember > 1) { a.ember -= 1; fxPart(hx, hy, hz, rr(-.4, .4), rr(-.1, .6), rr(-.4, .4), rr(.25, .6), .05, 2.6, 1.1, .2, { drag: 1.5, rise: .6 }); }
    if (u >= 1) {
      a.alive = false; swapRemove(A, i);
      if (m && !m.dead && m.hp > 0 && dist2(a.tx, a.tz, m.x, m.z) < 1.0) {
        fxSparks(a.x, a.y, a.z, 5, 3, 3, 1.5, .4, { size: .055, grav: 6 }); fxTimed(2, a.x, a.y, a.z, .9, .9, 1.6, .8, .25, .8, .12);
        if (a.tower?.headquarters) fxTimed(5, a.x, a.y, a.z, 1.22, 1.22, 4.8, 3.1, 1.25, .9, .24);
        sfx('arrowHit', a.x, a.z, .55, rnd()); hitMonster(m, a.dmg, 'arrow', a.dx, a.dz, a.tower, true, a.heroId);
      } else if (!m || !m.fly) {
        const gy = B.heightAt(a.x, a.z);
        G.stuck.push({ x: a.x, y: gy + .12, z: a.z, dx: a.dx, dy: Math.min(-.5, a.dy), dz: a.dz, life: 3.2 });
        fxSparks(a.x, gy + .1, a.z, 3, 2, 3, 1.5, .4, { size: .05 });
      }
    }
  }
  const St = G.stuck;
  for (let i = St.length - 1; i >= 0; i--) {
    const s = St[i]; s.life -= dt; if (s.life <= 0) { swapRemove(St, i); continue; }
    KIT.arrow.put(arrowMatrix(s.x, s.y - Math.max(0, .5 - s.life) * .5, s.z, s.dx, s.dy, s.dz), 0, null);
    if (s.life > 1.4) { FX.add.push(s.x - s.dx * .25, s.y - s.dy * .25 + .04, s.z - s.dz * .25, .2, .2, 0, 0, 3, 1.4, .3, Math.min(1, (s.life - 1.4)), 0, 0, 0, 0); if (rnd() < dt * 5) fxPart(s.x, s.y + .1, s.z, rr(-.1, .1), rr(.4, .9), rr(-.1, .1), .6, .045, 2.4, 1, .2, { drag: .5, wob: 1 }); }
  }
  const Sh = G.shells;
  for (let i = Sh.length - 1; i >= 0; i--) {
    const s = Sh[i]; s.t += dt; const u = Math.min(1, s.t / s.T);
    s.x = lerp(s.x0, s.tx, u); s.z = lerp(s.z0, s.tz, u); s.y = lerp(s.y0, s.ty, u) + s.arc * 4 * u * (1 - u);
    if (s.stone && u >= 1) {
      swapRemove(Sh, i);
      explodeAt(s.tx, s.ty, s.tz, s.dmg, s.splash, s.tower, s.stone);
      continue;
    }
    const headquartersStone = s.stone && s.tower?.headquarters;
    const scale = s.stone ? (headquartersStone ? 2.25 : 1.6) : 1;
    if (headquartersStone) headquartersTracer(s, u, true);
    _tm.compose(_tv.set(s.x, s.y, s.z), _tq.setFromAxisAngle(_tz, s.t * 9), _ts.set(scale, scale, scale));
    if (s.stone) KIT.rubble.put(_tm, 0, null);
    else {
      KIT.shell.put(_tm, 0, null);
      FX.add.push(s.x, s.y + .1, s.z, .3, .3, 0, 0, 3.2, 1.5, .3, 1, 0, 0, 0, 0);
      s.sm += dt * 30; while (s.sm > 1) { s.sm -= 1; fxSmoke(s.x, s.y, s.z, rr(-.1, .1), rr(0, .2), rr(-.1, .1), rr(.5, .9), .16, .3, .26, .25, .25, .32, { drag: 1 }); if (rnd() < .5) fxPart(s.x, s.y, s.z, rr(-.5, .5), rr(-.2, .5), rr(-.5, .5), .4, .05, 2.5, 1.1, .2, { grav: 2 }); }
    }
    if (u >= 1) { swapRemove(Sh, i); explodeAt(s.tx, s.ty, s.tz, s.dmg, s.splash, s.tower, s.stone); }
  }
}
function explodeAt(x, y, z, dmg, splash, tower, stone) {
  const sc = splash / 1.7;
  if (!stone) {
    fxExplosion(x, y, z, sc);
    FX.decals.add(G.B.heightAt, x, z, splash * 1.2, .016, .013, .011, .85, 45);
  }
  sfx('explode', x, z, 1, clamp(sc - .6, 0, 1));
  for (const m of G.mons) {
    if (m.dead || m.hp <= 0 || m.fly || !m.vis) continue;
    const d = Math.hypot(m.x - x, m.z - z); if (d > splash + m.rad) continue;
    const k = lerp(1, .45, sat(d / splash)), l = d || 1;
    hitMonster(m, dmg * k, 'blast', (m.x - x) / l, (m.z - z) / l, tower, !stone);
  }
  if (!stone) for (let i = 0; i < 5; i++) { _tm.compose(_tv.set(x + rr(-.3, .3), y + .2, z + rr(-.3, .3)), _tq.set(rr(-1, 1), rr(-1, 1), rr(-1, 1), 1).normalize(), _ts.set(.6, .6, .6)); addDebris(KIT.rubble, _tm, [.5, .45, .4], rr(-3, 3), rr(3, 6), rr(-3, 3), rr(4, 10), rr(1.6, 2.6)); }
}


const MON = {
  skel: { name: '骷髅兵', hp: 34, spd: 1.35, rad: .27, mass: 1, bounty: 6, lives: 1, hitH: .75, top: 1.45, dmg: 6, atkT: .95, eye: [3.4, .9, .2], scale: 1, death: 'bones', blade: true },
  rat: { name: '巨鼠', tip: '跑得快，血量低，常成群出现。', hp: 13, spd: 2.65, rad: .2, mass: .45, bounty: 3, lives: 1, hitH: .2, top: .5, dmg: 3, atkT: .6, eye: [3.2, .4, .3], scale: 1, death: 'fur', cat: 'swarm' },
  knight: { name: '骷髅骑士', tip: '护甲能大幅减免箭矢伤害。', hp: 118, spd: 1.0, rad: .3, mass: 2.2, bounty: 15, lives: 1, hitH: .8, top: 1.6, dmg: 11, atkT: 1.05, eye: [.5, 1.7, 3.4], scale: 1.08, armor: .35, death: 'bones', blade: true, cat: 'armor', tint: [.74, .78, .9] },
  giant: { name: '白骨巨人', tip: '体型巨大，移动缓慢，集中火力攻击。', hp: 1250, spd: .88, rad: .92, mass: 40, bounty: 200, lives: 5, hitH: 2.2, top: 4.0, dmg: 46, atkT: 1.7, eye: [5, .9, .2], scale: 2.7, boss: true, death: 'bones', blade: true, cat: 'armor' },
  ogre: { name: '食人魔', tip: '能用重击扫开步兵。', hp: 1400, spd: .8, rad: 1.0, mass: 46, bounty: 200, lives: 5, hitH: 1.9, top: 3.4, dmg: 52, atkT: 1.8, eye: [4.5, 2.2, .3], scale: 2.6, boss: true, death: 'flesh', blade: true, cat: 'armor' },
};
const SONG_MON = {
  skel: { ...MON.skel, death: 'soldier' },
  knight: { ...MON.knight, hp: 90, armor: .56, death: 'soldier' },
  rat: { ...MON.rat, hp: 28, rad: .28, mass: 1.3, hitH: .84, dmg: 7, blade: true, death: 'soldier' },
  jinHeavy: { ...MON.knight, hp: 182, spd: .92, rad: .32, mass: 3.7, armor: .33, bounty: 20, dmg: 14, death: 'soldier' },
  jinIron: { ...MON.knight, hp: 345, spd: 1.56, rad: .48, mass: 8, armor: .29, bounty: 42, lives: 3, hitH: 1.4, scale: 1.2, dmg: 24, atkT: 1.25, death: 'soldier' },
  loushi: { name: '完颜娄室', hp: 1150, spd: 1.16, rad: .61, mass: 26, bounty: 220, lives: 5, hitH: 1.55, top: 2.48, dmg: 26, atkT: 1.35, scale: 1.75, armor: .72, boss: true, death: 'soldier', blade: true, cat: 'armor' },
};

function spawnMonster(type, o = {}) {
  const B = G.B, def = (B.bio.song && SONG_MON[type]) || MON[type], hpMul = o.hpMul || 1, bt = B.bio.tints;
  const m = {
    type, def, hp: def.hp * hpMul, maxHp: def.hp * hpMul, s: o.s ?? (B.cave.s + .25 + rnd() * .45), lat: o.lat === undefined ? rr(-.85, .85) : o.lat,
    x: 0, y: 0, z: 0, yaw: 0, ph: rnd() * 6, mv: 1, vf: def.spd, spdNow: def.spd, spdMul: rr(.93, 1.07) * (o.spdMul || 1), slowT: 0, slowF: 0,
    flash: 0, flinch: 0, atk: -1, cd: rr(.1, .5), foe: null, prog: 0, vis: false, dead: false, dying: 0, ks: 0, kl: 0, hop: rnd(), rad: def.rad * (o.radMul || 1), mass: def.mass,
    hitH: def.hitH, scale: def.scale * rr(.95, 1.05), fly: !!def.fly, torch: false, flame: null, tint: (bt && bt[type]) || def.tint || null, men: 0, struck: false, step: 0, alive: true, lI: 0, lx: 0, ly: 0, lz: 0, lseed: rnd() * 9, vx: 0, vz: 0, pop: o.pop || 0,
    haste: 0, hitAt: -9, beat: rnd() * 6, eth: false, gT: rnd() * 4, cast: 0, sumN: 0, sumT: def.summon ? def.summon.every * rr(.45, .7) : 0, stT: def.stomp ? def.stomp.every * .6 : 0, rage: false,
  };
  if (type === 'loushi') m.loushi = initLoushi();
  if (o.entry === 1 && !m.fly) {
    m.branch = B.reinforcement.path;
    m.s = o.s ?? (m.branch.startS + .8 + rnd() * .35);
  }
  m.home = m.lane = m.lat;
  if (type === 'skel' && rnd() < .26) { m.torch = true; m.flame = addFlame({ x: 0, y: -50, z: 0, size: .36, embers: .45, glow: .8 }); m.lI = 30; }
  if (type === 'bomber') { m.torch = true; m.flame = addFlame({ x: 0, y: -50, z: 0, size: .3, embers: .7, glow: .7 }); m.lI = 26; }
  if (type === 'skel') m.tint = rnd() < .3 ? [.9, .86, .74] : null;
  if (def.glow) { m.glowL = true; m.lI = def.glow; m.lCol = B.bio.wispHex || 0xb0a0ff; }
  if (m.fly) {
    const c = B.cave; m.x = c.x + rr(-.5, .5); m.z = c.z + rr(-1, 1); m.y = c.y + 2.2; m.s = c.s + rr(0, .6);
    m.alt = rr(def.alt[0], def.alt[1]); m.side = rr(-1.1, 1.1) * (def.glow ? 1.4 : 1); m.vis = true;
  } else { const p = monsterPathAt(B, m, _ap); m.x = p.x - p.tz * m.lat; m.z = p.z + p.tx * m.lat; m.y = p.y; }
  if (m.vis) UI.sawMonster(type);
  G.mons.push(m);
  if (def.officer) m.officer = initOfficer(m);
  return m;
}
function removeMonster(m) { m.dead = true; m.alive = false; if (m.flame) { removeFlame(m.flame); m.flame = null; } if (m.foe) { m.foe = null; } }

function slowMonster(m, f, t) { if (m.def.boss && m.type !== 'mawu') { f *= .4; t *= .6; } if (m.def.slowRes) f *= 1 - m.def.slowRes; m.slowF = Math.max(m.slowF, f); m.slowT = Math.max(m.slowT, t); }
function hitMonster(m, dmg, kind, dx, dz, tower, flash = true, heroId) {
  if (m.dead || m.hp <= 0) return false;
  if (m.eth) { if (kind === 'arrow' || kind === 'sword') { if (rnd() < .5) fxTimed(0, m.x + rr(-.2, .2), m.y + m.hitH + rr(-.2, .3), m.z + rr(-.2, .2), .5, .5, .5, .9, 1.8, .7, .18); return false; } dmg *= .5; }
  if (kind === 'arrow' && m.def.armor) { dmg *= heroArrowArmor(tower, m, m.def.armor); if (rnd() < .6) { fxSparks(m.x, m.y + m.hitH, m.z, 3, 3, 2.4, 2.2, 1.6, { size: .05 }); } }
  dmg = officerDamage(m, dmg, kind);
  m.hp -= dmg; if (flash) m.flash = 1; m.flinch = m.def.boss ? Math.max(m.flinch, .25) : 1; m.hitAt = G.t;
  const kb = (kind === 'blast' ? 2.6 : kind === 'sword' ? 1.3 : kind === 'arrow' ? .7 : .2) / Math.sqrt(m.mass);
  if (!m.fly && (dx || dz)) { const p = monsterPathAt(G.B, m, _ap); m.ks += (dx * p.tx + dz * p.tz) * kb; m.kl += (-dx * p.tz + dz * p.tx) * kb; }
  if (tower) { tower.dealt += dmg; tower.recent += dmg; }
  if (heroId && dmg > 0) heroAttackImpact(heroId, m, dx, dz);
  if (m.hp <= 0) { killMonster(m, kind, dx, dz, tower, flash); return true; }
  if (m.loushi) interruptLoushi(m, dmg);
  if (m.officer) officerHit(m, dmg);
  return false;
}
function dropCoins(x, y, z, bounty, n) {
  G.gold += bounty; const each = bounty / n;
  for (let i = 0; i < n; i++) {
    _tm.compose(_tv.set(x + rr(-.15, .15), y + .3, z + rr(-.15, .15)), _tq.set(rr(-1, 1), rr(-1, 1), rr(-1, 1), 1).normalize(), _ts.set(1, 1, 1));
    const d = addDebris(KIT.coin, _tm, null, rr(-1.6, 1.6), rr(3.6, 6.2), rr(-1.6, 1.6), rr(8, 16), 3, { coin: rr(.5, .8), bounce: .5 });
    if (d) d.value = each; else UI.goldShown += each;
  }
}
function blastAround(m, ex, flash) {
  if (flash) fxExplosion(m.x, m.y + .3, m.z, .62);
  sfx('explode', m.x, m.z, .8, rnd());
  for (const o of G.mons) { if (o === m || o.dead || o.fly || o.hp <= 0) continue; const d = Math.hypot(o.x - m.x, o.z - m.z); if (d < ex.r + o.rad) hitMonster(o, ex.dmg * (1 - .5 * d / (ex.r + o.rad)), 'blast', (o.x - m.x) / (d || 1), (o.z - m.z) / (d || 1), null, flash); }
  for (const f of G.men) { if (f.dead) continue; const d = Math.hypot(f.x - m.x, f.z - m.z); if (d < ex.r) { f.hp -= ex.men * G.dmgMul * .6; if (flash) f.flash = 1; f.flinch = 1; if (f.hp <= 0) killFootman(f, (f.x - m.x) / (d || 1), (f.z - m.z) / (d || 1)); } }
}
function killMonster(m, kind, dx, dz, tower, flash = true) {
  const B = G.B, def = m.def, t = m.type, dth = def.death; if (tower) tower.kills++;
  if (def.boss) {
    if (m.loushi) { m.loushi.target = m.loushi.shot = null; m.loushi.locked = false; m.loushi.pose = 0; }
    m.dying = 1.9; m.deathFlash = flash; m.hp = 0; m.foe = null; G.slowmo = 1.4; sfx('roar', m.x, m.z, 1, 1); return;
  }
  G.slain++; G.waveKills++;
  const ix = (dx || 0) * 2.2, iz = (dz || 0) * 2.2, up = kind === 'blast' ? 1.7 : 1, sc = m.scale;
  if (dth === 'soldier') {
    shatter(rigMonster, m, [ix, .85 * up, iz], { spread: .8, life: .65 });
    sfx(def.armor ? 'clash' : 'slash', m.x, m.z, .6, rnd());
    fxDust(m.x, m.y + .12, m.z, 4, .58, { a: .36 });
  } else if (dth === 'bones') { shatter(e => rigMonster(e), m, [ix, 1.2 * up, iz], { spread: kind === 'blast' ? 2.6 : 1.5, up }); sfx('boneRattle', m.x, m.z, .8, rnd()); fxDust(m.x, m.y + .1, m.z, 3, .6, { a: .35 }); }
  else if (dth === 'fur') { shatter(e => rigMonster(e), m, [ix, 2.2 * up, iz], { spread: 1.2, life: .6 }); sfx('ratSqueal', m.x, m.z, .55, rnd()); fxDust(m.x, m.y + .1, m.z, 2, .4, { a: .3 }); }
  else if (dth === 'bat') { shatter(e => rigMonster(e), m, [ix + m.vx * .5, .5, iz + m.vz * .5], { spread: 1.0, life: .7 }); sfx('batScreech', m.x, m.z, .6, rnd()); }
  else if (dth === 'flesh') { shatter(e => rigMonster(e), m, [ix, 1.6 * up, iz], { spread: 1.5, life: .7, up }); sfx('squelch', m.x, m.z, .7, .5); fxDust(m.x, m.y + .1, m.z, 3 + Math.round(sc * 2), .5 * sc + .3, { a: .35 }); FX.decals.add(B.heightAt, m.x, m.z, .5 * sc + .3, .03, .012, .012, .6, 16); }
  else if (dth === 'bug') { shatter(e => rigMonster(e), m, [ix, 1.8 * up, iz], { spread: 1.6, life: .55 }); sfx('squelch', m.x, m.z, .5, .9); FX.decals.add(B.heightAt, m.x, m.z, .35 * sc + .15, .02, .03, .012, .6, 14); for (let i = 0; i < 3; i++) fxSmoke(m.x, m.y + .15, m.z, rr(-1, 1), rr(.4, 1), rr(-1, 1), rr(.3, .6), .25 * sc, .4, .14, .22, .1, .45, { drag: 3 }); }
  else if (dth === 'rock') {
    shatter(e => rigMonster(e), m, [ix + m.vx * .4, 1.4 * up, iz + m.vz * .4], { spread: 1.8, life: .9 }); sfx('hammer', m.x, m.z, 1, rnd()); fxDust(m.x, m.y + .2, m.z, 6 + Math.round(sc * 3), .7 * sc, { speed: 2.4 });
    for (let i = 0; i < 5; i++) { _tm.compose(_tv.set(m.x + rr(-.3, .3) * sc, m.y + rr(.2, 1) * sc, m.z + rr(-.3, .3) * sc), _tq.identity(), _ts.setScalar(rr(.6, 1.2))); addDebris(KIT.rubble, _tm, m.tint, rr(-2.5, 2.5) + ix, rr(2, 4.5), rr(-2.5, 2.5) + iz, rr(3, 9), rr(2.5, 4)); }
  }
  else if (dth === 'ghost') { shatter(e => rigMonster(e), m, [ix * .4, 2.2, iz * .4], { spread: .8, life: .45 }); sfx('batScreech', m.x, m.z, .45, .1); if (flash) fxTimed(5, m.x, m.y + .8, m.z, 2.4, 2.4, .5, 1.1, 2.2, .9, .3); for (let i = 0; i < 6; i++) fxSmoke(m.x + rr(-.2, .2), m.y + rr(.2, 1.2), m.z + rr(-.2, .2), rr(-.5, .5), rr(.6, 1.6), rr(-.5, .5), rr(.6, 1.1), .4, .7, .3, .42, .6, .4, { drag: 1.5, rise: .3 }); }
  else if (dth === 'wisp') { const c = m.tint || [1, 1, 1]; if (flash) { fxTimed(5, m.x, m.y, m.z, 1.5, 1.5, c[0] * 2, c[1] * 2, c[2] * 2, .9, .22); fxSparks(m.x, m.y, m.z, 7, 3.2, c[0] * 2.4, c[1] * 2.4, c[2] * 2.4, { size: .05, grav: 2 }); } sfx('ignite', m.x, m.z, .35, rnd()); }
  else {
    const big = t === 'slime', n = big ? 14 : 7;
    for (let i = 0; i < n; i++) { _tm.compose(_tv.set(m.x + rr(-.2, .2) * sc, m.y + rr(.1, .5) * sc, m.z + rr(-.2, .2) * sc), _tq.identity(), _ts.setScalar(rr(.8, 1.8) * sc)); addDebris(KIT.goo, _tm, null, rr(-3, 3) + ix, rr(2, 5.5), rr(-3, 3) + iz, 0, 2, { goo: 1 }); }
    FX.decals.add(B.heightAt, m.x, m.z, .95 * sc + .2, .012, .034, .014, .75, 22);
    if (flash) fxTimed(4, m.x, m.y + .08, m.z, 2.6 * sc, 2.6 * sc, .25, .8, .2, .6, .3, { ground: true });
    for (let i = 0; i < 5; i++) fxSmoke(m.x, m.y + .3, m.z, rr(-1, 1), rr(.5, 1.5), rr(-1, 1), rr(.4, .8), .35 * sc, .5, .12, .3, .12, .5, { drag: 3 });
    sfx('squelch', m.x, m.z, .8, big ? .8 : .2);
  }
  if (def.split && G.mons.length < 90) { const [ty, n] = def.split; for (let i = 0; i < n; i++) { const u = n > 1 ? i / (n - 1) * 2 - 1 : 0; spawnMonster(ty, { s: Math.max(.5, m.s - .15 - .1 * Math.abs(u)), lat: clamp(m.lat + u * .34, -.95, .95), hpMul: m.maxHp / def.hp, pop: 1 }).kl = u * 2.2; } }
  if (m.torch && m.flame) fxEmbers(m.flame.x, m.flame.y, m.flame.z, 8, .15);
  dropCoins(m.x, m.y + m.hitH * .6, m.z, Math.round(def.bounty * G.bountyMul), clamp(Math.round(def.bounty / 3), 1, 6));
  removeMonster(m);
  if (def.explode) blastAround(m, def.explode, flash);
}
function finishBoss(m) {
  G.slain++; G.waveKills++;
  shatter(e => rigMonster(e), m, [0, 2.5, 0], { spread: 3.4, up: 1.5, life: 1.5, hold: .25 });
  fxDust(m.x, m.y + .2, m.z, 26, 2.4, { speed: 4.5, life: 1.6 });
  if (m.deathFlash !== false) fxExplosion(m.x, m.y + 1, m.z, .9);
  FX.shake = 1.2;
  FX.decals.add(G.B.heightAt, m.x, m.z, 2.6, .02, .017, .015, .8, 60);
  sfx('bossDie', m.x, m.z, 1.2, 1);
  dropCoins(m.x, m.y + 1.4, m.z, Math.round(m.def.bounty * G.bountyMul), 26);
  if (m.type === 'loushi') G.loushiDefeated = true;
  G.bossDown = true; removeMonster(m);
}

function songMonsterTop(m) { return SONG_RIG_TOP[m.type]; }
function rigMonster(m) { return rigSongMonster(m); }
function drawMonster(m) {
  rigMonster(m);
  if (m.loushi) drawLoushiEffects(m);
  drawOfficer(m);
  const songTop = songMonsterTop(m), sc = m.scale;
  if (m.torch && m.flame) { const p = RIGOUT.torch; m.flame.x = p.x; m.flame.y = p.y; m.flame.z = p.z; m.lx = p.x; m.ly = p.y + .2; m.lz = p.z; }
  if (m.vis || m.fly) G.hbars.push({ x: m.x, y: m.y + (songTop || m.def.top) * sc / m.def.scale + .22, z: m.z, f: sat(m.hp / m.maxHp), boss: !!m.def.boss, man: false, name: m.def.boss ? monsterVisualName(m.type) : null });
}

const SONG_FORMATIONS = [['militia', 'armored'], ['militia', 'armored', 'scout'], ['heavy', 'scout', 'beiwei']];
const SONG_DEFENDERS = {
  militia: { name: '步卒衣甲', hp: .9, dmg: .9, speed: 2.1, rad: .26, mass: 7 },
  armored: { name: '披甲宋军', hp: 1.1, dmg: 1.1, speed: 2.05, rad: .26, mass: 7 },
  scout: { name: '轻装骑兵', hp: .85, dmg: 1.1, speed: 2.85, rad: .33, mass: 8, mounted: true },
  heavy: { name: '全甲宋军', hp: 1.18, dmg: 1, speed: 1.8, rad: .29, mass: 9 },
  beiwei: { name: '背嵬军', hp: 1.16, dmg: 1.35, speed: 2.45, rad: .42, mass: 12, mounted: true },
};
function equipFootman(f, lvl) {
  const d = f.tower.def, ratio = f.hp / f.maxHp;
  f.songRole = f.tower.songRole ?? (G.B.bio.song ? SONG_FORMATIONS[lvl][f.slot] : null);
  const role = SONG_DEFENDERS[f.songRole];
  f.maxHp = Math.round(d.hp[lvl] * (role?.hp ?? 1)); f.hp = f.maxHp * Math.max(ratio, .6);
  f.dmg = d.dmg[lvl] * (role?.dmg ?? 1); f.scale = .9 + lvl * .05;
  f.rad = role?.rad ?? .26; f.mass = role?.mass ?? 7;
}
function spawnFootman(tower) {
  const d = tower.def, lvl = tower.lvl;
  const used = tower.men.map(f => f.slot); let slot = 0; while (used.includes(slot)) slot++;
  const post = tower.posts?.[slot], door = post || tower.w(tower.mounts.door, {});
  const torch = !post && slot === 0;
  const f = {
    isMan: true, tower, slot, x: door.x, y: door.y, z: door.z, yaw: tower.yaw, ph: 0, mv: 0, atk: -1, flinch: 0, flash: 0, hp: d.hp[lvl], maxHp: d.hp[lvl], dmg: d.dmg[lvl],
    rad: .26, mass: 7, s: tower.pad.s, branch: tower.pad.lane ? G.B.reinforcement.path : undefined, lat: 0, onRoad: false, state: post ? 'ready' : 'march', target: null, cd: rr(.2, .6), torch, gone: false, dead: false, vf: 0, scale: .9 + lvl * .05,
    struck: false, alive: true, lI: torch ? 32 : 0, lx: 0, ly: 0, lz: 0, lseed: rnd() * 9, flame: null, leave: false, lvlUp: false, weapon: null, shield: null, age: 0, foes: 0,
  };
  equipFootman(f, lvl);
  if (f.torch) f.flame = addFlame({ x: door.x, y: -50, z: door.z, size: .34, embers: .45, glow: .8 });
  tower.men.push(f); G.men.push(f); return f;
}
function killFootman(f, dx, dz) {
  f.dead = true; f.alive = false; f.gone = true; if (f.flame) { fxEmbers(f.flame.x, f.flame.y, f.flame.z, 6, .1); removeFlame(f.flame); f.flame = null; }
  f.weapon = KIT.item.blade; if (!f.torch) f.shield = KIT.item.shieldH;
  shatter(rigDefender, f, [(dx || 0) * 1.6, .8, (dz || 0) * 1.6], { spread: .9, life: .8 });
  fxDust(f.x, f.y + .1, f.z, 3, .5, { a: .35 }); sfx('footmanDie', f.x, f.z, .8);
}
function slotPos(f, out) {
  if (f.tower.posts) return f.tower.posts[f.slot];
  const B = G.B, n = f.tower.def.n[f.tower.lvl], lat = (n === 2 ? [-.48, .48] : [-.66, 0, .66])[f.slot % n] || 0;
  const p = pathAt(f.branch || B, f.tower.pad.s, out); p.x += -p.tz * lat; p.z += p.tx * lat; return p;
}
const _fp = { x: 0, y: 0, z: 0, tx: 0, tz: 0 };
function footmanThink(f, dt) {
  const B = G.B, tw = f.tower; f.age += dt;
  if (f.returning) {
    if (f.target) {
      if (f.target.foe === f) f.target.foe = null;
      f.target.men = Math.max(0, f.target.men - 1); f.target = null;
    }
    f.onRoad = false; f.atk = -1;
    const door = tw.w(tw.mounts.door, _fp), dx = door.x - f.x, dz = door.z - f.z, len = Math.hypot(dx, dz);
    if (len <= .24) {
      if (f.flame) { removeFlame(f.flame); f.flame = null; }
      f.gone = f.dead = true; f.alive = false; return;
    }
    const step = Math.min(len, dt * 3.4);
    f.x += dx * step / len; f.z += dz * step / len; f.y = B.heightAt(f.x, f.z);
    f.ph += step * 6.2; f.mv = damp(f.mv, 1, 12, dt); f.yaw = angDamp(f.yaw, Math.atan2(dx, dz), 12, dt);
    f.flash = Math.max(0, f.flash - dt * 7); f.flinch = Math.max(0, f.flinch - dt * 4.5);
    return;
  }
  if (f.lvlUp) { f.lvlUp = false; equipFootman(f, tw.lvl); }
  if (!tw.alive) f.leave = true;
  let gx, gz, face = null, speed = SONG_DEFENDERS[f.songRole]?.speed ?? 2.1, fighting = false;
  const rally = slotPos(f, _fp), rs = tw.pad.s;
  if (f.leave) { f.gone = true; f.alive = false; if (f.flame) { removeFlame(f.flame); f.flame = null; } fxDust(f.x, f.y + .3, f.z, 4, .6); return; }
  let m = f.target;
  const inRange = (q, pursuing) => {
    if (tw.campSquad) {
      if (B.reinforcement.path.independent && f.branch !== q.branch) return false;
      const point = tw.rally;
      return dist2(point.x, point.z, q.x, q.z) <= (tw.def.range[0] + (pursuing ? .65 : 0)) ** 2;
    }
    if (tw.posts) return dist2(q.x, q.z, tw.x, tw.z) <= (tw.def.range[tw.lvl] + (pursuing ? 1 : 0)) ** 2;
    if (f.branch) return q.branch === f.branch && Math.abs(q.s - rs) <= (pursuing ? 3 : 2.5);
    return q.branch ? dist2(q.x, q.z, rally.x, rally.z) <= (pursuing ? 4.3 : 3.8) ** 2 : Math.abs(q.s - rs) <= (pursuing ? 3 : 2.5);
  };
  if (m && (m.dead || m.hp <= 0 || m.dying || !inRange(m, true))) { if (m.foe === f) m.foe = null; m.men = Math.max(0, m.men - 1); m = f.target = null; }
  if (!m && f.state !== 'march') {
    let best = null, bd = 1e9;
    for (const q of G.mons) { if (q.dead || q.fly || q.hp <= 0 || !q.vis || q.dying || q.def.ghost || !inRange(q, false)) continue; const d = dist2(f.x, f.z, q.x, q.z) + q.men * 6; if (d < bd) { bd = d; best = q; } }
    if (best) { m = f.target = best; best.men++; }
  }
  if (m) {
    const p = monsterPathAt(B, m, _ap), reach = m.rad + f.rad + .14;
    gx = m.x + p.tx * reach; gz = m.z + p.tz * reach;
    const d = Math.hypot(m.x - f.x, m.z - f.z);
    face = Math.atan2(m.x - f.x, m.z - f.z);
    if (d < reach + .3) { fighting = true; if (!m.foe && !m.def.slip) m.foe = f; if (d < reach + .12) { gx = f.x; gz = f.z; } }
  } else { gx = rally.x; gz = rally.z; if (f.state === 'march' && Math.hypot(gx - f.x, gz - f.z) < .2) f.state = 'ready'; }
  const dx = gx - f.x, dz = gz - f.z, dl = Math.hypot(dx, dz);
  if (dl > .06) { const st = Math.min(dl, speed * dt); f.x += dx / dl * st; f.z += dz / dl * st; f.ph += st * 6.2; f.mv = damp(f.mv, 1, 12, dt); if (!fighting) face = Math.atan2(dx, dz); }
  else { f.mv = damp(f.mv, 0, 10, dt); if (!m) { const p = pathAt(f.branch || B, rs, _ap); face = Math.atan2(-p.tx, -p.tz); } }
  if (face !== null) f.yaw = angDamp(f.yaw, face, 12, dt);
  f.cd -= dt;
  if (f.atk >= 0) {
    f.atk += dt / .58;
    if (f.atk >= .5 && !f.struck) { f.struck = true; if (m && !m.dead && Math.hypot(m.x - f.x, m.z - f.z) < m.rad + f.rad + .75) strike(f, m, f.dmg, true); }
    if (f.atk >= 1) { f.atk = -1; f.cd = rr(.3, .5); }
  } else if (fighting && f.cd <= 0) { f.atk = 0; f.struck = false; }
  f.flash = Math.max(0, f.flash - dt * 7); f.flinch = Math.max(0, f.flinch - dt * 4.5);
  const lane = f.branch || B, q = pathNear(lane, f.x, f.z, f.s, 20); f.s = q.s; f.lat = q.lat; f.onRoad = Math.abs(q.lat) < ROAD_HALF + .3;
  f.y = f.onRoad ? lane.py[q.i] + .03 : B.heightAt(f.x, f.z);
}
function strike(a, b, dmg, byMan) {
  const dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1, mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2, big = !!(a.def && a.def.boss);
  const my = a.y + (byMan ? .85 : (a.hitH || .7) * (big ? .6 : 1)) + .1;
  const rx = Math.cos(CAM.yaw), rz = -Math.sin(CAM.yaw), se = Math.sin(CAM.elev), ux = -se * Math.sin(CAM.yaw), uz = -se * Math.cos(CAM.yaw);
  const rot = Math.atan2(dx * ux + dz * uz, dx * rx + dz * rz);
  const blade = byMan || (a.def && a.def.blade) || big;
  if (blade) fxTimed(7, mx, my, mz, big ? 4.2 : 1.55, big ? 4.2 : 1.55, byMan ? 2.2 : 2.0, byMan ? 2.2 : 1.7, byMan ? 2.4 : 1.3, .9, .2, { rot });
  if (byMan) { const metal = !!b.def.armor || (b.def.death === 'bones' && rnd() < .4); fxSparks(b.x - dx / l * b.rad, my, b.z - dz / l * b.rad, metal ? 7 : 3, 3.6, 3, 2.3, 1.2, { size: .055, grav: 7 }); sfx(metal ? 'clash' : 'slash', mx, mz, .7, rnd()); hitMonster(b, dmg, 'sword', dx / l, dz / l, a.tower, true, a.id); if (a.tower) a.tower.recent += dmg * .5; }
  else {
    if (big) { fxDust(b.x, b.y + .1, b.z, 10, 1.4, { speed: 3 }); FX.shake = Math.min(1.2, FX.shake + .5); sfx('bossStep', b.x, b.z, 1, 1); fxTimed(4, b.x, b.y + .08, b.z, 4.5, 4.5, 1.2, .9, .6, .5, .35, { ground: true }); }
    const hitList = big ? G.men.filter(f => !f.dead && Math.hypot(f.x - b.x, f.z - b.z) < 1.5) : [b];
    for (const f of hitList) {
      f.hp -= dmg; f.flash = 1; f.flinch = 1;
      if (!f.torch && rnd() < .65) { fxSparks(f.x - dx / l * .2, my, f.z - dz / l * .2, 5, 3.2, 3, 2.3, 1.3, { size: .055, grav: 7 }); if (f === b) sfx('clash', mx, mz, .6, rnd()); } else if (f === b) sfx('slash', mx, mz, .55, rnd());
      if (f.hp <= 0) {
        if (f.isMan) killFootman(f, dx / l, dz / l);
        else retreatHero(f);
      }
    }
  }
}
function drawFootman(f) {
  f.weapon = KIT.item.blade; f.shield = f.torch ? null : KIT.item.shieldH; f.wScale = 1;
  rigDefender(f);
  if (f.torch && f.flame) { const p = RIGOUT.torch; f.flame.x = p.x; f.flame.y = p.y; f.flame.z = p.z; f.lx = p.x; f.ly = p.y + .2; f.lz = p.z; }
  if (f.hp < f.maxHp) G.hbars.push({ x: f.x, y: f.y + songDefenderTop(f) * f.scale, z: f.z, f: sat(f.hp / f.maxHp), boss: false, man: true });
}

const _units = [];
function updateUnits(dt) {
  const B = G.B, mons = G.mons, men = G.men, L = B.L, maxLatBase = ROAD_HALF + .04;
  for (let i = men.length - 1; i >= 0; i--) { const f = men[i]; if (f.gone) { swapRemove(men, i); continue; } footmanThink(f, dt); if (f.gone) swapRemove(men, i); }
  _units.length = 0;
  for (const m of mons) { m.haste = 0; if (!m.dead && !m.fly && !m.def.ghost) _units.push(m); }
  for (const d of mons) if (!d.dead && d.def.aura && d.vis && !d.dying) for (const m of mons) if (m !== d && !m.dead && !m.fly && !m.def.boss && Math.abs(m.s - d.s) < d.def.aura[0]) m.haste = d.def.aura[1];
  for (const f of men) if (!f.dead && f.onRoad) _units.push(f);
  const U = _units, nu = U.length;
  const meleeHeroes = G.phase === 'play' ? ['yue', 'zhang', 'custom'].filter(id => HERO.recruited.has(id)).map(id => HERO.units[id]) : [];
  const engagedHeroes = new Set();
  for (const m of mons) {
    if (m.dead) continue;
    m.flash = Math.max(0, m.flash - dt * 7); m.flinch = Math.max(0, m.flinch - dt * 4.2);
    if (m.slowT > 0) { m.slowT -= dt; if (m.slowT <= 0) m.slowF = 0; }
    if (m.fly) { updateBat(m, dt); continue; }
    const def = m.def, maxLat = Math.max(0, maxLatBase - m.rad * .7);
    if (m.dying > 0) {
      m.dying -= dt; m.flinch = .5 + .5 * Math.sin(m.dying * 22); m.mv = 0; m.atk = -1; m.y -= dt * .12;
      if (rnd() < dt * 14) fxDust(m.x + rr(-.8, .8), m.y + rr(.4, 2.6), m.z + rr(-.8, .8), 1, .7, { a: .4 });
      if (m.dying <= 0) finishBoss(m); continue;
    }
    if (m.foe && !m.foe.isMan) {
      if (m.heroBlock || !meleeHeroes.includes(m.foe) || !heroMeleeReach(m, m.foe) || engagedHeroes.has(m.foe)) {
        m.foe = null;
        m.atk = -1;
      } else engagedHeroes.add(m.foe);
    } else if (m.foe && (m.foe.dead || m.foe.gone || m.foe.returning)) { m.foe = null; m.atk = -1; }
    if (m.loushi && updateLoushi(m, dt)) continue;
    if (updateOfficer(m, dt)) continue;
    if (def.explode && m.foe) { m.hp = 0; killMonster(m, 'blast', 0, 0, null); continue; }
    if (def.regen && m.hp < m.maxHp && G.t - m.hitAt > 2.2) m.hp = Math.min(m.maxHp, m.hp + m.maxHp * def.regen * dt);
    if (def.ghost) { m.gT = (m.gT + dt) % (def.ghost[0] + def.ghost[1]); m.eth = m.gT < def.ghost[0]; }
    if (def.aura) { const b0 = m.beat; m.beat += dt * 7.5; if (m.vis && Math.floor(m.beat / TAU) !== Math.floor(b0 / TAU)) fxTimed(4, m.x, m.y + .08, m.z, def.aura[0] * 1.5, def.aura[0] * 1.5, 1.4, .5, .2, .22, .5, { ground: true }); }
    if (m.cast > 0) m.cast = Math.max(0, m.cast - dt * 1.1);
    if (def.summon && m.vis) {
      m.sumT -= dt;
      if (m.sumT <= 0 && m.sumN < def.summon.max && mons.length < 78) {
        const sm = def.summon; m.sumT = sm.every; m.sumN++; m.cast = 1; sfx('ignite', m.x, m.z, .7, .3);
        for (let i = 0; i < sm.n; i++) { const q = spawnMonster(sm.type, { s: Math.max(.5, m.s - .6 - .3 * i - (def.boss ? 1.2 : 0)), lat: clamp(m.lat + (i - (sm.n - 1) / 2) * .8 + rr(-.1, .1), -.9, .9), hpMul: (m.maxHp / def.hp) * sm.hp, pop: 1 }); fxTimed(4, q.x, q.y + .08, q.z, 1.8, 1.8, .4, 1.6, .7, .6, .5, { ground: true }); fxDust(q.x, q.y + .1, q.z, 4, .6, { a: .4, c: [.2, .34, .24] }); }
      }
    }
    if (def.stomp && m.vis) {
      m.stT -= dt;
      if (m.stT <= 0) {
        const sp = def.stomp; m.stT = sp.every; FX.shake = Math.min(1.2, FX.shake + .8); sfx('bossStep', m.x, m.z, 1.2, 1); sfx('roar', m.x, m.z, .6, .4);
        fxTimed(4, m.x, m.y + .08, m.z, sp.r * 2, sp.r * 2, .6, 1.2, 2.2, .8, .7, { ground: true }); fxDust(m.x, m.y + .1, m.z, 16, 1.8, { speed: 4, c: [.6, .7, .85] }); lightFlash(m.x, m.y + 1.5, m.z, 0x8fc8ff, 300, .5, 16);
        for (const tw of G.towers) if (tw.alive && tw.state === 'active' && dist2(tw.x, tw.z, m.x, m.z) < sp.r * sp.r) { tw.stun = sp.stun; fxTimed(5, tw.x, tw.y + 2, tw.z, 3, 3, .6, 1.2, 2.4, .9, .3); }
      }
    }
    let want = def.spd * m.spdMul * (1 - m.slowF) * (1 + m.haste), hopMul = 1;
    if (def.frenzy) want *= 1 + def.frenzy * (1 - m.hp / m.maxHp);
    if (def.enrage && m.hp < m.maxHp * def.enrage[0]) { want *= def.enrage[1]; if (!m.rage) { m.rage = true; sfx('roar', m.x, m.z, 1, .9); fxEmbers(m.x, m.y + 2, m.z, 40, 1.2); FX.shake = Math.min(1.2, FX.shake + .6); } }
    if (def.hop) { if (!m.foe) m.hop = (m.hop + dt * def.hop[0] * (1 - m.slowF * .6)) % 1; hopMul = (m.hop > .22 && m.hop < .62) ? def.hop[1] : .1; }
    want *= officerSpeed(m);
    let v = want * hopMul, obstacle = null, og = 9;
    if (def.boss) {
      if (!m.foe) for (const f of men) if (!f.dead && f.branch === m.branch && f.onRoad && f.s > m.s - .3 && f.s - m.s < 1.9 && Math.abs(f.lat - m.lat) < 1.4) { m.foe = f; break; }
      if (m.foe) v *= .55;
    } else if (m.foe) v = 0;
    else if (!def.ghost) for (let j = 0; j < nu; j++) {
      const o = U[j]; if (o === m || o.branch !== m.branch || (def.slip && o.isMan)) continue; const ds = o.s - m.s; if (ds <= 0 || ds > 1.7 + m.rad + o.rad) continue;
      if (Math.abs(o.lat - m.lat) > (m.rad + o.rad) * .92) continue;
      const gap = ds - (m.rad + o.rad), lim = Math.max(0, (o.vf || 0) + gap * 2.6);
      if (lim < v) { v = lim; obstacle = o; og = gap; }
    }
    if (!m.foe && obstacle && obstacle.isMan && og < .3 && obstacle.foes < 2) m.foe = obstacle;
    if (!m.foe && !m.heroBlock && m.vis && !def.boss && !def.ghost && !def.slip && !def.explode) {
      const hero = meleeHeroes.find(unit => !engagedHeroes.has(unit) && heroMeleeReach(m, unit));
      if (hero) { m.foe = hero; engagedHeroes.add(hero); v = 0; }
    }
    if (m.heroBlock) { v = 0; m.ks = 0; }
    if (obstacle && v < want * .55 && !m.foe) {
      if (m.laneT === undefined || m.laneT <= 0) {
        m.laneT = .35; const first = rnd() < .5 ? 1 : -1;
        for (const d of [first * .5, -first * .5, first * 1.0, -first * 1.0]) {
          const cand = clamp(m.lat + d, -maxLat, maxLat); if (Math.abs(cand - m.lat) < .2) continue; let free = true;
          for (let j = 0; j < nu && free; j++) { const o = U[j]; if (o === m || o.branch !== m.branch) continue; const ds = o.s - m.s; if (ds < -.5 - o.rad || ds > 1.3 + o.rad) continue; if (Math.abs(o.lat - cand) < (m.rad + o.rad) * .97) free = false; }
          if (free) { m.lane = cand; break; }
        }
      } else m.laneT -= dt;
    } else if (!obstacle) m.lane = damp(m.lane, m.home, .25, dt);
    m.vf = v; m.spdNow = damp(m.spdNow, want * (m.foe ? (def.boss ? .55 : 0) : 1), 3, dt);
    const kd = Math.exp(-7 * dt); m.s += (v - m.ks * 0) * dt + m.ks * dt; m.lat += m.kl * dt; m.ks *= kd; m.kl *= kd;
    m.lat += clamp(m.lane - m.lat, -1.3 * dt, 1.3 * dt); m.lat = clamp(m.lat, -maxLat, maxLat); m.s = Math.max(m.branch?.startS ?? .3, m.s);
    if (m.branch && !m.branch.independent && m.s >= m.branch.mergeS) m.branch = undefined;
    const moved = v * dt;
    if (def.death === 'fur' || def.death === 'bug') m.ph += moved * (def.boss ? 2.4 : def.death === 'bug' ? 9 / Math.sqrt(m.scale) : 7.5 / m.scale); else if (def.boss) m.ph += moved * 6.0 / m.scale * 1.15; else m.ph += moved * 5.6 / (m.scale || 1);
    m.mv = damp(m.mv, sat(v / (want * .5 + .01)), 10, dt);
    m.cd -= dt;
    if (m.atk >= 0) {
      m.atk += dt / def.atkT * 1.7;
      if (m.atk >= .5 && !m.struck) {
        m.struck = true;
        const f = m.foe;
        if (f && (f.isMan ? !f.dead && Math.hypot(f.x - m.x, f.z - m.z) < m.rad + f.rad + (def.boss ? 1.4 : .8) : heroMeleeReach(m, f))) {
          strike(m, f, def.dmg * G.dmgMul, false);
        }
      }
      if (m.atk >= 1) { m.atk = -1; m.cd = def.atkT * rr(.35, .5); }
    } else if (m.foe && m.cd <= 0) { m.atk = 0; m.struck = false; if (def.boss) sfx('roar', m.x, m.z, .5, .7); }
    if (def.boss && v > .05) { const st = Math.floor(m.ph / PI); if (st !== m.step) { m.step = st; const p = monsterPathAt(B, m, _ap), sd = (st & 1) ? 1 : -1; const fxp = m.x - p.tz * sd * .5, fzp = m.z + p.tx * sd * .5; fxDust(fxp, m.y + .05, fzp, 7, 1.0, { speed: 2.2 }); FX.shake = Math.min(1.1, FX.shake + .4); sfx('bossStep', m.x, m.z, 1, .6); FX.decals.add(B.heightAt, fxp, fzp, .55, .02, .017, .015, .5, 9); } }
    if (m.s >= (m.branch?.independent ? m.branch.L : L) - .35) { leak(m); continue; }
  }
  for (const u of U) if (u.isMan) u.foes = 0;
  for (const m of mons) if (!m.dead && m.foe?.isMan) m.foe.foes++;
  for (const m of mons) { if (m.dead || m.fly) continue; const p = monsterPathAt(B, m, _ap); m.x = p.x - p.tz * m.lat; m.z = p.z + p.tx * m.lat; m.y = p.y + .02 - (m.dying > 0 ? (1.9 - m.dying) * .15 : 0); m._tx = p.tx; m._tz = p.tz; m._x0 = m.x; m._z0 = m.z; }
  for (let i = 0; i < nu; i++) {
    const a = U[i]; if (a.dead) continue;
    for (let j = i + 1; j < nu; j++) {
      const b = U[j]; if (b.dead) continue; const dx = b.x - a.x, dz = b.z - a.z, rs = a.rad + b.rad, d2 = dx * dx + dz * dz;
      const aLocked = a.loushi?.locked || a.officer?.locked, bLocked = b.loushi?.locked || b.officer?.locked;
      if (d2 >= rs * rs || d2 < 1e-6 || (aLocked && bLocked)) continue;
      const d = Math.sqrt(d2), ov = (rs - d) * .6, ma = a.isMan ? (a.target ? 9 : 4) : a.mass, mb = b.isMan ? (b.target ? 9 : 4) : b.mass;
      const wa = aLocked ? 0 : bLocked ? 1 : mb / (ma + mb), wb = 1 - wa;
      a.x -= dx / d * ov * wa; a.z -= dz / d * ov * wa; b.x += dx / d * ov * wb; b.z += dz / d * ov * wb;
    }
  }
  for (const m of mons) {
    if (m.dead || m.fly) continue;
    const dx = m.x - m._x0, dz = m.z - m._z0, maxLat = Math.max(0, maxLatBase - m.rad * .7);
    if (dx || dz) { m.s = Math.max(m.branch?.startS ?? .3, m.s + clamp(dx * m._tx + dz * m._tz, -.12, .12)); m.lat = clamp(m.lat + (-dx * m._tz + dz * m._tx), -maxLat, maxLat); }
    const p = monsterPathAt(B, m, _ap); m.x = p.x - p.tz * m.lat; m.z = p.z + p.tx * m.lat;
    const aim = m.loushi?.target || m.loushi?.shot;
    let yaw = Math.atan2(p.tx, p.tz);
    if (aim) yaw = Math.atan2(aim.x - m.x, aim.z - m.z);
    else if (m.foe) yaw = Math.atan2(m.foe.x - m.x, m.foe.z - m.z);
    m.yaw = angDamp(m.yaw, yaw, aim ? 10 : m.def.boss ? 4 : 9, dt);
    m.prog = Math.max(0, m.s) / (m.branch?.independent ? m.branch.L : L); if (!m.vis && m.s > (m.branch ? m.branch.startS + 1.35 : B.cave.s + 1.7)) { m.vis = true; UI.sawMonster(m.type); }
    if (m.pop > 0) m.pop = Math.max(0, m.pop - dt * 3);
  }
}
function updateBat(m, dt) {
  const B = G.B, b = B.beacon, def = m.def, v = def.spd * m.spdMul * (1 - m.slowF);
  m.s = Math.min(B.L, m.s + v * dt);
  const f = clamp(m.s / PATH_STEP, 0, B.n - 1.001), i = Math.floor(f), u = f - i, dxp = B.ax[i + 1] - B.ax[i], dzp = B.az[i + 1] - B.az[i], dl = Math.hypot(dxp, dzp) || 1;
  const lat = m.side + Math.sin(G.t * (def.glow ? 2.6 : 1.7) + m.lseed * 3) * (def.glow ? .7 : .45), e = sat((m.s - (B.L - 6)) / 6), e2 = e * e * (3 - 2 * e);
  const tx = lerp(lerp(B.ax[i], B.ax[i + 1], u) - dzp / dl * lat, b.x, e2), tz = lerp(lerp(B.az[i], B.az[i + 1], u) + dxp / dl * lat, b.z, e2);
  let vx = (tx - m.x) * 4, vz = (tz - m.z) * 4; const sp = Math.hypot(vx, vz), cap = v * 2.2 + .5; if (sp > cap) { vx *= cap / sp; vz *= cap / sp; }
  m.vx = damp(m.vx, vx, 8, dt); m.vz = damp(m.vz, vz, 8, dt); m.x += m.vx * dt; m.z += m.vz * dt;
  const ground = B.heightAt(m.x, m.z), k = sat((m.s - B.cave.s - 1.5) / 2.5);
  let top = Math.max(B.topAt(m.x, m.z), B.topAt(m.x + m.vx * .45, m.z + m.vz * .45));
  for (const t of G.towers) if (t.alive && dist2(t.x, t.z, m.x + m.vx * .3, m.z + m.vz * .3) < 3.2) top = Math.max(top, t.y + (t.mounts ? t.mounts.top : 2.5) + .4);
  let wantY = Math.max(ground + m.alt, lerp(ground + m.alt, top + (def.glow ? .45 : .7), k)) + (def.glow ? Math.sin(G.t * 2.3 + m.lseed * 5) * .3 : 0);
  wantY = lerp(wantY, b.y - .2, e2 * e2);
  m.y = damp(m.y, wantY, wantY > m.y ? 5 : 2.2, dt); if (sp > .05) m.yaw = angDamp(m.yaw, Math.atan2(m.vx, m.vz), 8, dt); m.ph += dt * def.flap;
  m.prog = m.s / B.L * .98;
  if (e >= 1 && (dist2(b.x, b.z, m.x, m.z) < .8 || (m.endT = (m.endT || 0) + dt) > 3)) leak(m);
}
function leak(m) {
  const B = G.B, n = m.def.lives;
  G.lives = Math.max(0, G.lives - n); G.leaks++; G.waveLeaks++; G.leakTypes[m.type] = (G.leakTypes[m.type] || 0) + n;
  LT.beaconGutter = 1; UI.hurt = 1;
  if (m.fly) { fxSparks(m.x, m.y, m.z, 14, 5, 3, 1.4, .4); fxSmoke(m.x, m.y, m.z, 0, 1, 0, 1.2, .5, .8, .2, .2, .2, .6); }
  else { for (let i = 0; i < 6; i++) fxSmoke(m.x + rr(-.3, .3), m.y + rr(.2, 1), m.z + rr(-.3, .3), rr(-.4, .4), rr(.2, .8), rr(-.4, .4), rr(.6, 1.2), .5, .7, .05, .05, .07, .7, { drag: 2 }); }
  fxEmbers(B.beacon.x, B.beacon.y, B.beacon.z, 26, .5);
  const gate = m.branch?.independent ? B.westGate : B.gate;
  sfx('leak', gate.x, gate.z, 1);
  removeMonster(m);
}


Object.assign(G, {
  press: 1, bountyMul: 1, dmgMul: 1, waveKills: 0, waveLeaks: 0, leaks: 0, leakTypes: {}, slowmo: 0, bossDown: false,
  queue: [], waveT: 0, nextIn: 0, spawning: false, bossWave: false, bossAlive: false, loushiDefeated: false, k: 0, phaseT: 0, banner: null, started: false, timeScale: 1, trickle: 0, clearT: 0, paused: false, speed: 1, best: 0, seen: {},
});

function waveLabel(n) { return `第 ${n} 波`; }
function waveNumber() { return G.level * 5 + (G.phase === 'rise' ? 1 : Math.max(1, G.k)); }
const SONG_ROSTER = {
  skel: [4, 3, 6, .5, 1, 5],
  knight: [10, 1, 2, .57, 2, 2.5], rat: [2, 3, 6, .24, 3, 3],
  jinHeavy: [19, 1, 2, .86, 4, 1.4], jinIron: [31, 1, 1, 1.3, 5, 0],
};
function boardRoster() { return SONG_ROSTER; }
function waveMenu(k, level) {
  const bio = G.B.bio, roster = boardRoster(), w = bio.song ? k : level * 5 + k, menu = [];
  for (const ty of bio.roster || Object.keys(roster)) {
    const r = roster[ty], mul = bio.mobs[ty] === undefined ? 1 : bio.mobs[ty], un = Math.min(r[4], bio.early[ty] || 99), wt = r[5] ? r[5] * mul : (bio.mobs[ty] || 0);
    if (w >= un && wt > 0) menu.push([ty, wt * (w === un && w > 1 ? 2.2 : 1)]);
  }
  return menu;
}
const OUTPOST_OFFICERS = { bagong: 'puluhun', ashen: 'puluhun', frost: 'mawu', fen: 'salihe', ember: 'hanchang' };
function bossType() {
  const { key, boss } = G.B.bio;
  if (key === 'dunes') return 'loushi';
  if ((key === 'bagong' || key === 'ashen') && G.loushiDefeated) return 'huonu';
  return OUTPOST_OFFICERS[key] || boss[Math.floor(G.level / CAMPAIGN.length) % boss.length];
}
function buildWave(k, level) {
  const q = [], boss = k === 5, lv = 1 + .25 * level, roster = boardRoster();
  let budget = (34 + 25 * (k - 1)) * lv * G.press * (boss ? .7 : 1), heavy = 0, air = budget * .42;
  const hpMul = (1 + .13 * (k - 1)) * (1 + .27 * level) * (.85 + .15 * G.press);
  const menu = waveMenu(k, level), tot = menu.reduce((a, b) => a + b[1], 0);
  let t = .6;
  const lead = G.B.bio.waveLead?.[k - 1];
  if (lead) {
    q.push({ t, type: lead, hpMul });
    budget -= roster[lead][0];
    t += roster[lead][3];
  }
  if (boss) {
    const type = bossType();
    const scaling = type === 'huonu' ? .19 : SONG_MON[type]?.officer ? .26 : .4;
    const bossHpMul = (1 + scaling * level) * Math.pow(G.press, .4);
    q.push({ t: 2.2, type, hpMul: bossHpMul });
    if (type === 'huonu') {
      for (let i = 0; i < 4; i++) q.push({ t: 2.9 + i * .4, type: 'knight', hpMul, entry: 0 });
    }
  }
  while (budget > 0) {
    let r = rnd() * tot, type = 'skel'; for (const [ty, w] of menu) { r -= w; if (r <= 0) { type = ty; break; } }
    let R = roster[type], fly = MON[type]?.fly;
    if (R[0] > budget + 5 || (R[0] >= 30 && heavy >= 1 + (level >> 1)) || (fly && air <= 0)) { type = 'skel'; R = roster.skel; fly = false; }
    if (R[0] >= 30) heavy++;
    const n = Math.floor(rr(R[1], R[2] + .999)), gap = R[3];
    for (let i = 0; i < n && budget > 0; i++) { q.push({ t, type, hpMul }); t += gap * rr(.8, 1.25); budget -= R[0]; if (fly) air -= R[0]; }
    t += rr(1.1, 2.3) * (boss ? 1.5 : 1);
  }
  q.sort((a, b) => a.t - b.t);
  const dualLane = G.B.reinforcement.path.independent;
  if (dualLane || level * 5 + k >= 6) {
    let regular = 0;
    for (const enemy of q) {
      if (SONG_MON[enemy.type]?.boss || enemy.entry !== undefined) continue;
      enemy.entry = dualLane ? regular % 2 : regular % 5 < 3 ? 0 : 1;
      regular++;
    }
  }
  return q;
}
const DUAL_WAVE_WAIT = 9;
function prepareDualWave() {
  if (!G.B.reinforcement.path.independent) return null;
  const queue = buildWave(G.k + 1, G.level);
  const lanes = [{ counts: new Map(), total: 0, weight: 0 }, { counts: new Map(), total: 0, weight: 0 }];
  for (const { entry, type } of queue) {
    const lane = lanes[entry ?? 0];
    lane.counts.set(type, (lane.counts.get(type) ?? 0) + 1);
    lane.total++;
    lane.weight += boardRoster()[type]?.[0] ?? 45;
  }
  const main = lanes[0].weight === lanes[1].weight ? -1 : Number(lanes[1].weight > lanes[0].weight);
  const lines = lanes.map(({ counts, total }, index) => {
    const label = (index === 0 ? '东线' : '西线') + (main === index ? ' 主攻' : '');
    const types = [...counts].sort(([a], [b]) => (boardRoster()[b]?.[0] ?? 45) - (boardRoster()[a]?.[0] ?? 45));
    const summary = types.slice(0, 2).map(([type]) => monsterVisualName(type)).join('、');
    return `${label} · ${total ? `${summary}${types.length > 2 ? '等' : ''} ${total}人` : '无敌军'}`;
  });
  return { queue, lines, main };
}

function startWave() {
  rallyHeroes();
  G.k = G.k % 5 + 1; G.queue = G.dualWave?.queue ?? buildWave(G.k, G.level); G.dualWave = null; if (waveNumber() > G.best) { G.best = waveNumber(); try { localStorage.setItem('cinderwatch.best', '' + G.best); } catch (e) {} } G.waveT = 0; G.spawning = true; G.bossWave = G.k === 5; G.waveKills = 0; G.waveLeaks = 0; G.bossDown = false; G.trickle = 6; G.trickleN = 0;
  sfx(G.bossWave ? 'hornBoss' : 'horn', G.B.cave.x, G.B.cave.z, 1.1);
  const entry = G.B.reinforcement;
  const opening = !entry.warned && G.queue.some(e => e.entry === 1);
  if (opening) {
    entry.warned = true;
    sfx('horn', entry.x, entry.z, .85);
    fxDust(entry.x + (G.B.mirrored ? 0 : 1.4), entry.y, entry.z + (G.B.mirrored ? 1.4 : 0), 12, .76);
  }
  const suffix = opening ? (entry.path.independent ? ' · 东西双线渡淮' : ' · 两路来敌') : G.bossWave ? ' · ' + monsterVisualName(bossType()) : G.k === 1 ? ' · ' + G.B.bio.enemyStart.name + '出兵' : '';
  UI.banner(waveLabel(waveNumber()) + suffix, opening || G.bossWave ? 3.6 : 2.2, G.bossWave);
}
function endWave() {
  const l = G.waveLeaks;
  if (l === 0) G.press *= 1.17; else if (l >= 6) G.press *= .8; else if (l >= 3) G.press *= .9;
  if (G.lives <= 6) G.press *= .9;
  G.press = clamp(G.press, .6, 2.2);
  G.gold += 24 + 9 * G.k + 10 * G.level;
  payCampSupply(G.B);
}
function updateWaves(dt) {
  if (G.phase !== 'play') return;
  const B = G.B;
  if (G.spawning) {
    G.waveT += dt;
    while (G.queue.length && G.queue[0].t <= G.waveT) {
      if (G.mons.length > 84) break;
      const e = G.queue.shift();
      if (e.type === 'puluhun' && startPuLanding(B, e.hpMul)) continue;
      spawnMonster(e.type, { hpMul: e.hpMul, entry: e.entry });
    }
    if (!G.queue.length) {
      G.bossAlive = !!B.puLanding?.pending || G.mons.some(m => m.def.boss && !m.dead);
      if (G.bossWave && G.bossAlive) {
        G.trickle -= dt;
        if (bossType() !== 'loushi' && !SONG_MON[bossType()]?.officer && G.trickle <= 0 && G.trickleN < 9) { G.trickleN++; G.trickle = rr(3.2, 4.6); const roster = boardRoster(), tm = waveMenu(5, G.level).filter(e => roster[e[0]][0] < 13), ty = tm[Math.floor(rnd() * tm.length)][0], n = Math.max(1, Math.min(5, Math.round(8 / roster[ty][0]))), hpMul = (1 + .5) * (1 + .22 * G.level); for (let i = 0; i < n; i++) G.queue.push({ t: G.waveT + i * .4, type: ty, hpMul, entry: G.level > 0 ? (i + G.trickleN) % 2 : 0 }); }
      } else {
        G.spawning = false;
        endWave();
        G.dualWave = G.bossWave ? null : prepareDualWave();
        G.nextIn = G.bossWave ? -1 : G.dualWave ? DUAL_WAVE_WAIT : 6.5;
        G.clearT = 0;
      }
    }
  } else if (G.bossWave) {
    G.clearT += dt;
    if (!G.mons.some(m => !m.dead) || (!B.reinforcement.path.independent && G.clearT > 40)) { setPhase('clear'); }
  } else {
    G.nextIn -= dt;
    if (G.nextIn <= 0) startWave();
  }
  if (G.lives <= 0 && G.phase === 'play') setPhase('defeat');
}
function callWaveEarly() { if (G.phase === 'play' && !G.spawning && !G.bossWave && G.nextIn > .4) { G.gold += Math.round(G.nextIn * 3); G.nextIn = .05; return true; } return false; }

function padCoverage(pad, range, air) {
  const B = G.B; let c = 0; const r2 = range * range;
  for (let i = 0; i < B.n; i += 2) if (dist2(pad.x, pad.z, B.px[i], B.pz[i]) < r2) c += PATH_STEP * 2;
  if (G.level > 0 || B.reinforcement.path.independent) {
    const branch = B.reinforcement.path;
    for (let i = 0; i < branch.n - 1; i += 2) {
      if (dist2(pad.x, pad.z, branch.px[i], branch.pz[i]) < r2) c += PATH_STEP * .8;
    }
  }
  return c;
}
function buildTower(pad, kind, byPlayer) {
  const def = towerDefinition(kind); if (pad.tower || G.gold < def.cost[0] || G.phase !== 'play') return null;
  G.gold -= def.cost[0]; UI.goldShown = Math.min(UI.goldShown, G.gold);
  const t = new Tower(pad, kind, G.B.pads.indexOf(pad)); G.towers.push(t); UI.ping(pad.x, pad.y, pad.z, byPlayer); return t;
}
function upgradeTower(t, byPlayer) {
  if (!t || t.lvl >= 2 || t.state !== 'active' || G.phase !== 'play') return false; const c = t.def.cost[t.lvl + 1]; if (G.gold < c) return false;
  G.gold -= c; UI.goldShown = Math.min(UI.goldShown, G.gold); t.upgrade(); UI.ping(t.x, t.y, t.z, byPlayer); return true;
}
function sellTower(t) {
  if (!t || !t.alive || G.phase !== 'play') return false; const refund = Math.round(t.spent * .6);
  G.gold += refund; t.sell(); const i = G.towers.indexOf(t); if (i >= 0) G.towers.splice(i, 1); return true;
}

const AI = { think: .15, wait: 0, last: '' };
function aiThink(dt) {
  if (G.phase !== 'play' || UI.playerActive()) return;
  AI.think -= dt; if (AI.think > 0) return; AI.think = .5;
  const B = G.B, towers = G.towers.filter(t => t.alive), empty = B.pads.filter(p => !p.tower), N = towers.length;
  const cnt = { archer: 0, bombard: 0, spire: 0, guard: 0 }; for (const t of towers) cnt[t.kind]++;
  const ideal = { archer: .36, bombard: .22, spire: .2, guard: .22 };
  const lt = G.leakTypes; let air = 0, armor = 0, swarm = 0; for (const ty in lt) { const c = (SONG_MON[ty] || MON[ty])?.cat; if (c === 'air') air += lt[ty]; else if (c === 'armor') armor += lt[ty]; else if (c === 'swarm') swarm += lt[ty]; }
  const gatePress = sat(G.leaks / 8);
  const opts = [];
  for (const kind of TOWER_KINDS) {
    const def = towerDefinition(kind);
    let need = ideal[kind] * (N + 1.6) - cnt[kind] + .35;
    if (kind === 'archer') need += air * .2 + (N === 0 ? 1 : 0);
    if (kind === 'spire') need += B.bio.song ? .09 * ((lt.rat || 0) + (lt.jinIron || 0)) : air * .12 + armor * .1;
    if (kind === 'bombard') need += armor * .08 + swarm * .06 + (N >= 2 && cnt.bombard === 0 ? .5 : 0);
    if (kind === 'guard') need += swarm * .04 + (N >= 1 && cnt.guard === 0 ? .9 : 0);
    if (need <= 0) continue;
    for (const pad of empty) {
      const cov = padCoverage(pad, def.range[0]) / (def.range[0] * 2);
      let sc = need * (.55 + cov * .5);
      const rel = pad.s / B.L;
      if (N < 2) sc *= 1 - Math.abs(rel - .42) * .9;
      sc *= 1 + gatePress * (rel - .5) * .8;
      let syn = 0;
      for (const t of towers) { const d = Math.hypot(t.x - pad.x, t.z - pad.z); if (kind === 'guard' && t.kind !== 'guard' && d < t.range + 1.5) syn += .16; if (kind !== 'guard' && t.kind === 'guard' && d < def.range[0] + 1) syn += .2; if (t.kind === kind && d < 6) syn -= .12; }
      if (kind === 'guard') { sc *= .8 + .5 * rel; for (const t of towers) if (t.kind === 'guard' && Math.abs(t.pad.s - pad.s) < 9) syn -= .5; }
      sc *= 1 + syn;
      opts.push({ sc, cost: def.cost[0], act: 'build', kind, pad });
    }
  }
  for (const t of towers) {
    if (t.state !== 'active' || t.lvl >= 2) continue;
    const c = t.def.cost[t.lvl + 1], use = sat(t.recent / 60);
    let sc = (.5 + use * .9 + (t.lvl === 0 ? .12 : 0)) * (N >= 4 ? 1.25 : .7) * (empty.length === 0 ? 1.6 : 1) * (110 / c);
    if (t.kind === 'archer') sc *= 1 + air * .06; if (t.kind === 'spire') sc *= 1 + armor * .05;
    opts.push({ sc, cost: c, act: 'up', t });
  }
  if (!opts.length) return;
  opts.sort((a, b) => b.sc - a.sc);
  let pick = opts[0];
  if (pick.cost > G.gold) {
    AI.wait += .5;
    const aff = opts.find(o => o.cost <= G.gold && o.sc > pick.sc * (AI.wait > 9 ? .45 : .8));
    if (!aff) return; pick = aff;
  }
  AI.wait = 0;
  if (pick.act === 'build') buildTower(pick.pad, pick.kind, false); else upgradeTower(pick.t, false);
  AI.think = N < 3 ? .12 : .8;
}

function setPhase(p) {
  G.phase = p; G.phaseT = 0;
  if (p === 'clear') { G.advance = true; UI.banner(victoryLabel(G.B), 3.2, false); UI.closeMenu(); }
  if (p === 'defeat') { if (G.B.bio.song) { CAM.man = false; CAM.za = null; } UI.banner(defeatLabel(G.B), 4.2, true); UI.closeMenu(); sfx('beaconOut', G.B.beacon.x, G.B.beacon.z, 1.2); fxEmbers(G.B.beacon.x, G.B.beacon.y, G.B.beacon.z, 60, .8); for (let i = 0; i < 14; i++) fxSmoke(G.B.beacon.x + rr(-.4, .4), G.B.beacon.y + rr(0, 1), G.B.beacon.z + rr(-.4, .4), rr(-.3, .3), rr(.8, 2), rr(-.3, .3), rr(2, 4), 1, 2, .2, .2, .22, .6, { drag: .5, rise: .2 }); }
  if (p === 'crumble') startCrumble();
  if (p === 'rise') startRise();
}
function startCrumble() {
  const B = G.B;
  for (const m of G.mons) if (!m.dead) { shatter(e => rigMonster(e), m, [0, 1, 0], { spread: 1.2, life: 1 }); removeMonster(m); }
  for (const f of G.men) if (!f.dead) { f.weapon = KIT.item.blade; shatter(rigDefender, f, [0, 1, 0], { spread: 1, life: 1 }); f.dead = f.gone = true; f.alive = false; if (f.flame) removeFlame(f.flame); }
  G.mons.length = 0; G.men.length = 0; G.arrows.length = 0; G.shells.length = 0; G.stuck.length = 0;
  for (const t of G.towers) {
    t.em.alive = false; LT.emitters[t.idx] = null; removeFlame(t.flame); removeFlame(t.flame2); t.flame = t.flame2 = null; t.archers.length = 0; t.alive = false; t.state = 'gone';
    let best = null, bd = 1e9; for (const p of B.pieces) if (p.kind === 'chunk') { const d = dist2(p.cx, p.cz, t.x, t.z); if (d < bd) { bd = d; best = p; } }
    if (best) best.mesh.attach(t.group);
  }
  for (const f of B.flames) removeFlame(f); B.flames.length = 0;
  for (const p of B.pieces) { p.t = 0; p.delay = .25 + rnd() * .9 + sat(.5 - (p.cx + p.cz) / (4 * B.half)) * 1.3 + (p.kind !== 'chunk' ? .2 : 0); p.vy = 0; }
  FX.groundAt = () => -500; clearFX(); setBoardCasting(B, true);
  sfx('crumble', 0, 0, 1.3); FX.shake = 1.2;
}
function startRise() {
  if (G.B) { for (const t of G.towers) { t.clearModel(false); } G.towers.length = 0; clearDebris(); disposeBoard(G.B); }
  for (let i = 0; i < LT.emitters.length; i++) LT.emitters[i] = null;
  const B = G.B = buildBoard(G.boardSeed++, G.boardIndex++);
  R.scene.add(B.group); activateBoard(B, false);
  setBoardCasting(B, true);
  for (const p of B.pieces) { p.t = 0; p.delay = sat(.5 + (p.cx + p.cz) / (4 * B.half)) * 1.7 + rnd() * .25 + (p.kind === 'chunk' ? 0 : 2.0 + rnd() * .3); p.mesh.visible = false; }
  sfx('rise', 0, 0, 1.2); UI.banner(B.bio.name, 3.6, false);
}
function activateBoard(B, lit) {
  B.flames = [];
  const b = B.beacon;
  B.beaconFlame = addFlame({ x: b.x, y: b.y - .12, z: b.z, size: B.bio.beaconSize || 2.3, layers: 3, embers: 2.6, glow: 1.1, smoke: 5, on: lit ? 1 : 0 }); B.flames.push(B.beaconFlame);
  for (const f of B.fires) B.flames.push(addFlame(Object.assign({ x: f.x, y: f.y, z: f.z, size: f.size, embers: .5, glow: .8, on: lit ? 1 : 0 }, f.fx)));
  LT.beaconPos = b; LT.beaconOn = lit ? 1 : 0; LT.beaconLevel = 1; LT.envSrc = B.env.slice(0, LT.env.length); LT.envK = lit ? 1 : 0; setBiomeLook(B, lit);
  FX.groundAt = B.heightAt;
  G.padCov = null;
}
function beginBattle(first) {
  const B = G.B;
  if (B.bio.duel) { initDuel(B); return; }
  resetHeroes(B);
  G.maxLives = HQ_HEALTH[HERO.level];
  G.lives = G.maxLives; G.gold = 300 + 80 * G.level; G.bountyMul = 1 + .18 * G.level; G.dmgMul = 1.55 + .2 * G.level; G.press = lerp(G.press, 1, .5); UI.goldShown = G.gold; G.k = 0; G.leaks = 0; G.leakTypes = {}; G.spawning = false; G.bossWave = false; G.nextIn = first ? .9 : 1.6; G.queue = []; AI.think = .15; AI.wait = 0;
  const n = 4 + Math.min(3, G.level);
  for (let i = 0; i < n; i++) spawnMonster(i === n - 1 && G.level > 0 ? 'knight' : 'skel', { s: B.cave.s + 2.2 + i * 1.15, lat: rr(-.7, .7), hpMul: 1 + .22 * G.level });
  G.dualWave = prepareDualWave();
  if (G.dualWave) G.nextIn = DUAL_WAVE_WAIT;
  G.phase = 'play'; G.phaseT = 0;
  initHeadquartersDefense(B);
}
function updatePhase(dt) {
  G.phaseT += dt; const B = G.B, t = G.phaseT;
  updateBiomeLook(dt); LT.envK = damp(LT.envK, G.phase === 'crumble' ? 0 : (G.phase === 'rise' && t < 2.4 ? 0 : 1), 2, dt); LT.beaconMul = damp(LT.beaconMul, B.bio.beacon || 1, 2, dt);
  const want = G.phase === 'defeat' ? 0 : (G.phase === 'rise' ? (t > B.igniteAt ? 1 : 0) : 1);
  LT.beaconOn = damp(LT.beaconOn, want, want ? 3 : 1.6, dt);
  LT.beaconLevel = damp(LT.beaconLevel, G.lives / G.maxLives, 3, dt);
  if (B.beaconFlame) { const f = B.beaconFlame, lv = LT.beaconLevel; f.on = LT.beaconOn; f.size = (B.bio.beaconSize || 2.35) * (.42 + .58 * lv) * (1 - .32 * LT.beaconGutter); f.embers = 1 + 2 * lv + 6 * LT.beaconGutter; }
  for (let i = 1; i < B.flames.length; i++) B.flames[i].on = LT.beaconOn;
  if (B.bio.duel) return;
  updateSongGate(B, dt, G.lives, G.maxLives, G.phase);
  updateObjectiveDamage(B, dt, G.lives, G.maxLives, G.phase);
  if (G.phase === 'clear') { if (t > 2.6) setPhase('crumble'); }
  else if (G.phase === 'defeat') {
    for (const tw of G.towers) { tw.em.on = damp(tw.em.on, 0, 1.5 + tw.idx * .15, dt); if (tw.flame) tw.flame.on = tw.em.on; if (tw.flame2) tw.flame2.on = tw.em.on; }
    if (t > 4.4) { G.boardIndex = B.index; G.advance = false; G.press = Math.max(.8, G.press * .85); G.run++; setPhase('crumble'); }
  } else if (G.phase === 'crumble') {
    let done = true;
    for (const p of B.pieces) {
      const u = t - p.delay;
      if (u < 0) { p.mesh.position.set(p.cx + rr(-.03, .03) * sat(t * 2), p.cy, p.cz + rr(-.03, .03) * sat(t * 2)); done = false; continue; }
      const y = p.cy - 9 * u * u - u * 1.2; p.mesh.position.set(p.cx, y, p.cz); p.mesh.rotation.set(p.spin.x * u * .5, p.spin.y * u * .25, p.spin.z * u * .5);
      if (!p.dusted) { p.dusted = true; fxDust(p.cx, 0, p.cz, 5, 2.2, { speed: 2.5, life: 1.4 }); FX.shake = Math.min(1, FX.shake + .12); }
      if (y > -60) done = false; else p.mesh.visible = false;
    }
    if (done || t > 5.2) { if (G.advance) { G.level++; G.advance = false; } setPhase('rise'); }
  } else if (G.phase === 'rise') {
    let done = true;
    for (const p of B.pieces) {
      if (p.hiddenOnRise) continue;
      const u = (t - p.delay) / (p.kind === 'chunk' ? 1.15 : .8);
      if (u < 0) { done = false; continue; }
      p.mesh.visible = true;
      if (u >= 1) { p.mesh.position.set(p.cx, p.cy, p.cz); p.mesh.rotation.set(0, 0, 0); if (!p.set) { p.set = true; if (p.kind !== 'chunk') { fxDust(p.cx, p.cy + .2, p.cz, 12, 2.2, { speed: 3 }); FX.shake = Math.min(1, FX.shake + .3); sfx('hammer', p.cx, p.cz, 1, .1); } } continue; }
      done = false; const e = easeOut(u), k = 1 - e;
      if (p.kind === 'chunk') { p.mesh.position.set(p.cx, p.cy - 30 * k, p.cz); p.mesh.rotation.set(p.spin.x * k * .7, p.spin.y * k * .5, p.spin.z * k * .7); }
      else { const d = 1 - u * u; p.mesh.position.set(p.cx, p.cy + 16 * d, p.cz); p.mesh.rotation.set(0, 0, 0); }
    }
    if (done && !B.igniteAt) { B.igniteAt = t + .25; }
    if (B.igniteAt && t > B.igniteAt && !B.lit) { B.lit = true; sfx('ignite', B.beacon.x, B.beacon.z, 1.3, 1); lightFlash(B.beacon.x, B.beacon.y + 1, B.beacon.z, 0xffa050, 2600, .7, 60); fxEmbers(B.beacon.x, B.beacon.y, B.beacon.z, 50, .6); FX.shake = .5; }
    if (B.lit && t > B.igniteAt + .7) { setBoardCasting(B, false); beginBattle(false); }
  }
}


const HERO_INFO = {
  yue: { name: '岳飞', skill: '举旗集火', flag: '精忠报国', cooldown: 19, color: 0xa83b2e, role: 'heavy' },
  li: { name: '李彦仙', skill: '陕州坚守', flag: '中流砥柱', cooldown: 20, color: 0x365a77, role: 'armored' },
  zhang: { name: '张荣', skill: '缩头滩伏击', cooldown: 21, color: 0x387065, role: 'militia' },
};
const HERO = { level: 1, recruited: new Set(), units: {}, selected: null, aim: null, mark: null, kits: {}, note: '', noteUntil: 0 };
const ZHANG_AMBUSH_RADIUS = 4.4;
const HERO_ATTACK = {
  yue: { range: 1.95, damage: 18, duration: .64, recovery: .45 },
  zhang: { range: 6, damage: 15, duration: .75, recovery: .55, ranged: true },
};

function heroStation(B, s, side) {
  const p = pathAt(B, s, {}), x = p.x - p.tz * side, z = p.z + p.tx * side;
  return { x, z, y: B.heightAt(x, z), s, yaw: Math.atan2(-p.tx, -p.tz) };
}

function resetHeroes(B) {
  HERO.level = 1;
  HERO.recruited.clear();
  const ambushS = B.cross ? B.cross.j * PATH_STEP : B.L * .48;
  const stations = { yue: heroStation(B, B.L * .57, 1),
    li: heroStation(B, B.L - 10, 1.42), zhang: heroStation(B, ambushS, 2.85) };
  HERO.units = Object.fromEntries(Object.entries(stations).map(([id, station]) => [id, {
    ...station, id, station, songRole: HERO_INFO[id].role, scale: 1.14, cd: 0, active: 0,
    hp: 165, maxHp: 165, rad: .34, retreat: false, flash: 0, flinch: 0, atk: -1, mv: 0, ph: 0,
  }]));
  const li = HERO.units.li;
  Object.assign(li, heroStation(B, li.s, .15));
  li.post = { x: li.x, y: li.y, z: li.z, s: li.s, yaw: li.yaw };
  HERO.units.zhang.site = pathAt(B, ambushS, {});
  installCustomHero(B, customHeroProfile);
  HERO.selected = HERO.aim = HERO.mark = null;
  HERO.noteUntil = 0;
}

function rallyHeroes() {
  for (const id of HERO.recruited) {
    const unit = HERO.units[id];
    if (!unit.retreat) continue;
    Object.assign(unit, unit.post || unit.station, { retreat: false, hp: unit.maxHp, flash: 0, flinch: 0, active: 0, hitIn: 0 });
  }
}

function retreatHero(unit) {
  Object.assign(unit, { hp: 0, retreat: true, active: 0, destination: null, attackTarget: null, atk: -1, draw: 0, mv: 0 });
  if (HERO.selected === unit.id) HERO.selected = null;
  if (HERO.aim === unit.id) HERO.aim = null;
  if (unit.id === 'yue') HERO.mark = null;
  fxDust(unit.x, unit.y, unit.z, 9, .62);
  heroNote(`${HERO_INFO[unit.id].name}重伤后撤 · 下波归队`);
}

function heroMeleeReach(monster, unit) {
  return !unit.retreat && Math.abs(monster.y - unit.y) < 1.15 &&
    dist2(monster.x, monster.z, unit.x, unit.z) < (monster.rad + unit.rad + .65) ** 2;
}

function heroNote(note) {
  HERO.note = note;
  HERO.noteUntil = G.t + 3;
  const status = document.getElementById('hero-status');
  if (status) status.textContent = note;
}

const heroAvailable = unit => unit && HERO.recruited.has(unit.id) && !unit.retreat && unit.cd <= 0 && G.phase === 'play' && !G.paused;
function useHero(id) {
  const unit = HERO.units[id];
  if (!heroAvailable(unit)) return false;
  UI.closeMenu();
  if (id === 'custom') return castCustomHero(unit);
  if (id === 'yue') {
    HERO.aim = HERO.aim === id ? null : id;
    heroNote(HERO.aim ? '点选敌军，让射程内的弩楼集火。' : '已取消选敌');
    return true;
  }
  HERO.aim = null;
  unit.cd = HERO_INFO[id].cooldown;
  unit.active = id === 'li' ? 7 : 8;
  if (id === 'zhang') unit.fleetAge = 0;
  heroNote(id === 'li' ? '陕州坚守 · 同时拦截四名敌军' : '缩头滩伏击 · 减速经过的敌军');
  sfx('horn', unit.x, unit.z, .75);
  return true;
}

function markHeroTarget(monster) {
  const yue = HERO.units.yue;
  if (!HERO.aim || !heroAvailable(yue) || !monster?.vis || monster.dead || monster.dying || monster.hp <= 0) return false;
  HERO.mark = { monster, end: G.t + 7 };
  HERO.aim = null;
  yue.cd = HERO_INFO.yue.cooldown;
  yue.active = 7;
  sfx('horn', yue.x, yue.z, .8);
  heroNote('精忠报国 · 弩楼已标记目标');
  return true;
}

function heroArcherTarget(tower, range) {
  const mark = HERO.mark, monster = mark?.monster;
  if (!monster || G.t >= mark.end || monster.dead || monster.hp <= 0 || monster.dying || !monster.vis) return null;
  return dist2(tower.x, tower.z, monster.x, monster.z) <= range ** 2 ? monster : null;
}

function heroArrowArmor(tower, monster, armor) {
  return tower?.kind === 'archer' && HERO.mark?.monster === monster && G.t < HERO.mark.end ? lerp(armor, 1, .48) : armor;
}

function heroAttackImpact(id, target, dx, dz) {
  const x = target.x - dx * target.rad * .45;
  const y = target.y + Math.max(.45, target.hitH);
  const z = target.z - dz * target.rad * .45;
  if (id === 'yue') {
    fxTimed(5, x, y, z, 1.45, 1.1, 4.3, 2.5, .85, .9, .15);
    fxSparks(x, y, z, 4, 3.1, 3.5, 1.9, .55, { size: .078 });
  } else if (id === 'li') {
    fxTimed(5, x, y, z, 1.15, 1.15, 1.35, 2.9, 4.2, .85, .16);
    fxSparks(x, y, z, 3, 2.2, 1.3, 2.6, 3.9, { size: .075 });
  } else if (id === 'zhang' || id === 'custom') {
    fxTimed(5, x, y, z, .95, .95, .85, 3.7, 2.9, .86, .14);
    fxSparks(x, y, z, 3, 2.6, .85, 3.3, 2.45, { size: .064 });
  }
}

function updateHeroAttack(unit, attack, dt) {
  const inRange = monster => monster?.vis && !monster.dead && !monster.dying && monster.hp > 0 &&
    (attack.ranged || (!monster.fly && Math.abs(monster.y - unit.y) < 1.15)) &&
    dist2(unit.x, unit.z, monster.x, monster.z) <= attack.range ** 2;
  unit.attackWait = Math.max(0, (unit.attackWait || 0) - dt);
  if (unit.retreat) return;
  if (unit.atk < 0 && unit.attackWait <= 0) {
    let nearest = Infinity;
    for (const monster of G.mons) {
      if (!inRange(monster)) continue;
      const distance = dist2(unit.x, unit.z, monster.x, monster.z);
      if (distance >= nearest) continue;
      nearest = distance;
      unit.attackTarget = monster;
    }
    if (unit.attackTarget) unit.atk = 0;
  }
  if (unit.atk < 0) return;
  const target = unit.attackTarget;
  const dx = target.x - unit.x, dz = target.z - unit.z;
  unit.yaw = angDamp(unit.yaw, Math.atan2(dx, dz), 14, dt);
  const before = unit.atk;
  unit.atk += dt / attack.duration;
  if (attack.ranged) {
    unit.draw = unit.atk < .52 ? Math.min(1, unit.atk / .52) : 0;
    unit.pitch = -clamp(Math.atan2(target.y + target.hitH - unit.y - 1.2, Math.hypot(dx, dz)), -.55, .55);
  }
  if (before < .52 && unit.atk >= .52 && inRange(target)) {
    if (attack.ranged) {
      shootArrow(unit.x + Math.sin(unit.yaw) * .45, unit.y + 1.2, unit.z + Math.cos(unit.yaw) * .45, target, attack.damage, null, unit.id);
      sfx('bow', unit.x, unit.z, .56);
    } else {
      strike(unit, target, attack.damage, true);
    }
  }
  if (unit.atk >= 1) {
    unit.atk = -1;
    unit.draw = 0;
    unit.attackTarget = null;
    unit.attackWait = attack.recovery;
  }
}

function orderHeroMove(unit, point) {
  if (dist2(unit.x, unit.z, point.x, point.z) < .05 ** 2) {
    unit.destination = null;
    unit.mv = 0;
    return;
  }
  const B = G.B;
  const s = pathNear(B, point.x, point.z, unit.s, B.n).s;
  unit.destination = { ...point, s, yaw: Math.atan2(point.x - unit.x, point.z - unit.z) };
  unit.atk = -1;
  unit.draw = 0;
  unit.attackTarget = null;
}

function updateHeroMove(unit, dt) {
  const destination = unit.destination;
  if (!destination || unit.retreat || dt <= 0) return;
  const dx = destination.x - unit.x, dz = destination.z - unit.z;
  const distance = Math.hypot(dx, dz), move = 4.4 * dt;
  if (distance <= move) {
    Object.assign(unit, destination);
    if (unit.id === 'li' || unit.id === 'custom') unit.post = destination;
    unit.destination = null;
    unit.mv = 0;
    return;
  }
  unit.x += dx / distance * move;
  unit.z += dz / distance * move;
  unit.y = G.B.heightAt(unit.x, unit.z);
  unit.yaw = destination.yaw;
  unit.mv = 1;
  unit.ph += move * 6;
}

function updateHeroes(dt) {
  if (G.phase !== 'play') return;
  const { yue, li, zhang, custom } = HERO.units;
  for (const unit of Object.values(HERO.units)) {
    unit.cd = Math.max(0, unit.cd - dt);
    unit.active = Math.max(0, unit.active - dt);
    unit.flash = Math.max(0, unit.flash - dt * 4);
    unit.flinch = Math.max(0, unit.flinch - dt * 4.5);
  }
  for (const id of HERO.recruited) updateHeroMove(HERO.units[id], dt);
  if (HERO.recruited.has('yue') && !yue.destination) updateHeroAttack(yue, HERO_ATTACK.yue, dt);
  if (HERO.recruited.has('zhang') && !zhang.destination) updateHeroAttack(zhang, HERO_ATTACK.zhang, dt);
  if (custom && HERO.recruited.has('custom') && !custom.destination) {
    updateHeroAttack(custom, custom.profile.role === 'archer' ? HERO_ATTACK.zhang : HERO_ATTACK.yue, dt);
  }
  for (const monster of G.mons) monster.heroBlock = false;
  if (HERO.recruited.has('li') && !li.retreat && !li.destination) {
    const limit = li.active > 0 ? 4 : 1;
    const threats = G.mons.filter(m => !m.dead && !m.dying && !m.fly && m.vis && m.hp > 0 &&
      (m.branch?.independent || (!m.branch && Math.abs(m.s - li.s) < 1.55)) && dist2(m.x, m.z, li.x, li.z) < 2.15 ** 2)
      .sort((a, b) => b.prog - a.prog).slice(0, limit);
    for (const m of threats) {
      m.heroBlock = true;
      li.hp -= m.def.dmg * (m.def.boss ? 1.05 : .85) * dt;
    }
    if (threats.length) {
      const target = threats[0];
      li.yaw = angDamp(li.yaw, Math.atan2(target.x - li.x, target.z - li.z), 8, dt);
      li.flash = .32;
      li.ph = (li.ph + dt * 5) % TAU;
      li.atk = (li.atk < 0 ? 0 : li.atk + dt * 1.5) % 1;
      li.hitIn = (li.hitIn || 0) - dt;
      if (li.hitIn <= 0) { li.hitIn = .85; hitMonster(target, li.active > 0 ? 18 : 12, 'sword', 0, 0, null, true, li.id); }
      if (li.hp <= 0) {
        retreatHero(li);
        for (const m of threats) m.heroBlock = false;
      }
    } else li.atk = -1;
  }
  if (zhang.active > 0) {
    zhang.fleetAge += dt;
    const site = zhang.site;
    for (const m of G.mons) {
      if (!m.dead && !m.fly && m.vis && dist2(site.x, site.z, m.x, m.z) < ZHANG_AMBUSH_RADIUS ** 2) {
        if (m.slowF < .58) m.slowF = .58;
        m.slowT = Math.max(m.slowT, 1.05);
      }
    }
  }
}

function heroKit(id) {
  if (HERO.kits[id]) return HERO.kits[id];
  const info = HERO_INFO[id];
  const standard = new PartBatch(S => {
    S.seg([0, 0, 0], [0, 2.74, 0], .037, .025, COL.woodL, { n: 6, l: L_WOOD });
    S.ico(.086, 0, 2.72, 0, COL.gold, { d: 0, l: L_METAL });
    clothPanel(S, { x0: .04, x1: .82, yTop: 2.56, len: 1.02, z: 0, col: C(info.color), col2: COL.gold, nx: 5, ny: 4, rag: .26, sway: .73, rng: makeRng(info.color) });
  }, 1, { rad: 1.2 });
  HERO.kits[id] = standard;
  return standard;
}

function drawHeroes() {
  for (const unit of Object.values(HERO.units)) {
    if (!HERO.recruited.has(unit.id) || unit.retreat) continue;
    unit.bow = unit.id === 'zhang' || unit.profile?.role === 'archer';
    unit.weapon = unit.bow ? null : KIT.item.blade;
    unit.shield = unit.id === 'li' ? KIT.item.shieldH : null;
    unit.tint = unit.appearance?.tint ?? (unit.id === 'li' ? [.82, 1, 1.2] : unit.id === 'zhang' ? [.84, 1.13, .97] : [1.16, .86, .76]);
    rigDefender(unit);
    const shift = unit.id === 'yue' && unit.active > 0 ? .35 : 0;
    heroKit(unit.id).put(xf(_M[24], null, unit.x - .75, unit.y + shift, unit.z + .37, 0, unit.yaw - .7, 0), 0, unit.appearance?.tint);
    G.hbars.push({ x: unit.x, y: unit.y + 2.34, z: unit.z, f: unit.hp / unit.maxHp, man: true, name: HERO_INFO[unit.id].name, hero: true, custom: unit.id === 'custom' });
    if (unit.id === 'custom' && unit.active > 0) drawCustomCast(unit);
  }
  const zhang = HERO.units.zhang;
  if (zhang?.active > 0) drawZhangAmbush(zhang);
}

let zhangBoat;
function drawZhangAmbush(zhang) {
  const B = G.B, { site, fleetAge } = zhang;
  if (!zhang.ambushEdge) {
    zhang.ambushEdge = Array.from({ length: 48 }, (_, i) => {
      const angle = i * TAU / 48;
      const x = site.x + Math.cos(angle) * ZHANG_AMBUSH_RADIUS;
      const z = site.z + Math.sin(angle) * ZHANG_AMBUSH_RADIUS;
      const water = (B.ford || B.bio.standard) && B.dStrAt(x, z) < 1.45 ? B.wlc : -Infinity;
      return [x, Math.max(B.heightAt(x, z), water) + .13, z];
    });
  }
  const edge = zhang.ambushEdge;
  for (let i = 0; i < edge.length; i += 3) {
    const a = edge[i], b = edge[i + 1], c = edge[i + 2];
    const opacity = .61 + .24 * Math.sin(fleetAge * 4 - i * TAU / edge.length);
    FX.segs.push(...a, .07, ...b, .07, .48, 2.45, 2.1, opacity);
    FX.segs.push(...b, .07, ...c, .07, .48, 2.45, 2.1, opacity);
  }
  if (!(B.ford || B.bio.standard) || !B.cross || !B.SP.length) return;
  if (!zhangBoat) zhangBoat = new PartBatch(S => {
    S.box(.68, .24, 1.38, 0, .12, 0, C(0x533425), { l: L_WOOD });
    for (const sign of [-1, 1]) {
      S.seg([-.35, .21, sign * .63], [0, .33, sign * 1.04], .076, .058, COL.woodL, { n: 5, l: L_WOOD });
      S.seg([.35, .21, sign * .63], [0, .33, sign * 1.04], .076, .058, COL.woodL, { n: 5, l: L_WOOD });
    }
    S.box(.67, .07, .19, 0, .25, 0, COL.woodL, { l: L_WOOD });
    S.seg([-.77, .08, -.34], [.19, .36, .34], .032, .027, COL.woodL, { n: 4, l: L_WOOD });
  }, 2, { rad: 1.22 });
  for (let i = 0; i < 2; i++) {
    const start = clamp(B.cross.i - 9 + i * 3, 0, B.SP.length - 3);
    const end = clamp(B.cross.i + 2 + i * 3, start + 1, B.SP.length - 1);
    const u = lerp(start, end, easeOut(sat((fleetAge - i * .58) / 3.3)));
    const index = Math.min(end - 1, Math.floor(u)), t = u - index;
    const a = B.SP[index], b = B.SP[index + 1];
    const yaw = Math.atan2(b[0] - a[0], b[1] - a[1]);
    const x = lerp(a[0], b[0], t), z = lerp(a[1], b[1], t), y = lerp(B.swl[index], B.swl[index + 1], t) + .07;
    zhangBoat.put(xf(_M[24], null, x, y + .035 * Math.sin(fleetAge * 4 + i), z, .065 * Math.sin(fleetAge * 4), yaw, .07 * Math.cos(fleetAge * 3)));
  }
}

const HQ_UPGRADES = [0, 100, 160];
function upgradeHeadquarters() {
  if (G.phase !== 'play' || G.paused || G.B.hqBuild || HERO.level >= 3) return false;
  const cost = HQ_UPGRADES[HERO.level];
  if (G.gold < cost) return false;
  G.gold -= cost;
  HERO.level++;
  const maxLives = HQ_HEALTH[HERO.level];
  G.lives += maxLives - G.maxLives;
  G.maxLives = maxLives;
  G.B.hqBuild = { start: G.t, last: 0 };
  const { base, wings } = headquartersPlan(G.B);
  for (const wing of wings) fxDust(wing.x, wing.y + .1, wing.z, 7, .68, { speed: 1.5 });
  sfx('hammer', base.x, base.z, .9);
  return true;
}

function recruitHero(id) {
  if (G.phase !== 'play' || G.paused || !HERO_INFO[id] || HERO.recruited.has(id) || HERO.recruited.size >= HERO.level) return false;
  HERO.recruited.add(id);
  heroNote(`${HERO_INFO[id].name}已入阵`);
  return true;
}

const CUSTOM_HERO_KEY = 'cinderwatch.customHero.v1';
const CUSTOM_HERO_DEFAULT = { name: '沈青', skill: '霜阵', role: 'archer', effect: 'slow', power: 40, radius: 4, cooldown: 20, outfit: 'militia', color: '#8062a5' };
const CUSTOM_OUTFITS = { militia: 'zhang', armored: 'li', heavy: 'yue' };
const CUSTOM_EFFECTS = {
  damage: { min: 15, max: 45, initial: 30, unit: '点伤害', color: [3.5, 1.45, .6] },
  slow: { min: 20, max: 60, initial: 40, unit: '%减速 · 4秒', color: [.65, 2.2, 3.4] },
  heal: { min: 20, max: 65, initial: 40, unit: '点治疗', color: [.55, 3.4, 1.6] },
};

function normalizeCustomHero(value) {
  if (!value || typeof value !== 'object') return null;
  const shortText = (text, limit) => typeof text === 'string' ? Array.from(text.trim()).slice(0, limit).join('') : '';
  const name = shortText(value.name, 6), skill = shortText(value.skill, 8);
  if (!name || !skill) return null;
  const effect = Object.hasOwn(CUSTOM_EFFECTS, value.effect) ? value.effect : 'slow';
  const { min, max, initial } = CUSTOM_EFFECTS[effect];
  const number = (raw, low, high, fallback) => typeof raw === 'number' && Number.isFinite(raw) ? clamp(Math.round(raw), low, high) : fallback;
  return { name, skill, effect, role: value.role === 'archer' ? 'archer' : 'sword',
    power: number(value.power, min, max, initial), radius: number(value.radius, 2, 5, 4), cooldown: number(value.cooldown, 16, 32, 20),
    outfit: Object.hasOwn(CUSTOM_OUTFITS, value.outfit) ? value.outfit : value.role === 'archer' ? 'militia' : 'armored',
    color: typeof value.color === 'string' && /^#[0-9a-f]{6}$/i.test(value.color) ? value.color.toLowerCase() : CUSTOM_HERO_DEFAULT.color };
}

function applyCustomAppearance(unit, { outfit, color }) {
  const rgb = C(Number.parseInt(color.slice(1), 16));
  unit.songRole = outfit;
  unit.appearance = { outfit, color, tint: rgb.map(channel => .5 + 1.35 * Math.sqrt(channel)) };
}

let customHeroProfile = null;
try { customHeroProfile = normalizeCustomHero(JSON.parse(localStorage.getItem(CUSTOM_HERO_KEY))); } catch {}

function installCustomHero(B, profile) {
  if (!profile) return;
  const ranged = profile.role === 'archer';
  const station = heroStation(B, B.L * .69, ranged ? 2.2 : .4);
  HERO_INFO.custom = { ...profile, color: 0xa9a1a9 };
  const unit = HERO.units.custom = { ...station, id: 'custom', station, profile,
    scale: 1.14, cd: 0, active: 0, hp: 165, maxHp: 165, rad: .34, retreat: false, flash: 0, flinch: 0, atk: -1, mv: 0, ph: 0 };
  applyCustomAppearance(unit, profile);
}

function castCustomHero(unit) {
  const { skill, effect, power, radius, cooldown } = unit.profile;
  const inRange = target => dist2(unit.x, unit.z, target.x, target.z) <= radius ** 2;
  const color = CUSTOM_EFFECTS[effect].color;
  let affected = 0;
  if (effect === 'heal') {
    for (const id of HERO.recruited) {
      const ally = HERO.units[id];
      if (ally.retreat || ally.hp >= ally.maxHp || !inRange(ally)) continue;
      ally.hp = Math.min(ally.maxHp, ally.hp + power);
      fxTimed(5, ally.x, ally.y + 1.1, ally.z, 1.3, 1.3, ...color, .8, .22);
      affected++;
    }
  } else {
    for (const enemy of G.mons) {
      if (!enemy.vis || enemy.dead || enemy.dying || enemy.hp <= 0 || !inRange(enemy)) continue;
      if (effect === 'damage') hitMonster(enemy, power, 'blast', 0, 0, null);
      else slowMonster(enemy, power / 100, 4);
      if (affected < 8) fxTimed(5, enemy.x, enemy.y + enemy.hitH, enemy.z, 1.1, 1.1, ...color, .85, .22);
      affected++;
    }
  }
  if (!affected) {
    heroNote(effect === 'heal' ? '范围内没有受伤的武将' : '范围内没有可选敌军');
    return false;
  }
  unit.cd = cooldown;
  unit.active = .9;
  const points = 24;
  unit.castEdge = Array.from({ length: points }, (_, i) => {
    const angle = i * TAU / points;
    const x = unit.x + radius * Math.cos(angle), z = unit.z + radius * Math.sin(angle);
    return [x, G.B.heightAt(x, z) + .15, z];
  });
  heroNote(`${skill} · ${effect === 'heal' ? '治疗' : '命中'} ${affected} 人`);
  sfx('horn', unit.x, unit.z, .65);
  return true;
}

function drawCustomCast(unit) {
  const edge = unit.castEdge;
  const color = CUSTOM_EFFECTS[unit.profile.effect].color;
  for (let i = 0; i < edge.length; i++) FX.segs.push(...edge[i], .07, ...edge[(i + 1) % edge.length], .07, ...color, unit.active);
}

// 完颜娄室：鸣镝点塔和两轮轻骑增援。
const LOUSHI_AIM = 2.65, LOUSHI_STUN = 4.5;
const LOUSHI_REINFORCEMENTS = [3.8, 10.5];

function initLoushi() {
  return { readyIn: 1.1, age: 0, wave: 0, target: null, drawTime: 0, damage: 0,
    recover: 0, shot: null, locked: false, pose: 0, pitch: 0, muzzle: null };
}

function loushiTowerHeight(tower) { return tower.y + (tower.mounts?.top ?? 2.4); }

function loushiTarget(m) {
  let target = null, best = Infinity;
  for (const tower of G.towers) {
    if (!tower.alive || tower.kind !== 'archer' || tower.state !== 'active' || tower.stun > 0) continue;
    const d = dist2(m.x, m.z, tower.x, tower.z);
    if (d < best && d <= (tower.range + .18) ** 2) { target = tower; best = d; }
  }
  return target;
}

function loushiReinforce(m, wave) {
  const B = G.B, branch = B.reinforcement?.path, n = wave ? 6 : 4;
  const hpMul = (m.maxHp / m.def.hp) * 1.08;
  const touched = new Set();
  for (let i = 0; i < n; i++) {
    const entry = branch ? (i + wave) % 2 : 0;
    const rank = Math.floor(i / (branch ? 2 : 1));
    const s = (entry ? branch.startS : Math.max(.35, B.cave.s)) + .55 + rank * .82;
    spawnMonster('rat', { entry, s, lat: rank % 2 ? -.58 : .58, hpMul });
    touched.add(entry);
  }
  for (const entry of touched) {
    const start = entry ? B.reinforcement : B.cave;
    sfx('horn', start.x, start.z, .85);
    fxDust(start.x, start.y + .06, start.z, 7, .95, { speed: 2.1 });
  }
}

function interruptLoushi(m, dmg) {
  const a = m.loushi;
  if (!a?.target || (a.damage += dmg) < clamp(m.maxHp * .055, 45, 125)) return;
  a.target = null;
  a.recover = .75;
  a.readyIn = 4.4;
  m.flinch = 1;
  sfx('clash', m.x, m.z, 1);
  fxSparks(m.x, m.y + m.hitH, m.z, 12, 3.7, 3, 1.9, .65, { size: .078 });
}

function updateLoushi(m, dt) {
  const a = m.loushi;
  if (!m.vis || G.phase !== 'play') {
    a.target = a.shot = null;
    a.locked = false;
    a.pose = damp(a.pose, 0, 11, dt);
    return false;
  }
  a.age += dt;
  const nextWave = LOUSHI_REINFORCEMENTS[a.wave];
  if (nextWave !== undefined && a.age >= nextWave && G.mons.length <= 78) loushiReinforce(m, a.wave++);
  if (a.shot) {
    const shot = a.shot;
    shot.elapsed += dt;
    if (shot.elapsed >= shot.duration) {
      a.shot = null;
      if (shot.tower.alive) {
        shot.tower.stun = Math.max(shot.tower.stun || 0, LOUSHI_STUN);
        sfx('clash', shot.x, shot.z, .95);
        fxSparks(shot.x, shot.y, shot.z, 15, 4.8, 4, .75, .28, { size: .075 });
        fxTimed(5, shot.x, shot.y, shot.z, 2.2, 2.2, 3.4, .38, .16, .95, .35);
        fxDust(shot.x, shot.y, shot.z, 5, .55, { speed: 1.7 });
      }
    }
  }
  if (a.target && !a.target.alive) {
    a.target = null;
    a.recover = .35;
    a.readyIn = 1.2;
  }
  if (a.target) {
    const tower = a.target;
    a.drawTime += dt;
    a.pose = sat(a.drawTime / .42);
    a.pitch = Math.atan2(loushiTowerHeight(tower) - (m.y + m.hitH), Math.hypot(tower.x - m.x, tower.z - m.z));
    if (a.drawTime >= LOUSHI_AIM) {
      const muzzle = a.muzzle ?? { x: m.x, y: m.y + m.hitH, z: m.z };
      const x = tower.x, y = loushiTowerHeight(tower), z = tower.z;
      const duration = clamp(Math.hypot(x - muzzle.x, z - muzzle.z) / 19, .2, .5);
      a.shot = { tower, x, y, z, muzzle, elapsed: 0, duration };
      a.target = null;
      a.recover = Math.max(.55, duration);
      a.readyIn = 5.5;
      sfx('bow', m.x, m.z, 1.25);
    }
  } else if (a.recover > 0) {
    a.recover -= dt;
    a.pose = damp(a.pose, 0, 11, dt);
  } else {
    a.pose = 0;
    a.readyIn -= dt;
    if (a.readyIn <= 0) {
      a.target = loushiTarget(m);
      if (a.target) {
        a.drawTime = a.damage = 0;
        m.atk = -1;
        sfx('horn', m.x, m.z, .62, .16);
      } else a.readyIn = .22;
    }
  }
  a.locked = !!a.target || a.recover > 0;
  if (a.locked) {
    m.ks = m.kl = m.vf = m.spdNow = 0;
    m.mv = damp(m.mv, 0, 15, dt);
  }
  return a.locked;
}

function drawLoushiEffects(m) {
  const a = m.loushi;
  if (!a || m.hp <= 0 || G.phase !== 'play') return;
  const tower = a.target || a.shot?.tower;
  if (tower?.alive) {
    const pulse = .5 + .5 * Math.sin(G.t * 13), y = loushiTowerHeight(tower) + .62, r = .52;
    const age = sat(a.drawTime / LOUSHI_AIM), angle = G.t * .75;
    const cos = Math.cos(CAM.yaw), sin = Math.sin(CAM.yaw);
    // Four red brackets around the roof stay readable as the camera turns.
    for (let i = 0; i < 4; i++) {
      const t = i * HPI + angle, p = t + .24, q = t + 1.06;
      FX.segs.push(tower.x + r * cos * Math.cos(p), y + r * Math.sin(p), tower.z - r * sin * Math.cos(p), .053,
        tower.x + r * cos * Math.cos(q), y + r * Math.sin(q), tower.z - r * sin * Math.cos(q), .053,
        3.1, .13, .085, .8 + .18 * pulse);
    }
    FX.add.push(tower.x, y, tower.z, 1.55, 1.55, 0, 0, 2.7, .1, .065, .59 + age * .28, 0, 0, 0, 0);
    FX.add.push(tower.x, tower.y + .08, tower.z, 4.7, 4.7, 0, 0, 2.6, .13, .075, .85, 4, 0, .48 + pulse * .06, 1);
  }
  const shot = a.shot;
  if (!shot) return;
  const at = f => {
    const p = sat(f), o = shot.muzzle;
    return [lerp(o.x, shot.x, p), lerp(o.y, shot.y, p) + .86 * p * (1 - p), lerp(o.z, shot.z, p)];
  };
  const u = shot.elapsed / shot.duration;
  const [x, y, z] = at(u), [px, py, pz] = at(u - .21);
  const dx = shot.x - shot.muzzle.x, dy = shot.y - shot.muzzle.y + .86 * (1 - 2 * u), dz = shot.z - shot.muzzle.z;
  const facing = xf(_M[22], null, x, y, z, 0, Math.atan2(dx, dz), 0, 1.35, 1.35, 1.35);
  KIT.arrow.put(xf(_M[23], facing, 0, 0, 0, -Math.atan2(dy, Math.hypot(dx, dz)), 0, 0));
  FX.segs.push(px, py, pz, .023, x, y, z, .077, 3.8, .33, .17, .9);
}

const PU_APPROACH = 4.4, PU_UNLOAD = .95, PU_INTERVAL = .24, PU_RETREAT = 3.2;
const PU_LANDING_PARTY = [
  { type: 'puluhun', ahead: 0, lat: .18, deckX: 0, deckZ: .57 },
  { type: 'skel', ahead: -.60, lat: -.53, deckX: -.30, deckZ: -.15 },
  { type: 'skel', ahead: -.80, lat: .57, deckX: .30, deckZ: -.23 },
  { type: 'skel', ahead: -1.20, lat: -.24, deckX: 0, deckZ: -.72 },
];

function puStreamAt(B, u) {
  const i = clamp(Math.floor(u), 0, B.SP.length - 2), t = sat(u - i);
  const a = B.SP[i], b = B.SP[i + 1];
  return { x: lerp(a[0], b[0], t), y: lerp(B.swl[i], B.swl[i + 1], t), z: lerp(a[1], b[1], t) };
}

function puShipPose(B, landing, u, docked) {
  const p = puStreamAt(B, u), a = puStreamAt(B, u - landing.dir * 1.3), b = puStreamAt(B, u + landing.dir * 1.3);
  const yaw = Math.atan2(b.x - a.x, b.z - a.z);
  return { ...p, yaw: yaw + angDiff(yaw, landing.dockYaw) * docked };
}

function startPuLanding(B, hpMul = 1) {
  if (!B.ford || !B.cross || B.SP.length < 6 || B.puLanding?.pending) return false;
  // SP and pathAt both use finalized world coordinates, including reflected boards.
  const { i, j, x, z } = B.cross, a = B.SP[i], b = B.SP[i + 1];
  const dist = dist2(...a, ...b) || 1;
  const crossU = i + sat(((x - a[0]) * (b[0] - a[0]) + (z - a[1]) * (b[1] - a[1])) / dist);
  const fordS = j * PATH_STEP + Math.hypot(x - B.px[j], z - B.pz[j]);
  const roadS = fordS + 3.1, site = pathAt(B, roadS, {});
  const dir = crossU >= B.SP.length - 1 - crossU ? 1 : -1;
  const dockU = crossU - dir * 1.4;
  const startU = clamp(dockU - dir * 16, 0, B.SP.length - 1);
  const dock = puStreamAt(B, dockU);
  const dockYaw = Math.atan2(site.x - dock.x, site.z - dock.z);
  const side = Math.sign((dock.z - site.z) * site.tx - (dock.x - site.x) * site.tz) || 1;
  const party = PU_LANDING_PARTY.map((rank, index) => {
    const s = roadS + rank.ahead, lat = rank.lat * side, p = pathAt(B, s, {});
    const def = SONG_MON[rank.type];
    return { ...rank, s, lat, delay: index * PU_INTERVAL,
      target: { x: p.x - p.tz * lat, y: p.y + .02, z: p.z + p.tx * lat, yaw: Math.atan2(p.tx, p.tz) },
      visual: { type: rank.type, def, scale: def.scale, atk: -1, mv: 0, ph: 0, flash: 0, flinch: 0 } };
  });
  const flagX = site.x + site.tz * side * 1.42, flagZ = site.z - site.tx * side * 1.42;
  const flag = { x: flagX, y: B.heightAt(flagX, flagZ), z: flagZ, yaw: Math.atan2(site.tx, site.tz) + .7 * side };
  B.puLanding = { pending: true, hpMul, party, site, flag, dockU, startU, dir, dockYaw,
    age: 0, approach: 0, unloaded: 0, retreat: 0, entered: 0, ambushed: false };
  sfx('horn', site.x, site.z, .9);
  return true;
}

function updatePuLanding(B, dt) {
  const a = B.puLanding;
  if (!a) return;
  if (G.phase !== 'play') { B.puLanding = null; return; }
  a.age += dt;
  if (!a.pending) {
    a.retreat += dt;
    if (a.retreat >= PU_RETREAT) B.puLanding = null;
    return;
  }
  if (a.approach < PU_APPROACH) {
    a.approach = Math.min(PU_APPROACH, a.approach + dt);
    if (a.approach === PU_APPROACH) {
      const dock = puStreamAt(B, a.dockU);
      sfx('horn', dock.x, dock.z, .65);
      fxTimed(4, dock.x, dock.y + .035, dock.z, 2.7, 2.7, .7, 1.65, 1.65, .7, .7, { ground: true });
    }
    return;
  }
  const zhang = HERO.units.zhang;
  const ambush = HERO.recruited.has('zhang') && zhang?.active > 0 &&
    dist2(a.site.x, a.site.z, zhang.site.x, zhang.site.z) < 4.4 ** 2;
  if (ambush && !a.ambushed) {
    a.ambushed = true;
    sfx('clash', a.site.x, a.site.z, .65);
  }
  a.unloaded += dt * (ambush ? .55 : 1);
  while (a.entered < a.party.length && a.unloaded >= a.party[a.entered].delay + PU_UNLOAD) {
    const rank = a.party[a.entered++], boss = rank.type === 'puluhun';
    const m = spawnMonster(rank.type, { s: rank.s, lat: rank.lat, hpMul: a.hpMul * (boss ? 1 : .9) });
    Object.assign(m, rank.target, { vis: true, ph: PU_UNLOAD * 13 });
    UI.sawMonster(m.type);
    fxDust(m.x, m.y + .05, m.z, 3, .5, { speed: 1.5 });
  }
  a.pending = a.entered < a.party.length;
}

let puLandingBoat, puLandingFlag;
function addPuFlag(S, y, z) {
  S.seg([0, y, z], [0, y + 2.67, z], .045, .028, COL.woodD, { n: 6, l: L_WOOD });
  S.ico(.080, 0, y + 2.66, z, COL.gold, { d: 0, l: L_METAL });
  clothPanel(S, { x0: .05, x1: .90, yTop: y + 2.51, len: .99, z,
    col: C(0xa42b25), col2: C(0xf1c36f), rag: .15, sway: .76, rng: makeRng(6419) });
}

function puBoatKit() {
  return puLandingBoat ||= new PartBatch(S => {
    const plank = { l: L_WOOD }, hull = C(0x563324), rail = C(0x92582c);
    S.box(.62, .25, 1.72, 0, .045, -.08, hull, plank);
    S.box(.83, .08, 1.76, 0, .19, -.08, COL.woodL, plank);
    for (const side of [-1, 1]) {
      S.box(.085, .21, 1.70, side * .42, .22, -.10, hull, plank);
      for (const end of [-1, 1]) {
        S.seg([side * .42, .27, end * .78 - .08], [0, .37, end * 1.18], .080, .055, hull, { n: 5, l: L_WOOD });
        S.seg([side * .42, .33, end * .78 - .08], [0, .43, end * 1.18], .034, .027, rail, { n: 5, l: L_WOOD });
      }
      S.box(.10, .06, 1.75, side * .43, .34, -.08, rail, plank);
    }
    S.box(.80, .065, .17, 0, .26, -.48, rail, plank);
    S.box(.54, .06, .25, 0, .23, .86, COL.woodL, plank);
    addPuFlag(S, .21, -.62);
  }, 1, { rad: 2.95 });
}

function drawPuLanding(B) {
  const a = B.puLanding;
  if (!a) return;
  const progress = a.approach / PU_APPROACH, retreat = a.retreat / PU_RETREAT;
  const u = lerp(a.startU, a.dockU, smooth(0, 1, progress)) - (a.dockU - a.startU) * smooth(0, 1, retreat);
  const docked = smooth(.66, 1, progress) * (1 - smooth(0, .4, retreat));
  const p = puShipPose(B, a, u, docked), bob = .027 * Math.sin(a.age * 5.1);
  const waterY = p.y + .04 + bob - smooth(.75, 1, retreat) * 3;
  puBoatKit().put(xf(_M[24], null, p.x, waterY, p.z, .028 * Math.sin(a.age * 4), p.yaw, .03 * Math.cos(a.age * 3.4)));
  if (a.pending) {
    const { x, y, z, yaw } = a.flag;
    puLandingFlag ||= new PartBatch(S => addPuFlag(S, 0, 0), 1, { rad: 2.75 });
    puLandingFlag.put(xf(_M[25], null, x, y, z, 0, yaw, 0));
  }
  if (progress < 1) {
    const pulse = .45 + .18 * Math.sin(a.age * 8);
    FX.add.push(a.site.x, a.site.y + .06, a.site.z, 3.5, 3.5, 0, 0, 2.6, .51, .17, pulse, 4, 0, .49, 1);
  }
  const sn = Math.sin(p.yaw), cs = Math.cos(p.yaw);
  for (let i = a.entered; i < a.party.length; i++) {
    const { visual: v, target: to, deckX, deckZ, delay } = a.party[i];
    const fromX = p.x + cs * deckX + sn * deckZ, fromZ = p.z - sn * deckX + cs * deckZ;
    const t = sat((a.unloaded - delay) / PU_UNLOAD);
    v.x = lerp(fromX, to.x, t); v.z = lerp(fromZ, to.z, t);
    v.y = lerp(Math.max(waterY + .235, B.heightAt(v.x, v.z)), to.y, t);
    const walkYaw = Math.atan2(to.x - fromX, to.z - fromZ);
    v.yaw = t === 0 ? p.yaw : walkYaw + angDiff(walkYaw, to.yaw) * smooth(.65, 1, t);
    v.mv = t > 0 ? 1 : 0; v.ph = t * PU_UNLOAD * 13;
    rigMonster(v);
  }
}

const OFFICER_BASE = {
  officer: true, boss: true, death: 'soldier', blade: true, cat: 'armor',
  spd: 1.05, rad: .48, mass: 15, bounty: 100, lives: 3,
  hitH: 1.2, top: 2.35, scale: 1.45, dmg: 19, atkT: 1.4,
};

Object.assign(SONG_MON, {
  mawu: { ...OFFICER_BASE, name: '耶律马五', hp: 425, spd: 1.36, armor: .8, rig: 'jinIron', hitH: 1.4, top: 2.25, scale: 1.42,
    tip: '生命减半时蓄势冲锋，拒马仍能拖慢他。' },
  salihe: { ...OFFICER_BASE, name: '完颜撒离喝', hp: 505, armor: .78, dmg: 22, tint: [1.15, .96, .81],
    tip: '接近第一座哨所时蓄力击退附近堵路步卒，集中火力可打断。' },
  hanchang: { ...OFFICER_BASE, name: '韩常', hp: 545, spd: .95, tint: [.84, 1.03, 1.15],
    tip: '两名持盾护卫掩护他抵挡箭矢，投石可同时打击三人。' },
  huonu: { ...OFFICER_BASE, name: '完颜活女', hp: 595, armor: .88, tint: [.97, 1.15, .91],
    tip: '濒危时为身后部队举盾，自身随后推进，短时间内承受更多伤害。' },
  puluhun: { ...OFFICER_BASE, name: '蒲卢浑', hp: 510, armor: .84, tint: [.94, 1.09, 1.19],
    tip: '率部从河岸登陆，留意渡口旁的来路。' },
});

const OFFICER_WINDUP = { mawu: 1, salihe: 1.4, huonu: 1.1 };
const OFFICER_SHOVE = 2.55, OFFICER_VULNERABLE = 4.2;
const _officerPath = {};

function initOfficer(m) {
  if (!m.def.officer) return null;
  const a = { phase: 'ready', left: 0, locked: false };
  if (m.type === 'hanchang') {
    const entry = m.branch ? 1 : 0, hpMul = (m.maxHp / m.def.hp) * 1.25;
    a.escorts = [-1, 1].map(side => {
      const lat = clamp(m.lat, -.27, .27) + side * .72;
      const q = spawnMonster('knight', { entry, s: m.s + .82, lat, hpMul });
      q.officerEscort = { leader: m, side };
      return q;
    });
  }
  return a;
}

function officerSalihePost(m) {
  // Compare each post with its on-road rally point, not with the tower body.
  let first = null, firstS = Infinity;
  for (const t of G.towers) {
    if (!t.alive || t.kind !== 'guard' || t.state !== 'active' || !t.pad) continue;
    const s = t.pad.s;
    if (s < m.s - 1.3 || s > m.s + 2.35 || s >= firstS || (m.branch && s < m.branch.mergeS - 1.3)) continue;
    const rally = pathAt(G.B, s, _officerPath);
    if (dist2(m.x, m.z, rally.x, rally.z) > 2.35 ** 2) continue;
    first = t; firstS = s;
  }
  return first;
}

function officerSaliheShove(m, post) {
  const B = G.B, p = monsterPathAt(B, m, _officerPath);
  fxTimed(4, m.x, m.y + .08, m.z, OFFICER_SHOVE * 2, OFFICER_SHOVE * 2, 3, .7, .22, .86, .48, { ground: true });
  fxDust(m.x, m.y + .12, m.z, 12, 1.35, { speed: 3, a: .55 });
  sfx('bossStep', m.x, m.z, .95);
  FX.shake = Math.min(1.15, FX.shake + .5);
  for (const f of G.men) {
    if (f.dead || f.gone || (f !== m.foe && !f.target && (f.tower !== post || !f.onRoad || f.state === 'march'))) continue;
    const dx = f.x - m.x, dz = f.z - m.z, d = Math.hypot(dx, dz);
    if (d > OFFICER_SHOVE) continue;
    if (f.target) {
      if (f.target.foe === f) f.target.foe = null;
      f.target.men = Math.max(0, f.target.men - 1);
      f.target = null;
    }
    if (m.foe === f) m.foe = null;
    const push = Math.max(1.05, OFFICER_SHOVE + .38 - d);
    f.x += (d > .01 ? dx / d : p.tx) * push;
    f.z += (d > .01 ? dz / d : p.tz) * push;
    const q = pathNear(B, f.x, f.z, f.s, 20);
    f.s = q.s; f.lat = q.lat; f.onRoad = Math.abs(q.lat) < ROAD_HALF + .3;
    f.y = f.onRoad ? B.py[q.i] + .03 : B.heightAt(f.x, f.z);
    f.atk = -1; f.cd = Math.max(f.cd, .65); f.flinch = 1;
    fxDust(f.x, f.y + .12, f.z, 4, .53, { speed: 1.8 });
  }
}

function officerRearSquad(m) {
  for (const q of G.mons) {
    if (q === m || q.def.boss || q.fly || q.dead || q.hp <= 0 || q.s >= m.s - .15 || m.s - q.s > 4.5) continue;
    if (dist2(m.x, m.z, q.x, q.z) > 4.5 ** 2) continue;
    q.officerShield = m;
  }
}

function officerBegin(m) {
  const a = m.officer;
  a.phase = 'windup'; a.left = OFFICER_WINDUP[m.type]; a.damage = 0;
  m.atk = -1;
  sfx('horn', m.x, m.z, .78);
}

function updateOfficer(m, dt) {
  const e = m.officerEscort;
  if (e) {
    if (e.leader.dead || e.leader.hp <= 0) m.officerEscort = null;
    else {
      const side = e.side * .73, maxLat = ROAD_HALF + .04 - m.rad * .7;
      m.home = clamp(e.leader.lat + side, -maxLat, maxLat);
      if (!m.foe) m.lane = m.home;
    }
  }
  const a = m.officer;
  if (!a || !m.vis || m.hp <= 0 || G.phase !== 'play') return false;
  if (a.phase === 'ready') {
    if (m.type === 'mawu' && m.hp <= m.maxHp * .5) officerBegin(m);
    else if (m.type === 'salihe' && (a.post = officerSalihePost(m))) officerBegin(m);
    else if (m.type === 'huonu' && m.hp <= m.maxHp * .36) {
      officerRearSquad(m);
      officerBegin(m);
    }
  } else if (a.phase === 'windup') {
    if (m.type === 'salihe' && !a.post.alive) {
      a.phase = 'ready'; a.post = null;
    } else if ((a.left -= dt) <= 0) {
      if (m.type === 'mawu') {
        a.phase = 'sprint';
        sfx('roar', m.x, m.z, .85);
        fxDust(m.x, m.y + .13, m.z, 13, 1.1, { speed: 3 });
      } else if (m.type === 'salihe') {
        a.phase = 'spent';
        officerSaliheShove(m, a.post); a.post = null;
      } else {
        a.phase = 'exposed'; a.left = OFFICER_VULNERABLE;
        fxSparks(m.x, m.y + m.hitH, m.z, 12, 3, 3.2, 1.1, .38, { size: .055 });
      }
    }
  } else if (a.phase === 'exposed' && (a.left -= dt) <= 0) a.phase = 'spent';
  a.locked = a.phase === 'windup';
  if (a.locked) {
    m.ks = m.kl = m.vf = 0;
    m.mv = damp(m.mv, 0, 14, dt);
  }
  return a.locked;
}

function officerSpeed(m) {
  const e = m.officerEscort;
  if (e && e.leader.hp > 0 && !e.leader.dead) {
    const want = (e.leader.vf || 0) + (e.leader.s + .82 - m.s) * 2.6;
    return clamp(want / (m.def.spd * m.spdMul), 0, 1.65);
  }
  if (m.officer?.phase === 'sprint') return 1.95;
  if (m.officer?.phase === 'exposed') return 1.25;
  return 1;
}

function officerShielded(m) {
  const source = m.officerShield;
  if (!source) return false;
  if (!source.dead && source.hp > 0 && source.officer?.phase === 'windup') return true;
  m.officerShield = null;
  return false;
}

function officerEscorted(a) { return a?.escorts?.every(q => !q.dead && q.hp > 0); }

function officerDamage(m, dmg, kind) {
  if (officerShielded(m)) dmg *= .45;
  const a = m.officer;
  if (a?.phase === 'exposed') dmg *= 1.55;
  if (kind === 'arrow' && officerEscorted(a)) dmg *= .42;
  return dmg;
}

function officerHit(m, dmg) {
  const a = m.officer;
  if (dmg <= 0 || m.type !== 'salihe' || a?.phase !== 'windup') return;
  if ((a.damage += dmg) < Math.max(24, m.maxHp * .055)) return;
  a.phase = 'spent'; a.locked = false; a.post = null;
  m.flinch = 1;
  sfx('clash', m.x, m.z, .95);
  fxSparks(m.x, m.y + m.hitH, m.z, 12, 3.5, 3, 1.9, .65, { size: .07 });
}

function officerRing(x, y, z, size, r, g, b, alpha, width = .07) {
  FX.add.push(x, y + .08, z, size, size, 0, 0, r, g, b, alpha, 4, 0, width, 1);
}

function drawOfficer(m) {
  if (m.dead || m.hp <= 0 || !m.vis) return;
  const a = m.officer, shielded = officerShielded(m);
  if (!a && !shielded) return;
  const pulse = .5 + .5 * Math.sin(G.t * 13);
  if (shielded) officerRing(m.x, m.y, m.z, 1.35, .42, 1.65, 2.5, .52 + .22 * pulse);
  if (a?.phase === 'windup') {
    const f = 1 - a.left / OFFICER_WINDUP[m.type];
    const size = m.type === 'salihe' ? OFFICER_SHOVE * 2 : 2.65;
    const [r, g, b] = m.type === 'huonu' ? [.35, 1.7, 2.5] : [3.1, .58, .22];
    officerRing(m.x, m.y, m.z, size, r, g, b, .56 + .34 * pulse);
    officerRing(m.x, m.y, m.z, lerp(.7, size, f), r, g, b, .72, .035);
    if (a.post) officerRing(a.post.x, a.post.y, a.post.z, 2.55, 3.1, .58, .22, .5 + .28 * pulse);
  } else if (a?.phase === 'sprint' || a?.phase === 'exposed') {
    officerRing(m.x, m.y, m.z, a.phase === 'sprint' ? 2 : 2.6, 3.2, a.phase === 'sprint' ? .64 : 1.05, .24, .45 + .23 * pulse);
  }
  if (officerEscorted(a)) for (const q of a.escorts) {
    if (!q.vis) continue;
    FX.segs.push(m.x, m.y + m.hitH, m.z, .025, q.x, q.y + q.hitH, q.z, .045, .48, 1.38, 2.3, .38 + .16 * pulse);
  }
}


// The original objective is the first tier. Later tiers add buildings around it,
// leaving the original gate, standard, tent and their damage animations intact.
const HQ_LAYOUT = {
  bagong: { width: 5.2, depth: 1.6, height: 5.2, wing: 4.15, front: 1.65 },
  ashen: { width: 5.2, depth: 1.6, height: 5.2, wing: 4.15, front: 1.65 },
  frost: { width: 2.65, depth: 1.25, height: 4.25, wing: 3.0, front: 1.2 },
  fen: { width: 1.35, depth: 1.35, height: 5.4, wing: 2.85, front: .85 },
  ember: { width: 3.55, depth: 1.5, height: 4.55, wing: 3.35, front: 1.6 },
  dunes: { width: 2.85, depth: 2.35, height: 3.5, wing: 3.8, front: .85 },
};
const HQ_LEVEL_NAMES = ['', '一级', '二级', '三级'];
const HQ_HEALTH = [0, 20, 26, 34];
const HQ_DEFENSE = {
  archer: { name: '箭塔', range: [6.5, 7, 7.5], dmg: [7, 10, 13], rate: [1.15, 1.05, .95] },
  bombard: { name: '投石机', range: [8.5, 9, 9.5], minRange: .6, dmg: [25, 35, 48], splash: [1.5, 1.7, 1.9], rate: [3.3, 3.05, 2.8] },
  guard: { name: '禁卫军', range: [5.2, 5.6, 6], dmg: [6, 8, 10], hp: [48, 62, 78], n: [4, 4, 4], rate: [9, 8, 7] },
};

function headquartersDefenseKind(B) {
  return B.bio.standard ? 'guard' : B.objectiveDamage?.profile === 'stone' ? 'bombard' : 'archer';
}

function initHeadquartersDefense(B) {
  const kind = headquartersDefenseKind(B), def = HQ_DEFENSE[kind], plan = headquartersPlan(B);
  const makeDefense = lane => {
    const road = pathAt(lane, lane.L - 4.5, {}), yaw = Math.atan2(-road.tx, -road.tz);
    return Object.assign(Object.create(Tower.prototype), {
      kind, def, ...plan.base, yaw, cs: Math.cos(yaw), sn: Math.sin(yaw), lvl: 0, alive: true,
      headquarters: true, kills: 0, dealt: 0, recent: 0, idx: 0, appear: 1, recoil: 0, cool: .45,
    });
  };
  const defense = B.hqDefense = makeDefense(B);
  if (kind === 'guard') {
    Object.assign(defense, { pad: { s: B.L - 2.5 }, posts: B.standardPosts, songRole: 'heavy', men: [], respawn: def.rate[0] });
    for (const _ of defense.posts) spawnFootman(defense);
    return;
  }

  const mountDefense = (defense, lane, obstacles) => {
    const road = pathAt(lane, lane.L - 4.5, {});
    const sites = [-1, 1].map(side => ({ x: road.x - road.tz * side * 3.6, z: road.z + road.tx * side * 3.6 }));
    const clearance = spot => Math.min(...obstacles.map(p => dist2(spot.x, spot.z, p.x, p.z)));
    placeHeadquartersWeapon(B, defense, sites.sort((a, b) => clearance(b) - clearance(a))[0]);
  };
  const obstacles = [plan.base, ...plan.wings, ...B.pads];
  mountDefense(defense, B, obstacles);
  const west = B.reinforcement.path;
  if (west.independent) {
    const extra = B.hqWestDefense = makeDefense(west);
    mountDefense(extra, west, [...obstacles, B.westGate, defense]);
  }
}

function placeHeadquartersWeapon(B, defense, site) {
  const { kind, yaw } = defense;
  defense.x = site.x; defense.z = site.z; defense.y = B.heightAt(site.x, site.z);
  const { mounts, pieces } = blueprint(kind, 0);
  defense.mounts = mounts;
  const S = new Soup();
  for (const piece of pieces) S.merge(piece.soup, { p: [0, piece.y, 0], ao: [0, 1, .72] });
  const group = defense.group = new THREE.Group(), mesh = new THREE.Mesh(S.build(), MAT.world);
  mesh.castShadow = mesh.receiveShadow = true;
  group.add(mesh); group.position.set(defense.x, defense.y, defense.z); group.rotation.y = yaw;
  B.group.add(group);
  const chunks = B.pieces.filter(p => p.kind === 'chunk');
  chunks.reduce((a, b) => dist2(site.x, site.z, a.cx, a.cz) < dist2(site.x, site.z, b.cx, b.cz) ? a : b).mesh.attach(group);
  if (kind === 'bombard') defense.makeGun();
  else {
    defense.archers = mounts.archers.map(l => ({ l, yaw, draw: 0, cool: .35, e: { songRole: 'militia', bow: true, ph: 0, mv: 0, atk: -1, flash: 0, flinch: 0, pitch: 0 } }));
    if (mounts.crossbow) defense.makeCrossbows();
  }
}

function updateHeadquartersDefense(B, dt) {
  if (!B.hqDefense || G.phase !== 'play' || G.lives <= 0 || G.paused) return;
  updateHeadquartersWeapon(B.hqDefense, dt);
  if (B.hqWestDefense) updateHeadquartersWeapon(B.hqWestDefense, dt);
}

function updateHeadquartersWeapon(d, dt) {
  const lvl = HERO.level - 1;
  if (d.lvl !== lvl) {
    d.lvl = lvl;
    if (d.men) for (const f of d.men) f.lvlUp = true;
  }
  if (d.kind === 'guard') d.updGuard(dt, d.def, lvl);
  else if (d.kind === 'archer') d.updArcher(dt, d.def, lvl);
  else { d.cool -= dt; d.updBombard(dt, d.def, lvl); }
}
const hqKits = {};
const hqCorners = [[-1, -1], [-1, 1], [1, 1], [1, -1]];

function headquartersPlan(B) {
  if (B.hqPlan) return B.hqPlan;
  const base = B.objectiveDamage || B.gate;
  const layout = HQ_LAYOUT[B.bio.key];
  const yaw = B.mirrored ? HPI : 0;
  const wings = [-1, 1].map(side => {
    const across = side * layout.wing, front = layout.front;
    const x = base.x + (B.mirrored ? front : across);
    const z = base.z + (B.mirrored ? across : front);
    return { x, y: B.heightAt(x, z), z, yaw };
  });
  B.hqPlan = { base, ...layout, wings, yaw };
  return B.hqPlan;
}

function headquartersKit(level) {
  if (hqKits[level]) return hqKits[level];
  const tall = level === 3;
  const deck = tall ? 2.5 : 1.6;
  const stone = tall ? COL.stoneL : SONG_TIMBER;
  const foundation = new PartBatch(S => {
    S.box(1.8, .52, 1.58, 0, .02, 0, COL.stoneD, { l: L_MASON });
  }, 2);
  const body = new PartBatch(S => {
    if (tall) {
      S.box(1.38, 1.54, 1.25, 0, .85, 0, stone, { l: L_MASON });
      for (const x of [-.55, 0, .55]) S.box(.08, .58, .02, x, 1.05, .635, COL.woodD, { l: L_WOOD });
      songEaves(S, 1.68, 1.03, .9, .36, hqCorners);
    } else {
      for (const x of [-.62, .62]) for (const z of [-.52, .52]) {
        S.box(.17, 1.48, .17, x, .79, z, SONG_BEAM, { l: L_WOOD });
        S.seg([x, .45, z], [x * .38, 1.38, z], .059, .059, SONG_TIMBER, { n: 4, l: L_WOOD });
      }
    }
  }, 2);
  const roof = new PartBatch(S => {
    S.box(1.64, .21, 1.39, 0, deck, 0, SONG_BEAM, { l: L_WOOD });
    for (const x of [-.68, .68]) for (const z of [-.55, .55]) {
      S.box(.14, .91, .14, x, deck + .51, z, SONG_RED, { l: L_WOOD });
    }
    for (const z of [-.58, .58]) S.box(1.4, .38, .095, 0, deck + .36, z, SONG_TIMBER, { l: L_WOOD });
    songEaves(S, deck + .93, 1.05, .89, tall ? .57 : .38, hqCorners);
    songPennant(S, 0, deck + .82, .64, .43, tall ? .91 : .52);
    if (tall) {
      S.seg([0, deck + 1.4, 0], [0, deck + 2.14, 0], .039, .025, SONG_BEAM, { n: 6, l: L_WOOD });
      S.ico(.078, 0, deck + 2.17, 0, COL.gold, { d: 0, l: L_METAL });
    }
  }, 2);
  return hqKits[level] = { foundation, body, roof };
}

function putHeadquartersPart(part, wing, lift = 0, scaleY = 1) {
  part.put(xf(_M[24], null, wing.x, wing.y + lift, wing.z, 0, wing.yaw, 0, 1, scaleY, 1));
}

function drawHeadquarters(B) {
  if (G.phase !== 'play' && G.phase !== 'clear') return;
  const { base, height, wings } = headquartersPlan(B);
  if (HERO.level > 1) {
    const kit = headquartersKit(HERO.level), build = B.hqBuild;
    const age = build ? G.t - build.start : Infinity;
    const old = build && HERO.level === 3 ? headquartersKit(2) : null;
    const stagger = .22, bodyEnd = 1.05, roofEnd = 1.62;
    for (let i = 0; i < wings.length; i++) {
      const wing = wings[i], t = age - i * stagger;
      if (old || t >= .08) {
        const drop = old ? 0 : StructureConstruction.drop((t - .08) / .34);
        putHeadquartersPart(kit.foundation, wing, 1.35 * drop);
      }
      if (old && t < .44) {
        const scale = 1 - easeInOut((t - .12) / .32);
        if (scale > .01) {
          putHeadquartersPart(old.body, wing, 0, scale);
          putHeadquartersPart(old.roof, wing, 0, scale);
        }
      }
      if (t >= .44) {
        const scale = Math.max(.01, easeInOut((t - .44) / (bodyEnd - .44)));
        putHeadquartersPart(kit.body, wing, 0, scale);
      }
      if (t >= bodyEnd) {
        const drop = StructureConstruction.drop((t - bodyEnd) / (roofEnd - bodyEnd));
        putHeadquartersPart(kit.roof, wing, 2.2 * drop);
      }
      if (build && build.last < bodyEnd + i * stagger && t >= bodyEnd) {
        fxDust(wing.x, wing.y + .18, wing.z, 9, .92, { speed: 2 });
        sfx('hammer', wing.x, wing.z, .65);
      }
      if (build && build.last < roofEnd + i * stagger && t >= roofEnd) {
        fxDust(wing.x, wing.y + (HERO.level === 3 ? 2.5 : 1.6), wing.z, 7, .65, { speed: 1.6 });
        sfx(i === wings.length - 1 ? 'buildDone' : 'hammer', wing.x, wing.z, .85);
      }
    }
    if (build) {
      build.last = age;
      if (age >= roofEnd + (wings.length - 1) * stagger) B.hqBuild = null;
    }
  }
  G.hbars.push({ x: base.x, y: base.y + height, z: base.z, f: G.lives / G.maxLives,
    man: true, hero: true, name: `${objectiveName(B)} ${HQ_LEVEL_NAMES[HERO.level]}` });
}

const CAMP = {
  barracks: { name: '军寨', cost: 95, icon: 'helm', range: 3.8, duration: 10 },
  supply: { name: '军需营', cost: 75, icon: 'coin', income: 20 },
};
const CAMP_BUILD_TIME = 2.25;
const CAMP_CORNERS = [[-1, -1], [1, -1], [1, 1], [-1, 1]];

function buildCampSites(B) {
  B.campSites = [];
  const side = B.reinforcement.path;
  for (let slot = 0; slot < 2; slot++) {
    const lane = slot && side.independent ? side : B, rel = slot ? .73 : .37;
    let best = null, score = Infinity;
    for (let i = Math.ceil(lane.n * .19); i < lane.n * .86; i += 2) {
      for (const d of [3.65, -3.65, 4.35, -4.35, 5.1, -5.1, 5.85, -5.85]) {
        const x = lane.px[i] - lane.tz[i] * d, z = lane.pz[i] + lane.tx[i] * d;
        if (Math.max(Math.abs(x), Math.abs(z)) > B.half - 3 || B.dRoadAt(x, z) < ROAD_HALF + 2.1 ||
            (B.SP.length && B.dStrAt(x, z) < (B.bio.riverHalf || 2.2) + 2.15) ||
            (Math.abs(x - B.kx) < 8 && z < B.lay.gate.z + 4) || !jinPropClear(B, x, z, 2.2)) continue;
        if (B.pads.some(p => dist2(x, z, p.x, p.z) < 3.65 ** 2) ||
            B.ponds.some(p => dist2(x, z, p.x, p.z) < (p.r * 1.25 + 2.45) ** 2) ||
            B.campSites.some(p => dist2(x, z, p.x, p.z) < 7 ** 2)) continue;
        const near = pathNear(side, x, z, side.L / 2, side.n);
        if (dist2(x, z, side.px[near.i], side.pz[near.i]) < (ROAD_HALF + 2.1) ** 2) continue;
        const heights = [B.heightAt(x, z), ...CAMP_CORNERS.map(([a, b]) => B.heightAt(x + a * 1.5, z + b * 1.5))];
        const high = Math.max(...heights), grade = high - Math.min(...heights), rise = Math.abs(high - lane.py[i]);
        if (grade > 1.25 || rise > 1.5) continue;
        const cost = Math.abs(i / lane.n - rel) * 16 + Math.abs(d) * .46 + grade * 2 + rise;
        if (cost >= score) continue;
        score = cost;
        best = { x, z, y: high + .07, depth: grade + .25, s: i * PATH_STEP, lane: lane !== B, slot, campSite: true, camp: null };
      }
    }
    if (!best) continue;
    B.campSites.push(best);
    const S = new Soup(), depth = best.depth;
    S.box(3.35, depth, 3.35, 0, -depth / 2, 0, COL.stoneD, { l: L_MASON });
    S.box(3.06, .09, 3.06, 0, -.035, 0, COL.earthD, { l: L_ROCK });
    for (const [a, b] of CAMP_CORNERS) {
      S.box(.51, .22, .51, a * 1.37, .02, b * 1.37, COL.stoneL, { l: L_MASON });
      S.box(.16, .3, .16, a * 1.37, .22, b * 1.37, SONG_BEAM, { l: L_WOOD });
    }
    for (const a of [-1, 1]) S.box(.1, .028, 2.62, a * 1.28, .025, 0, SONG_EDGE, { l: L_WOOD });
    B.put(S, best.x, best.z, { y: best.y });
  }
}

function campParts(kind, rng) {
  const military = kind === 'barracks', w = military ? .96 : 1.12, d = .84, roof = military ? 1.93 : 1.48;
  return [
    S => {
      S.box(w * 2 + .12, .25, d * 2 + .12, 0, .14, 0, COL.stone, { l: L_MASON });
      S.box(w * 2, .09, d * 2, 0, .29, 0, SONG_TIMBER, { l: L_WOOD });
      S.box(.85, .14, .47, 0, .11, d + .21, COL.stoneL, { l: L_MASON });
    },
    S => {
      for (const [a, b] of CAMP_CORNERS) {
        S.box(.18, roof - .24, .18, a * w * .91, (roof + .24) / 2, b * d * .91, SONG_BEAM, { l: L_WOOD });
        S.box(.26, .1, .25, a * w * .91, roof - .12, b * d * .91, SONG_RED, { l: L_WOOD });
      }
      for (const a of [-1, 1]) {
        S.box(w * 2, .16, .17, 0, roof - .035, a * d, SONG_BEAM, { l: L_WOOD });
        S.box(.17, .16, d * 2, a * w, roof - .035, 0, SONG_BEAM, { l: L_WOOD });
      }
    },
    S => {
      const h = roof - .44, y = .33 + h / 2, cl = military ? SONG_TIMBER : SONG_EDGE;
      S.box(w * 1.85, h, .1, 0, y, -d + .1, cl, { l: L_WOOD });
      for (const a of [-1, 1]) {
        S.box(.12, h, d * 1.83, a * (w - .09), y, 0, cl, { l: L_WOOD });
        S.box(.52, h, .12, a * (w - .33), y, d - .08, cl, { l: L_WOOD });
        S.box(.13, h, .12, a * .38, y, d - .04, SONG_BEAM, { l: L_WOOD });
      }
      S.box(.85, .18, .13, 0, roof - .25, d, SONG_BEAM, { l: L_WOOD });
    },
    S => songEaves(S, roof, w + .26, d + .25, military ? .66 : .45, CAMP_CORNERS),
    S => {
      if (military) {
        songPennant(S, 0, roof - .13, d + .17, .51, .55);
        for (const a of [-1, 1]) {
          S.box(.24, .65, .24, a * 1.05, .36, 1.04, SONG_BEAM, { l: L_WOOD });
          S.cyl(.19, .16, a * 1.05, .72, 1.04, COL.iron, { n: 7, l: L_METAL, rt: 1.43 });
        }
      } else {
        PROP.crate(S, -.91, .08, 1.10, .52, rng);
        PROP.crate(S, -.96, .60, 1.08, .37, rng, .12);
        PROP.barrel(S, .91, .08, 1.10, 1.1, rng);
        S.box(.16, .34, .15, .51, 1.08, 1.02, SONG_RED, { l: L_WOOD, emis: .2 });
      }
    },
  ];
}

function canBuildCamp(site, kind) {
  return G.phase === 'play' && Object.hasOwn(CAMP, kind) && G.B.campSites.includes(site) && !site.camp &&
    G.gold >= CAMP[kind].cost && (kind !== 'supply' || !G.B.campSites.some(p => p.camp?.kind === kind));
}

function campBlueprint(kind, rng) {
  return campParts(kind, rng).map(factory => {
    const soup = new Soup();
    factory(soup);
    return { soup, y: 0 };
  });
}

function buildCamp(site, kind) {
  if (!canBuildCamp(site, kind)) return false;
  const B = G.B, lane = site.lane ? B.reinforcement.path : B, road = pathAt(lane, site.s, {});
  const yaw = Math.atan2(road.x - site.x, road.z - site.z);
  const group = new THREE.Group(), chunk = B.chunkAt(B.mirrored ? site.z : site.x, B.mirrored ? site.x : site.z);
  const terrain = B.pieces[B.chunks.indexOf(chunk)].mesh;
  group.position.set(site.x - terrain.position.x, site.y - terrain.position.y, site.z - terrain.position.z);
  group.rotation.y = yaw; terrain.add(group);
  const rng = makeRng(B.seed + site.slot * 143 + 71);
  const parts = StructureConstruction.parts(group, campBlueprint(kind, rng), .16, .34);
  const scaf = StructureConstruction.scaffold(group, 1.58, kind === 'barracks' ? 2.52 : 1.98, false);
  const cs = Math.cos(yaw), sn = Math.sin(yaw);
  const squad = kind === 'barracks' ? {
    pad: site, x: site.x, z: site.z, yaw, lvl: 0, campSquad: true, alive: true, rally: road,
    men: [], kills: 0, dealt: 0, recent: 0,
    def: { hp: [54], dmg: [12 + G.level * 4], n: [3], range: [CAMP.barracks.range] },
    mounts: { door: [0, .1, 1.18] },
    w([x, y, z], out) { return Object.assign(out, { x: site.x + x * cs + z * sn, y: site.y + y, z: site.z - x * sn + z * cs }); },
  } : null;
  site.camp = { kind, group, parts, scaf, time: 0, state: 'build', waveUsed: 0, sortie: 0, squad };
  G.gold -= CAMP[kind].cost; UI.goldShown = Math.min(UI.goldShown, G.gold);
  UI.ping(site.x, site.y, site.z, true);
  sfx('hammer', site.x, site.z, .75);
  return true;
}

function canCampSortie(site) {
  const c = site.camp;
  return G.phase === 'play' && !G.paused && G.k > 0 && (G.spawning || G.mons.some(m => !m.dead && m.hp > 0)) &&
    c?.kind === 'barracks' && c.state === 'active' && c.waveUsed !== G.k && !c.squad.men.length;
}

function orderCampSortie(site) {
  if (!G.B.campSites.includes(site) || !canCampSortie(site)) return false;
  const c = site.camp;
  c.waveUsed = G.k; c.sortie = CAMP.barracks.duration;
  for (let i = 0; i < c.squad.def.n[0]; i++) spawnFootman(c.squad);
  sfx('horn', site.x, site.z, .7);
  return true;
}

function updateCamps(B, dt) {
  for (const p of B.campSites) {
    const c = p.camp;
    if (!c) continue;
    if (c.state === 'build') {
      c.time += dt;
      StructureConstruction.update(c.scaf, c.parts, c.time, CAMP_BUILD_TIME, p, .42, 2.05);
      if (c.time >= CAMP_BUILD_TIME) {
        c.state = 'active';
        StructureConstruction.dispose(c.scaf); c.scaf = null;
        if (c.squad) for (const x of [-1.05, 1.05]) {
          const f = c.squad.w([x, .8, 1.04], {});
          B.flames.push(addFlame({ ...f, size: .3, embers: .25, glow: .7, on: 1 }));
        }
        sfx('buildDone', p.x, p.z, .9);
      }
    } else if (c.squad) {
      c.squad.men = c.squad.men.filter(f => !f.gone);
      c.sortie = Math.max(0, c.sortie - dt);
      if (!c.sortie) for (const f of c.squad.men) f.returning = true;
    }
  }
}

function payCampSupply(B) {
  const p = B.campSites.find(p => p.camp?.kind === 'supply' && p.camp.state === 'active');
  if (!p || p.camp.paidWave === G.k) return;
  p.camp.paidWave = G.k;
  G.gold += CAMP.supply.income;
  UI.coinFrom(p.x, p.y + 1.2, p.z, CAMP.supply.income);
}

function dressDuelScenery(B) {
  const rng = makeRng(B.seed + 70231), { pads, sides } = B.duel;
  const reserved = [];
  function place(x, z, radius, build, options = {}) {
    if (Math.abs(x) + radius > B.half - 2 || Math.abs(z) + radius > B.halfZ - 2 ||
        B.dRoadAt(x, z) < 2.85 + radius ||
        pads.some(p => dist2(x, z, p.x, p.z) < (3.35 + radius) ** 2) ||
        sides.some(c => Math.abs(x - c.x) < 5.65 + radius && Math.abs(z - c.z) < 4.1 + radius) ||
        reserved.some(p => dist2(x, z, p.x, p.z) < (p.radius + radius) ** 2)) return false;
    const S = new Soup();
    build(S);
    B.put(S, x, z, options);
    reserved.push({ x, z, radius });
    return true;
  }

  const groves = [[-24, -27], [24, -19], [-25, 15], [24, 25], [-5, -20], [5, 20], [0, -3]];
  for (const [cx, cz] of groves) {
    let count = 0;
    for (let i = 0; i < 28 && count < 8; i++) {
      const x = cx + rng.range(-4.9, 4.9), z = cz + rng.range(-6.8, 6.8);
      const height = rng.range(2.6, Math.abs(cx) > 20 ? 5.4 : 4.3);
      const yaw = rng() * TAU;
      if (place(x, z, 1.18, S => PROP.pine(S, rng, height), { ry: yaw })) count++;
    }
  }

  for (const [cx, cz] of [[-25, -4], [25, 2], [-7, 8], [8, -10], [-4, 31], [4, -32]]) {
    for (let i = 0; i < 11; i++) {
      const x = cx + rng.range(-3.5, 3.5), z = cz + rng.range(-4.2, 4.2), size = rng.range(.42, 1.3);
      place(x, z, size, S => S.rock(size, 0, size * .12, 0, mulC(COL.stone, rng.range(.86, 1.19)), { sq: .56 }));
    }
  }

  for (const { side, z } of sides) for (const sign of [-1, 1]) {
    const color = C(side ? 0x49799b : 0xad5841);
    place(sign * 12.6, z + (side ? -1.4 : 1.4), 2.1, S => {
      PROP.crate(S, -.62, 0, .1, .9, rng, .12);
      PROP.crate(S, -.63, .9, .18, .56, rng, -.19);
      PROP.crate(S, .38, 0, .52, .73, rng, -.12);
      PROP.barrel(S, .64, 0, -.44, 1.22, rng);
      S.seg([-.8, -.15, -1], [-.8, 2.3, -1], .065, .04, COL.woodD, { n: 5, l: L_WOOD });
      S.box(1.06, .49, .035, -.27, 1.95, -1, color, { l: L_CLOTH });
    }, { ry: side ? PI : 0 });
  }

  for (const [cx, cz] of groves) for (let i = 0; i < 17; i++) {
    const x = cx + rng.range(-6.5, 6.5), z = cz + rng.range(-8.4, 8.4);
    const scale = rng.range(1.2, 2.45);
    place(x, z, .46, S => PROP.tuft(S, rng), { ao: null, s: scale });
  }
}

const DUEL_CAMP_HP = 360;
const DUEL_BUILDINGS = {
  archer: { name: '弩楼', cost: 85, hp: 105, range: 6.8, icon: 'archer', description: '攻击附近的敌军。' },
  barracks: { name: '哨所', cost: 110, hp: 125, range: 0, icon: 'helm', description: '每 8 秒派出援兵。' },
};
const DUEL_UPGRADES = {
  archer: { cost: [75, 115], hp: [105, 145, 195], range: [6.8, 7.6, 8.4], damage: [11, 16, 22] },
  barracks: { cost: [90, 130], hp: [125, 170, 225], interval: [8, 6.5, 5] },
  camp: { cost: [150, 220], hp: [360, 460, 580], bonus: [0, .06, .12] },
};
const DUEL_TROOPS = {
  infantry: { name: '步兵', hp: 40, dmg: 7, speed: 3.35, scale: .93, songRole: 'militia', jinType: 'skel' },
  heavy: { name: '重步兵', hp: 68, dmg: 9, speed: 2.8, scale: 1.06, songRole: 'heavy', jinType: 'jinHeavy' },
  cavalry: { name: '骑兵', hp: 56, dmg: 11, speed: 4.5, scale: 1.13, songRole: 'scout', jinType: 'rat' },
};
const DUEL_CAMP_WAVES = [['infantry', 'infantry'], ['infantry', 'heavy'], ['heavy', 'cavalry']];
const DUEL_HEROES = {
  yue: { name: '岳飞', cost: 125, hp: 105, dmg: 15, speed: 3.8,
    skill: { name: '举旗集火', duration: 7, cooldown: 19, radius: 6, attack: 1.4 } },
  han: { name: '韩世忠', cost: 150, hp: 160, dmg: 13, speed: 2.8,
    skill: { name: '坚守', duration: 7, cooldown: 20, radius: 6, defense: .6 } },
  hanchang: { name: '韩常', cost: 130, hp: 130, dmg: 14, speed: 3.4 },
};

function duelLayout(seed, half) {
  const campZ = half - 6, gateZ = campZ - 2.5;
  const road = side => catmull([
    [3.8, campZ - 1.2], [7, gateZ], [18.5, campZ * .72], [21, campZ * .5],
    [11.5, campZ * .25], [9.5, 0], [11.5, -campZ * .25],
    [21, -campZ * .5], [18.5, -campZ * .72], [7, -gateZ], [3.8, 1.2 - campZ],
  ].map(([x, z]) => [side * x, z]), PATH_STEP);
  const pts = road(-1);
  return { seed, pts, L: (pts.length - 1) * PATH_STEP, stream: [], cross: null, pads: [],
    cave: { x: 0, z: campZ }, gate: { x: 0, z: -campZ }, kx: 0, secondRoad: road(1) };
}

function dressDuelBoard(B) {
  const second = B.lay.secondRoad, road = B.dRoadAt;
  B.dRoadAt = (x, z) => Math.min(road(x, z), polyMinDist(second, x, z)[0]);
  // The east road follows the generated slope instead of flattening the ridge.
  const row = (point, next) => {
    const [x, z] = point, [nx, nz] = next, d = Math.hypot(nx - x, nz - z) || 1;
    return [-1.25, 1.25].map(offset => {
      const u = x - (nz - z) / d * offset, v = z + (nx - x) / d * offset;
      return [u, B.heightAt(u, v) + .038, v];
    });
  };
  let previous = row(second[0], second[1]);
  for (let i = 1; i < second.length; i++) {
    const [x, z] = second[i], next = second[i + 1] || [x * 2 - second[i - 1][0], z * 2 - second[i - 1][1]];
    const current = row(second[i], next);
    const S = B.chunkAt(x, z).soup;
    const color = mulC(COL.road, .78 + .42 * fbm(x * .44, z * .44, B.sd, 2));
    const quad = [previous[0], previous[1], current[1], current[0]];
    for (const k of [0, 1, 2, 0, 2, 3]) {
      const [u, y, v] = quad[k];
      S.v(u, y, v, 0, 1, 0, ...color, u * .25, v * .25, L_DIRT, .72, -.8);
    }
    previous = current;
  }
  B.duel = { time: 0, nextAI: 2, units: [], pads: [], nextId: 0, winner: null, lanes: [B.lay.pts, second].map(pts => ({ pts, length: (pts.length - 1) * PATH_STEP })) };
  const d = B.duel, rng = B.rng;
  B.campSites = [];
  d.sides = [0, 1].map(side => {
    const { x, z } = side ? B.lay.cave : B.lay.gate;
    const y = B.heightAt(x, z), yaw = side ? PI : 0;
    const color = C(side ? 0x49799b : 0xad5841), S = new Soup();
    const ground = Math.min(...[-3, 3].flatMap(u => [-2, 2].map(v => B.heightAt(x + u, z + v)))) - y - .15;
    S.box(6.3, .42 - ground, 4.3, 0, (.42 + ground) / 2, 0, COL.stone, { l: L_MASON });
    S.box(5.5, .12, 3.75, 0, .42, 0, COL.woodD, { l: L_WOOD });
    for (const u of [-2.5, -1.55, 1.55, 2.5]) for (const v of [-1.55, 1.55]) {
      S.box(.22, 2.55, .22, u, 1.7, v, COL.woodD, { l: L_WOOD });
    }
    songEaves(S, 3, 3.1, 1.98, 1.05, CAMP_CORNERS);
    S.box(4.8, 2.4, .18, 0, 1.65, -1.6, color, { l: L_CLOTH });
    S.box(2.2, .38, .55, 0, 2.62, 1.55, color, { l: L_WOOD });
    for (const u of [-3.2, 3.2]) {
      S.box(.13, 4.4, .13, u, 1.95, 1.15, COL.woodD, { l: L_WOOD });
      S.box(.08, 1.05, .85, u, 3.54, 1.54, color, { l: L_CLOTH, emis: .08 });
    }
    B.structs.push({ soup: new Soup().merge(S, { p: [x, y, z], ry: yaw }), cx: x, cy: y, cz: z, kind: `duelCamp${side}` });
    for (const lane of [0, 1]) {
      const px = lane ? 7 : -7, pz = z - Math.sign(z) * 2.5;
      for (const u of [-1.8, 1.8]) {
        const gate = new Soup(); gate.box(.34, 2, .4, 0, .91, 0, COL.woodD, { l: L_WOOD });
        gate.box(.56, .28, .56, 0, 1.86, 0, color, { l: L_WOOD });
        B.put(gate, px + u, pz);
      }
      const path = d.lanes[lane].pts;
      for (const [slot, fraction] of [.42, .33, .24, .11].entries()) {
        const i = Math.round((side ? fraction : 1 - fraction) * (path.length - 1));
        const [x, z] = path[i], [ax, az] = path[i - 1], [bx, bz] = path[i + 1];
        const len = Math.hypot(bx - ax, bz - az);
        const preferred = (lane ? 1 : -1) * (slot === 1 ? 1 : -1);
        for (const sign of [preferred, -preferred]) {
          const px = x + (az - bz) / len * sign * 4.2, pz = z + (bx - ax) / len * sign * 4.2;
          if (Math.abs(px) > B.half - 3 || B.dRoadAt(px, pz) < 3.45 ||
              d.pads.some(p => dist2(px, pz, p.x, p.z) < 6 ** 2)) continue;
          const floor = B.heightAt(px, pz), P = new Soup();
          const base = Math.min(floor - .62, ...[-1.3, 1.3].flatMap(u => [-1.3, 1.3].map(v => B.heightAt(px + u, pz + v) - .1))) - floor;
          P.box(2.6, .06 - base, 2.6, 0, (.06 + base) / 2, 0, COL.stone, { l: L_MASON });
          P.box(2.35, .10, 2.35, 0, .04, 0, color, { l: L_MASON });
          B.put(P, px, pz, { y: floor });
          d.pads.push({ x: px, y: floor + .11, z: pz, side, lane, slot, building: null });
          break;
        }
      }
    }
    return { x, y, z, yaw, side, kind: 'camp', level: 1, hp: DUEL_CAMP_HP, gold: side ? 125 : 230, lane: 'split', next: side ? 2.1 : 1.1, heroLane: 0, name: side ? '完颜宗弼' : '赵构', bonus: side ? 1.12 : 1.14 };
  });
  const campZ = B.lay.gate.z, edgeX = B.half - 3, edgeZ = B.halfZ - 3;
  B.beacon = { x: 3.6, y: B.heightAt(3.6, campZ) + .3, z: campZ };
  for (let i = 0; i < 175; i++) {
    const x = rng.range(-edgeX, edgeX), z = rng.range(-edgeZ, edgeZ);
    if (B.dRoadAt(x, z) < 2.9 || (Math.abs(x) < 5.5 && Math.abs(z) > edgeZ - 7) || d.pads.some(p => dist2(x, z, p.x, p.z) < 9)) continue;
    const S = new Soup();
    if (i < 21) PROP.pine(S, rng, rng.range(2.1, 3.9));
    else if (i < 60) S.rock(rng.range(.25, .7), 0, .13, 0, COL.stone, { sq: .58 });
    else PROP.tuft(S, rng);
    B.put(S, x, z, { ry: rng() * TAU });
  }
  dressDuelScenery(B);
}

function initDuel(B) {
  G.maxLives = G.lives = DUEL_CAMP_HP;
  G.phase = 'play'; G.phaseT = 0;
  B.buildSites = B.duel.pads.filter(p => !p.side);
  for (const [side, camp] of B.duel.sides.entries()) {
    prepareDuelDamage(camp, B.pieces.find(p => p.kind === `duelCamp${side}`).mesh, DUEL_CAMP_HP);
  }
  initDuelUI();
}

function prepareDuelDamage(target, mesh, hp) {
  target.mesh = mesh;
  target.maxHp = hp;
  target.colors = mesh.geometry.getAttribute('color').array.slice();
  target.hitAt = -Infinity;
  target.smokeAt = 0;
  target.damageLook = -1;
}

function hitDuelStructure(target, damage, attacker, camp) {
  target.hp = Math.max(0, target.hp - damage);
  target.hitAt = G.t;
  target.impact = Math.sign(target.x - attacker.x) || 1;
  const x = lerp(target.x, attacker.x, .22), z = lerp(target.z, attacker.z, .22);
  const y = target.y + (camp ? 1.5 : .9);
  fxSparks(x, y, z, 5, 3.1, 2.2, 1.3, .4);
  fxDust(x, y, z, 3, .44);
  if (target.hp === 0) {
    fxDust(target.x, target.y + .5, target.z, camp ? 31 : 16, camp ? 1.8 : .92, { speed: 2.8, life: 1.4 });
    fxEmbers(target.x, target.y + .5, target.z, camp ? 16 : 8, .48);
    FX.shake = Math.max(FX.shake, camp ? .42 : .16);
    sfx('crumble', target.x, target.z, camp ? .8 : .46);
  }
}

function updateDuelDamage(target, camp, dt) {
  const { mesh, hp, maxHp, hitAt } = target, age = G.t - hitAt;
  const ratio = hp / maxHp, falling = hp === 0, fall = falling ? sat(age / .65) ** 2 : 0;
  const stage = ratio <= .35 ? 2 : ratio <= .65 ? 1 : 0;
  const flash = !falling && age < .13;
  const look = stage * 2 + Number(flash);
  if (look !== target.damageLook) {
    target.damageLook = look;
    const colors = mesh.geometry.getAttribute('color');
    const dark = 1 - .2 * stage;
    for (let i = 0; i < colors.count; i++) {
      const j = i * 3, base = target.colors;
      colors.setXYZ(i, base[j] * dark + (flash ? .24 : 0), base[j + 1] * dark + (flash ? .09 : 0), base[j + 2] * dark + (flash ? .035 : 0));
    }
    colors.needsUpdate = true;
  }
  const wobble = age < .5 ? Math.sin(age * 30 + 1) * (1 - age / .5) ** 2 * .09 : 0;
  mesh.rotation.z = (target.impact || 1) * (falling ? fall * .95 : stage * .033 + wobble);
  mesh.position.y = target.y - fall * (camp ? 2.2 : 1.45);
  if (stage === 2 && !falling && G.t >= target.smokeAt) {
    target.smokeAt = G.t + (camp ? .27 : .44);
    fxSmoke(target.x + rr(-.33, .33), target.y + (camp ? 2.2 : 1.55), target.z, .28, .92, .12, 2.4, .56, 1.45, .20, .17, .15, .69, { rise: .24 });
  }
  return fall === 1;
}

function addDuelRubble(B, target, camp) {
  const rng = makeRng(B.seed + Math.round(target.x * 23 + target.z * 111));
  const debris = new Soup(), spread = camp ? 2.5 : 1.12;
  for (let i = 0; i < (camp ? 19 : 9); i++) {
    const x = rng.range(-spread, spread), z = rng.range(-spread * .68, spread * .68), size = rng.range(.12, .34);
    const y = Math.max(target.y, B.heightAt(target.x + x, target.z + z)) - target.y;
    if (i % 3) debris.rock(size, x, y + size * .45, z, mixC(COL.stoneD, COL.stoneL, rng.range(.12, .55)), { sq: .68 });
    else debris.box(size * 3.8, size * .52, size * .78, x, y + .12, z, COL.woodD, { l: L_WOOD, r: [.12, rng() * TAU, .16] });
  }
  const mesh = new THREE.Mesh(debris.build(), MAT.world);
  mesh.position.set(target.x, target.y, target.z);
  mesh.castShadow = mesh.receiveShadow = true;
  B.group.add(mesh);
  return mesh;
}

function startDuelConstruction(B, b, parts, nextLevel = 0) {
  const rig = new THREE.Group();
  rig.position.copy(b.mesh.position);
  rig.rotation.y = b.mesh.rotation.y;
  const camp = b.kind === 'camp';
  const scaffold = StructureConstruction.scaffold(rig, camp ? 5.15 : 1.4, camp ? 5.8 : b.kind === 'archer' ? 3.55 : 2.7);
  const gap = camp ? .38 : Math.min(.24, 1.05 / parts.length);
  const steps = StructureConstruction.parts(rig, parts, camp ? .28 : .16, gap, soup => duelBuildingMesh(soup, b.side));
  B.group.add(rig);
  if (!nextLevel) b.mesh.visible = false;
  b.construction = { rig, scaffold, steps, start: G.t, duration: steps.at(-1).t0 + (camp ? .66 : .48), nextLevel };
  fxDust(b.x, b.y + .1, b.z, 7, .85, { speed: 1.6 });
  sfx('hammer', b.x, b.z, .7);
}

function updateDuelConstruction(B, b) {
  const { rig, scaffold, steps, start, duration, nextLevel } = b.construction;
  const time = G.t - start;
  if (b.hp <= 0 || time >= duration) {
    if (b.hp > 0 && nextLevel) finishDuelUpgrade(b, nextLevel, steps);
    StructureConstruction.dispose(rig);
    b.construction = null;
    b.mesh.visible = true;
    if (b.hp > 0) {
      fxDust(b.x, b.y + .15, b.z, 10, 1.15, { speed: 2.2 });
      sfx('buildDone', b.x, b.z, .75);
    }
    return;
  }
  rig.rotation.z = b.mesh.rotation.z;
  const camp = b.kind === 'camp';
  StructureConstruction.update(scaffold, steps, time, duration, b, camp ? .48 : .32, camp ? 2.7 : 2.2);
}

function updateDuelStructures(B) {
  for (const camp of B.duel.sides) {
    if (!camp.mesh.visible) continue;
    const collapsed = updateDuelDamage(camp, true);
    if (camp.construction) updateDuelConstruction(B, camp);
    if (collapsed) {
      camp.mesh.visible = false;
      addDuelRubble(B, camp, true);
    }
  }
  for (const pad of B.duel.pads) {
    const b = pad.building;
    if (!b) continue;
    const collapsed = updateDuelDamage(b, false);
    if (b.construction) updateDuelConstruction(B, b);
    if (collapsed) {
      StructureConstruction.dispose(b.mesh);
      pad.rubble = addDuelRubble(B, b, false);
      pad.building = null;
    }
  }
}

function duelUpgradeCost(b) { return DUEL_UPGRADES[b.kind].cost[b.level - 1]; }

function canDuelUpgrade(B, b) {
  const cost = duelUpgradeCost(b);
  return cost !== undefined && !b.construction && b.hp > 0 && G.phase === 'play' && !G.paused && B.duel.sides[b.side].gold >= cost;
}

function duelCampUpgradeParts(B, camp, level) {
  const color = C(camp.side ? 0x548bad : 0xad5841);
  const trim = C(camp.side ? 0x90becd : 0xdca564);
  const make = (x, z, y, build) => {
    const soup = new Soup();
    build(soup);
    const dir = camp.side ? -1 : 1;
    return { soup: new Soup().merge(soup, { p: [x * dir, 0, z * dir], ry: camp.yaw }), y };
  };
  const towerZ = .35, towerX = 4.15, ledge = 2.45;
  const towers = [-towerX, towerX].map(x => {
    if (level === 2) {
      const dir = camp.side ? -1 : 1;
      const ground = Math.min(0, B.heightAt(camp.x + x * dir, camp.z + towerZ * dir) - camp.y) - .2;
      return make(x, towerZ, 0, S => {
        S.box(1.83, .47 - ground, 1.95, 0, (.47 + ground) / 2, 0, COL.stoneD, { l: L_MASON });
        S.box(1.45, 1.9, 1.56, 0, 1.31, 0, COL.stone, { l: L_MASON });
        S.box(1.8, .25, 1.94, 0, 2.33, 0, COL.stoneL, { l: L_MASON });
        S.box(.19, .56, .06, 0, 1.58, .8, COL.woodD, { l: L_WOOD });
        S.box(1.88, 1.05, .55, -Math.sign(x) * 1.21, .95, .7, COL.stone, { l: L_MASON });
      });
    }
    return make(x, towerZ, ledge, S => {
      for (const [u, v] of CAMP_CORNERS) S.box(.16, 1.34, .16, u * .65, .67, v * .68, COL.woodD, { l: L_WOOD });
      S.box(1.57, .48, .14, 0, .34, .72, color, { l: L_WOOD });
      S.box(.35, .63, .035, 0, .49, .81, trim, { l: L_CLOTH });
      songEaves(S, 1.31, 1.05, 1.1, .55, CAMP_CORNERS);
    });
  });
  if (level === 2) {
    towers.splice(1, 0, make(0, 2.76, 0, S => {
      for (const x of [-1.32, 1.32]) {
        S.box(.67, 2.65, .68, x, 1.26, 0, COL.stone, { l: L_MASON });
        S.box(.8, .14, .8, x, 2.51, 0, COL.stoneL, { l: L_MASON });
      }
      S.box(3.31, .28, .52, 0, 2.55, 0, color, { l: L_WOOD });
      S.box(1.27, .34, .055, 0, 2.46, .29, trim, { l: L_WOOD });
      songEaves(S, 2.71, 1.87, .66, .49, CAMP_CORNERS);
    }));
  } else {
    towers.push(make(0, 0, 3.87, S => {
      S.box(2.56, .76, 1.3, 0, .39, 0, COL.woodD, { l: L_WOOD });
      S.box(2.33, .44, .075, 0, .43, .69, color, { l: L_WOOD });
      S.box(.9, .22, .055, 0, .44, .74, trim, { l: L_WOOD });
      songEaves(S, .81, 1.69, .99, .68, CAMP_CORNERS);
      S.box(1.4, .11, .12, 0, 1.48, 0, trim, { l: L_METAL });
    }));
  }
  return towers;
}

function duelUpgrade(B, b) {
  if (!canDuelUpgrade(B, b)) return false;
  const level = b.level + 1, archer = b.kind === 'archer';
  const parts = b.kind === 'camp' ? duelCampUpgradeParts(B, b, level) : [-1, 1].map(sign => {
    const soup = new Soup(), x = sign * 1.05;
    const z = (b.side ? -1 : 1) * (level === 2 ? .72 : -.72);
    const h = archer ? 1.45 : .7, width = .33;
    soup.box(width, h, width, x, h / 2, z, level === 2 ? COL.stoneL : COL.stone, { l: L_MASON });
    soup.box(width * 1.22, .14, width * 1.22, x, h, z, COL.woodD, { l: L_WOOD });
    soup.box(.08, .92, .08, x, h + .48, z, COL.woodD, { l: L_WOOD });
    soup.box(.05, .46, .37, x, h + .65, z + width * .39, C(b.side ? 0x6998b3 : 0xbd5f40), { l: L_CLOTH });
    return { soup, y: 0 };
  });
  B.duel.sides[b.side].gold -= duelUpgradeCost(b);
  startDuelConstruction(B, b, parts, level);
  return true;
}

function finishDuelUpgrade(b, level, steps) {
  const stats = DUEL_UPGRADES[b.kind], hp = stats.hp[level - 1];
  b.hp += hp - b.maxHp;
  b.maxHp = hp;
  b.level = level;
  if (b.kind === 'camp') {
    b.bonus = (b.side ? 1.12 : 1.14) + stats.bonus[level - 1];
    if (!b.side) { G.maxLives = hp; G.lives = b.hp; }
  } else if (stats.interval) b.next = Math.min(b.next, stats.interval[level - 1]);
  for (const part of steps) {
    const mesh = new THREE.Mesh(part.mesh.geometry.clone(), MAT.world);
    mesh.position.y = part.y;
    mesh.castShadow = mesh.receiveShadow = true;
    b.mesh.add(mesh);
  }
}

function canDuelBuild(B, pad, kind) {
  const def = DUEL_BUILDINGS[kind];
  return !!def && !pad.building && B.duel.sides[pad.side].gold >= def.cost && G.phase === 'play' && !G.paused;
}

function duelBuildingMesh(soup, side) {
  const mesh = StructureConstruction.mesh(soup);
  if (side) {
    const colors = mesh.geometry.getAttribute('color');
    for (let i = 0; i < (colors?.count || 0); i++) colors.setXYZ(i, colors.getX(i) * .82, colors.getY(i) * .96, colors.getZ(i) * 1.21);
    if (colors) colors.needsUpdate = true;
  }
  return mesh;
}

function duelBuild(B, pad, kind) {
  if (!canDuelBuild(B, pad, kind)) return false;
  const def = DUEL_BUILDINGS[kind], side = B.duel.sides[pad.side];
  const parts = kind === 'archer' ? blueprint('archer', 0).pieces
    : campBlueprint('barracks', makeRng(B.seed + pad.side * 101 + pad.lane * 11 + pad.slot));
  const soup = new Soup();
  for (const piece of parts) soup.merge(piece.soup, { p: [0, piece.y, 0] });
  const mesh = duelBuildingMesh(soup, pad.side);
  mesh.position.set(pad.x, pad.y, pad.z);
  mesh.rotation.y = side.yaw;
  if (pad.rubble) {
    StructureConstruction.dispose(pad.rubble); pad.rubble = null;
  }
  B.group.add(mesh);
  side.gold -= def.cost;
  pad.building = { kind, side: pad.side, level: 1, hp: def.hp, next: 2.4, x: pad.x, y: pad.y, z: pad.z };
  prepareDuelDamage(pad.building, mesh, def.hp);
  startDuelConstruction(B, pad.building, parts);
  return true;
}

function duelPosition(B, u) {
  const lane = B.duel.lanes[u.lane], s = u.side ? u.s : lane.length - u.s;
  const f = clamp(s / PATH_STEP, 0, lane.pts.length - 1.0001), i = Math.floor(f);
  const [ax, az] = lane.pts[i], [bx, bz] = lane.pts[i + 1];
  u.x = lerp(ax, bx, f - i) + u.offset; u.z = lerp(az, bz, f - i);
  u.y = B.heightAt(u.x, u.z) + .045;
  u.yaw = Math.atan2(bx - ax, bz - az) + (u.side ? 0 : PI);
}

function duelSpawn(B, side, lane, hero = null, progress = 0, troop = 'infantry') {
  const d = B.duel, def = hero ? DUEL_HEROES[hero] : DUEL_TROOPS[troop];
  if (d.units.filter(u => u.side === side && u.hp > 0).length >= 35) return false;
  const id = d.nextId++, hp = def.hp;
  const u = { side, lane, s: progress, hero, troop: hero ? null : troop, hp, max: hp, dmg: def.dmg, speed: def.speed,
    offset: ((id % 3) - 1) * .62, ph: id * .8, mv: 0, atk: -1, flash: 0, flinch: 0, cool: 0,
    scale: hero ? 1.24 : def.scale, songRole: hero ? 'heavy' : def.songRole,
    type: hero ? (hero === 'hanchang' ? hero : 'skel') : def.jinType,
    def: { scale: 1 }, weapon: KIT.item.sword, shield: !!hero || troop === 'heavy' };
  duelPosition(B, u);
  d.units.push(u);
  return true;
}

function duelRecruit(B, side, hero) {
  const d = B.duel, camp = d.sides[side], def = DUEL_HEROES[hero];
  if (!(side ? hero === 'hanchang' : hero === 'yue' || hero === 'han') || G.phase !== 'play' || G.paused || camp.gold < def.cost || d.units.some(u => u.hero === hero && u.hp > 0)) return false;
  if (!duelSpawn(B, side, camp.lane === 'split' ? camp.heroLane : camp.lane, hero)) return false;
  camp.gold -= def.cost;
  return true;
}

function duelHeroUnit(B, hero) {
  return B.duel.units.find(u => u.hero === hero && u.hp > 0);
}

function duelHeroAction(B, hero) {
  if (G.phase !== 'play' || G.paused) return false;
  const u = duelHeroUnit(B, hero), skill = DUEL_HEROES[hero]?.skill;
  if (!skill) return false;
  if (!u) return duelRecruit(B, 0, hero);
  if (u.skillReadyAt > B.duel.time) return false;
  u.skillReadyAt = B.duel.time + skill.cooldown;
  u.skillUntil = B.duel.time + skill.duration;
  const color = skill.attack ? [1.7, 1.02, .35] : [.62, 1.25, 1.7];
  fxTimed(4, u.x, u.y + .14, u.z, 5, 5, ...color, .82, .85, { ground: true });
  sfx('horn', u.x, u.z, .8);
  return true;
}

function duelAura(B, hero, unit, stat) {
  if (unit.side) return 1;
  const source = duelHeroUnit(B, hero), skill = DUEL_HEROES[hero].skill;
  return source?.skillUntil > B.duel.time && source.lane === unit.lane &&
    dist2(source.x, source.z, unit.x, unit.z) <= skill.radius ** 2 ? skill[stat] : 1;
}

function updateDuel(B, dt) {
  const d = B.duel;
  d.time += dt;
  for (const [side, camp] of d.sides.entries()) {
    camp.gold = Math.min(500, camp.gold + dt * (d.time > 110 ? 13 : side ? 5.5 : 9));
    camp.next -= dt;
    if (camp.next <= 0) {
      camp.next += side ? 5.2 : 6;
      const baseWave = DUEL_CAMP_WAVES[camp.level - 1], flip = camp.waveFlip || 0;
      const wave = side ? [...baseWave, 'infantry'] : baseWave;
      for (const [i, troop] of wave.entries()) {
        const lane = camp.lane === 'split' ? (i % 2) ^ flip : camp.lane;
        duelSpawn(B, side, lane, null, i * .74, troop);
      }
      if (camp.lane === 'split' && (side || camp.level > 1)) camp.waveFlip = flip ^ 1;
    }
  }
  if (d.time >= d.nextAI) {
    const enemy = d.sides[1];
    d.nextAI += 6;
    const pressure = [0, 0];
    for (const u of d.units) if (!u.side && u.hp > 0 && u.s > 12) pressure[u.lane] += u.hero ? 3 : 1;
    const strong = pressure[0] >= pressure[1] ? 0 : 1;
    enemy.lane = pressure[strong] >= 4 && pressure[0] !== pressure[1] ? strong : 'split';
    enemy.heroLane = strong;
    const free = d.pads.filter(p => p.side && !p.building);
    const target = free.find(p => p.lane === strong && p.slot === 0) || free.find(p => p.lane === strong) || free[0];
    if (target && (pressure[strong] >= 2 || d.time < 3 || d.time > 28)) duelBuild(B, target, target.slot === 0 ? 'archer' : 'barracks');
    if (d.time >= 16) duelRecruit(B, 1, 'hanchang');
    if (d.time >= 45) {
      if (enemy.hp < enemy.maxHp * .8 && canDuelUpgrade(B, enemy)) duelUpgrade(B, enemy);
      else if (!target || enemy.gold >= 220) {
        const ready = d.pads.find(p => p.side && p.building && canDuelUpgrade(B, p.building));
        if (ready) duelUpgrade(B, ready.building);
        else if (!target) duelUpgrade(B, enemy);
      }
    }
  }
  for (const p of d.pads) {
    const b = p.building;
    if (!b || b.hp <= 0) continue;
    b.next -= dt;
    if (b.next > 0) continue;
    if (b.kind === 'barracks') {
      const lane = d.lanes[p.lane], at = pathNearForDuel(lane, p);
      duelSpawn(B, p.side, p.lane, null, p.side ? at : lane.length - at);
      b.next = DUEL_UPGRADES.barracks.interval[b.level - 1];
    } else {
      const { range, damage } = DUEL_UPGRADES.archer;
      const target = d.units.find(u => u.side !== p.side && u.hp > 0 && dist2(u.x, u.z, p.x, p.z) < range[b.level - 1] ** 2);
      if (target) {
        target.hp -= damage[b.level - 1] * duelAura(B, 'han', target, 'defense'); target.flash = .65; b.next = 1.12;
        sfx('arrow', p.x, p.z, .4);
        fxTimed(1, target.x, target.y + .85, target.z, .55, .55, 1.8, 1, .45, .75, .15);
      }
    }
  }
  for (const u of d.units) {
    if (u.hp <= 0) continue;
    const lane = d.lanes[u.lane], enemy = d.sides[1 - u.side];
    u.flash = Math.max(0, u.flash - dt * 5); u.cool -= dt;
    u.atk = u.atk < 0 || u.atk + dt * 3 >= 1 ? -1 : u.atk + dt * 3;
    let target = d.units.find(v => v.side !== u.side && v.lane === u.lane && v.hp > 0 && dist2(u.x, u.z, v.x, v.z) < 2.7);
    if (!target) target = d.pads.find(p => p.side !== u.side && p.lane === u.lane && p.building?.hp > 0 && dist2(u.x, u.z, p.x, p.z) < 5.2 ** 2)?.building;
    if (!target && u.s >= lane.length - .02) target = enemy;
    u.mv = damp(u.mv, target ? 0 : 1, 14, dt);
    u.ph += dt * (1 + u.mv * 10);
    if (!target) {
      u.s = Math.min(lane.length, u.s + u.speed * dt);
      duelPosition(B, u);
    } else if (u.cool <= 0) {
      u.cool = .92 + (u.offset + .62) * .12; u.atk = 0;
      if (target !== enemy) u.yaw = Math.atan2(target.x - u.x, target.z - u.z);
      const damage = u.dmg * d.sides[u.side].bonus * duelAura(B, 'yue', u, 'attack');
      if (target.mesh) hitDuelStructure(target, damage, u, target === enemy);
      else { target.hp -= damage * duelAura(B, 'han', target, 'defense'); target.flash = .8; }
      sfx('hit', u.x, u.z, .32);
      if (target === enemy && target.hp <= 0) {
        d.winner = u.side;
        G.phase = u.side ? 'defeat' : 'clear'; G.phaseT = 0;
        break;
      }
    }
  }
  for (const u of d.units) if (u.hp <= 0) {
    d.sides[1 - u.side].gold += u.hero ? 22 : 5;
    if (u.side) G.slain++;
    fxDust(u.x, u.y, u.z, 4, .45);
  }
  d.units = d.units.filter(u => u.hp > 0);
  G.lives = d.sides[0].hp;
}

function pathNearForDuel(lane, pad) {
  let best = Infinity, at = 0;
  lane.pts.forEach(([x, z], i) => {
    const gap = dist2(x, z, pad.x, pad.z);
    if (gap < best) { best = gap; at = i * PATH_STEP; }
  });
  return at;
}

function drawDuelUnits(B) {
  const d = B.duel;
  for (const u of d.units) {
    if (u.side) rigSongMonster(u); else rigDefender(u);
    if (u.hero || u.hp < u.max) G.hbars.push({ x: u.x, y: u.y + (u.hero ? 2.45 : 1.8), z: u.z, f: u.hp / u.max, man: !u.side, name: DUEL_HEROES[u.hero]?.name, hero: !!u.hero });
  }
  for (const p of d.pads) {
    const b = p.building;
    if (!b || b.hp <= 0 || b.hp === b.maxHp) continue;
    G.hbars.push({ x: p.x, y: p.y + (b.kind === 'archer' ? 3.35 : 2.7), z: p.z, f: b.hp / b.maxHp, man: !p.side, structure: true });
  }
  for (const [side, camp] of d.sides.entries()) {
    if (!camp.hp) continue;
    const guard = { x: camp.x, y: camp.y + .5, z: camp.z + (side ? -1 : 1) * 2.4, yaw: camp.yaw, scale: 1.33, ph: G.t, mv: 0, atk: -1, flinch: 0, flash: 0, songRole: 'heavy', type: 'jinHeavy', def: { scale: 1 }, weapon: KIT.item.sword };
    if (side) rigSongMonster(guard); else rigDefender(guard);
  }
}


// Keep the original words available to assistive technology and use the HUD glyphs on screen.
function pixelDialogText(element, text, lines = [text]) {
  element.classList.add('pixel-dialog-text');
  const readable = document.createElement('span');
  readable.className = 'pixel-dialog-readable';
  readable.textContent = text;
  const color = getComputedStyle(element).color;
  const fragments = lines.map(line => {
    const canvas = document.createElement('canvas');
    canvas.className = 'pixel-dialog-glyphs';
    canvas.setAttribute('aria-hidden', 'true');
    const scale = 2, width = PX.measure(line);
    canvas.width = width * scale;
    canvas.height = PX.LINE * scale;
    canvas.style.width = `${width / PX.LINE}em`;
    PX.text(canvas.getContext('2d'), line, 0, 0, scale, color);
    return canvas;
  });
  element.replaceChildren(readable, ...fragments);
}

function pixelDialogLabels(dialog) {
  for (const element of dialog.querySelectorAll('[data-pixel-label]')) {
    if (element.classList.contains('pixel-dialog-text')) continue;
    const words = element.textContent.trim();
    const lines = Array.from(element.children, part => part.textContent.trim());
    pixelDialogText(element, words, lines.length ? lines : [words]);
  }
}

const PX = (() => {
  const LINE = 9, CAP = 7, GAP = 1, CACHE_MAX = 500;

  const SRC = {
    '!': '#/#/#/#/#/./#',
    '"': '#.#/#.#',
    '#': '.#.#./.#.#./#####/.#.#./#####/.#.#./.#.#.',
    '$': '..#../.####/#.#../.###./..#.#/####./..#..',
    '%': '##.../##..#/...#./..#../.#.../#..##/...##',
    '&': '.##../#..#./#.#../.#.../#.#.#/#..#./.##.#',
    "'": '#/#',
    '(': '.#/#./#./#./#./#./.#',
    ')': '#./.#/.#/.#/.#/.#/#.',
    '*': '1:#.#/.#./#.#',
    '+': '2:.#./###/.#.',
    ',': '5:.#/.#/#.',
    '-': '3:###',
    '.': '6:#',
    '/': '..#/..#/.#./.#./.#./#../#..',
    '0': '.###./#...#/#..##/#.#.#/##..#/#...#/.###.',
    '1': '..#../.##../..#../..#../..#../..#../.###.',
    '2': '.###./#...#/....#/...#./..#../.#.../#####',
    '3': '.###./#...#/....#/..##./....#/#...#/.###.',
    '4': '...#./..##./.#.#./#..#./#####/...#./...#.',
    '5': '#####/#..../####./....#/....#/#...#/.###.',
    '6': '..##./.#.../#..../####./#...#/#...#/.###.',
    '7': '#####/....#/...#./..#../..#../..#../..#..',
    '8': '.###./#...#/#...#/.###./#...#/#...#/.###.',
    '9': '.###./#...#/#...#/.####/....#/...#./.##..',
    ':': '2:#/././#',
    ';': '2:.#/../../.#/.#/#.',
    '<': '1:..#/.#./#../.#./..#',
    '=': '2:###/.../###',
    '>': '1:#../.#./..#/.#./#..',
    '?': '.###./#...#/....#/...#./..#../...../..#..',
    '@': '.###./#...#/#.###/#.#.#/#.###/#..../.###.',
    'A': '.###./#...#/#...#/#####/#...#/#...#/#...#',
    'B': '####./#...#/#...#/####./#...#/#...#/####.',
    'C': '.###./#...#/#..../#..../#..../#...#/.###.',
    'D': '####./#...#/#...#/#...#/#...#/#...#/####.',
    'E': '#####/#..../#..../####./#..../#..../#####',
    'F': '#####/#..../#..../####./#..../#..../#....',
    'G': '.###./#...#/#..../#.###/#...#/#...#/.###.',
    'H': '#...#/#...#/#...#/#####/#...#/#...#/#...#',
    'I': '###/.#./.#./.#./.#./.#./###',
    'J': '...#/...#/...#/...#/...#/#..#/.##.',
    'K': '#...#/#..#./#.#../##.../#.#../#..#./#...#',
    'L': '#.../#.../#.../#.../#.../#.../####',
    'M': '#...#/##.##/#.#.#/#.#.#/#...#/#...#/#...#',
    'N': '#...#/#...#/##..#/#.#.#/#..##/#...#/#...#',
    'O': '.###./#...#/#...#/#...#/#...#/#...#/.###.',
    'P': '####./#...#/#...#/####./#..../#..../#....',
    'Q': '.###./#...#/#...#/#...#/#.#.#/#..#./.##.#',
    'R': '####./#...#/#...#/####./#.#../#..#./#...#',
    'S': '.###./#...#/#..../.###./....#/#...#/.###.',
    'T': '#####/..#../..#../..#../..#../..#../..#..',
    'U': '#...#/#...#/#...#/#...#/#...#/#...#/.###.',
    'V': '#...#/#...#/#...#/#...#/#...#/.#.#./..#..',
    'W': '#...#/#...#/#...#/#.#.#/#.#.#/#.#.#/.#.#.',
    'X': '#...#/#...#/.#.#./..#../.#.#./#...#/#...#',
    'Y': '#...#/#...#/.#.#./..#../..#../..#../..#..',
    'Z': '#####/....#/...#./..#../.#.../#..../#####',
    '[': '##/#./#./#./#./#./##',
    '\\': '#../#../.#./.#./.#./..#/..#',
    ']': '##/.#/.#/.#/.#/.#/##',
    '^': '.#./#.#',
    '_': '7:####',
    '`': '#./.#',
    'a': '2:.###./....#/.####/#...#/.####',
    'b': '#..../#..../####./#...#/#...#/#...#/####.',
    'c': '2:.###/#.../#.../#.../.###',
    'd': '....#/....#/.####/#...#/#...#/#...#/.####',
    'e': '2:.###./#...#/#####/#..../.###.',
    'f': '..##/.#../####/.#../.#../.#../.#..',
    'g': '2:.####/#...#/#...#/#...#/.####/....#/.###.',
    'h': '#..../#..../####./#...#/#...#/#...#/#...#',
    'i': '#/./#/#/#/#/#',
    'j': '..#/.../..#/..#/..#/..#/..#/..#/##.',
    'k': '#.../#.../#..#/#.#./##../#.#./#..#',
    'l': '#./#./#./#./#./#./.#',
    'm': '2:####./#.#.#/#.#.#/#.#.#/#.#.#',
    'n': '2:####./#...#/#...#/#...#/#...#',
    'o': '2:.###./#...#/#...#/#...#/.###.',
    'p': '2:####./#...#/#...#/#...#/####./#..../#....',
    'q': '2:.####/#...#/#...#/#...#/.####/....#/....#',
    'r': '2:#.##/##../#.../#.../#...',
    's': '2:.####/#..../.###./....#/####.',
    't': '1:.#../####/.#../.#../.#../..##',
    'u': '2:#...#/#...#/#...#/#...#/.####',
    'v': '2:#...#/#...#/#...#/.#.#./..#..',
    'w': '2:#...#/#...#/#.#.#/#.#.#/.#.#.',
    'x': '2:#...#/.#.#./..#../.#.#./#...#',
    'y': '2:#...#/#...#/#...#/#...#/.####/....#/.###.',
    'z': '2:#####/...#./..#../.#.../#####',
    '{': '..#/.#./.#./#../.#./.#./..#',
    '|': '#/#/#/#/#/#/#',
    '}': '#../.#./.#./..#/.#./.#./#..',
    '~': '2:.#.../#.#.#/...#.',
    '·': '3:#',
    '×': '3:#.#/.#./#.#',
    '←': '1:..#../.#.../#####/.#.../..#..',
    '→': '1:..#../...#./#####/...#./..#..',
    '↑': '..#../.###./#.#.#/..#../..#../..#../..#..',
    '↓': '..#../..#../..#../..#../#.#.#/.###./..#..',
    '–': '3:####',
    '…': '6:#.#.#',
  };
  const UNKNOWN_SRC = '1:####/#..#/#..#/#..#/#..#/####';

  function parse(def) {
    let off = 0, s = def;
    if (s.length > 1 && s[1] === ':' && s[0] >= '0' && s[0] <= '9') { off = +s[0]; s = s.slice(2); }
    const rows = s.split('/');
    let w = 0;
    for (const r of rows) if (r.length > w) w = r.length;
    const bits = new Uint8Array(LINE);
    for (let i = 0; i < rows.length && off + i < LINE; i++) {
      const r = rows[i]; let b = 0;
      for (let x = 0; x < r.length; x++) if (r[x] === '#') b |= 1 << x;
      bits[off + i] = b;
    }
    return { w, bits };
  }

  const glyphs = new Map();
  glyphs.set(' ', { w: 3, bits: new Uint8Array(LINE) });
  for (const ch in SRC) glyphs.set(ch, parse(SRC[ch]));
  const UNKNOWN = parse(UNKNOWN_SRC);
  const CJK = /[\u2e80-\u9fff\uff01-\uff60]/u;
  const CJK_GLYPH = { w: 8 };
  const glyph = ch => glyphs.get(ch) || (CJK.test(ch) ? CJK_GLYPH : UNKNOWN);

  function measure(str) {
    str = String(str);
    let w = 0, n = 0;
    for (const ch of str) { w += glyph(ch).w + GAP; n++; }
    return n ? w - GAP : 0;
  }

  const cache = new Map();
  const DIRS = [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]];

  function remember(key, entry) {
    cache.set(key, entry);
    if (cache.size > CACHE_MAX) cache.delete(cache.keys().next().value);
    return entry;
  }

  function run(str, color, shadow, outline, scale) {
    const key = 't\u0001' + scale + '\u0001' + str + '\u0001' + color + '\u0001' + shadow + '\u0001' + outline;
    const hit = cache.get(key);
    if (hit) { cache.delete(key); cache.set(key, hit); return hit; }
    const gl = [];
    let w = 0;
    for (const ch of str) { const g = glyph(ch); gl.push([ch, g]); w += g.w + GAP; }
    if (gl.length) w -= GAP;
    const o = outline ? 1 : 0, sh = shadow ? 1 : 0;
    const cv = document.createElement('canvas');
    cv.width = Math.max(1, (w + 2 * o + sh) * scale);
    cv.height = (LINE + 2 * o + sh) * scale;
    const c = cv.getContext('2d');
    if (CJK.test(str)) {
      c.font = `600 ${8 * scale}px CinderwatchSC, "PingFang SC", "Microsoft YaHei", "Noto Sans CJK SC", sans-serif`;
      c.textBaseline = 'ideographic';
    }
    const paint = (dx, dy) => {
      let x = o + dx;
      for (const [ch, g] of gl) {
        if (g === CJK_GLYPH) c.fillText(ch, x * scale, (o + dy + 8) * scale, g.w * scale);
        else for (let r = 0; r < LINE; r++) {
          let b = g.bits[r], cx = 0;
          while (b) { if (b & 1) c.fillRect((x + cx) * scale, (o + r + dy) * scale, scale, scale); b >>= 1; cx++; }
        }
        x += g.w + GAP;
      }
    };
    if (shadow) {
      c.fillStyle = shadow;
      paint(1, 1);
      if (outline) for (const d of DIRS) paint(d[0] + 1, d[1] + 1);
    }
    if (outline) { c.fillStyle = outline; for (const d of DIRS) paint(d[0], d[1]); }
    c.fillStyle = color;
    paint(0, 0);
    return remember(key, { cv, w, o });
  }

  const NOOPT = {};

  function text(ctx, str, x, y, s, color, opts) {
    str = String(str);
    if (!str.length) return 0;
    s = Math.max(1, Math.round(s || 1));
    const op = opts || NOOPT;
    const scale = CJK.test(str) ? s : 1;
    const e = run(str, color || '#ffffff', op.shadow || '', op.outline || '', scale);
    const wpx = e.w * s;
    let dx = x;
    if (op.align === 'c') dx = x - wpx / 2; else if (op.align === 'r') dx = x - wpx;
    dx = Math.round(dx); const dy = Math.round(y);
    const a = op.alpha === undefined ? 1 : op.alpha;
    if (a <= 0) return wpx;
    if (ctx.imageSmoothingEnabled) ctx.imageSmoothingEnabled = false;
    const ga = ctx.globalAlpha;
    if (a < 1) ctx.globalAlpha = ga * a;
    ctx.drawImage(e.cv, dx - e.o * s, dy - e.o * s, e.cv.width * s / scale, e.cv.height * s / scale);
    if (a < 1) ctx.globalAlpha = ga;
    return wpx;
  }

  const PAL = {
    G: '#e8b04a', g: '#a8742a', Y: '#ffe2a0',
    B: '#e9dfc8', b: '#b9ad93',
    E: '#ff8a3c', e: '#c9481e', d: '#7a2a14',
    C: '#8fc7ff', c: '#4f86c6',
    S: '#9aa3b0', s: '#5b6472', k: '#353b49',
    W: '#8a6a48', w: '#5a4330',
    o: '#0b0d14',
  };

  const ICONS = {
    coin: [
      '..oooo..',
      '.oYYGGo.',
      'oYGGGGgo',
      'oYGgGGgo',
      'oGGgGGgo',
      'oGGGGggo',
      '.oGgggo.',
      '..oooo..',
    ],
    flame: [
      '....o...',
      '...oEo..',
      '...oEEo.',
      '..oEEEo.',
      '.oEEYEEo',
      'oEEYYEEo',
      'oEYYYYEo',
      'oeEYYEeo',
      '.oeEEeo.',
      '..oooo..',
    ],
    skull: [
      '..ooooo..',
      '.oBBBBBo.',
      'oBBBBBBBo',
      'oBooBooBo',
      'oBooBooBo',
      'oBBBoBBbo',
      '.oBBBBbo.',
      '.oBoBobo.',
      '..ooooo..',
    ],
    banner: [
      'S.......',
      'Wddddddd',
      'WeEEEEEe',
      'WeEEYEEe',
      'WeEYEYEe',
      'WeEEYEEe',
      'WeEEEEEe',
      'WeEe.eEe',
      'Wed...de',
      'W.......',
    ],
    hourglass: [
      'WWWWWWW',
      '.S...S.',
      '.SGGGS.',
      '..SGS..',
      '...S...',
      '..SGS..',
      '.S.G.S.',
      '.SGGGS.',
      'WWWWWWW',
    ],
    sound: [
      '...B......',
      '..BB...G..',
      'BBBB....G.',
      'BBBB.G..G.',
      'BBBB.G..G.',
      'BBBB....G.',
      '..bb...G..',
      '...b......',
    ],
    mute: [
      '...B......',
      '..BB......',
      'BBBB.e..e.',
      'BBBB..ee..',
      'BBBB..ee..',
      'BBBB.e..e.',
      '..bb......',
      '...b......',
    ],
    archer: [
      '...WW........',
      '...bWWW......',
      '...b..WW.....',
      '...b...WW....',
      '...b....W.E..',
      '...b....WEYE.',
      'bBSSSSSSSSYYE',
      '...b....WEYE.',
      '...b....W.E..',
      '...b...WW....',
      '...b..WW.....',
      '...bWWW......',
      '...WW........',
    ],
    songBow: [
      '.............',
      '.....YYY.....',
      '...WWWGWWW...',
      '..WW..G..WW..',
      '.Ww...G...wW.',
      '..W...G...W..',
      '...W..W..W...',
      '....W.W.W....',
      '.....WWW.....',
      '......W......',
      '.....wWw.....',
      '.....wWw.....',
      '.............',
    ],
    songBarrier: [
      '.............',
      '.Y...Y...Y...',
      '.WW..WW..WW..',
      '..Ww..Ww..Ww.',
      '..WW..WW..WW.',
      '...Ww..Ww..Ww',
      '..WWWWWWWWW..',
      '.wWWgWWgWWWW.',
      '..wWw..wWw...',
      '..WW....WW...',
      '.wW....wW....',
      '.............',
    ],
    songThrower: [
      '.............',
      '.........SS..',
      '........SbsS.',
      '........wWw..',
      '.......Ww....',
      '......Ww.....',
      '.....Ww......',
      '....GWW......',
      '...Ww.WW.....',
      '..WW...WW....',
      '.WWWWWWWWWW..',
      '.wWwWwWwWwW..',
      '.............',
    ],
    bombard: [
      '.............',
      '...........S.',
      '.........Sso.',
      '.......SSSso.',
      '.E...SSSSsks.',
      '.e.SSSSsssk..',
      '.SSSSssss....',
      'sSSssssww....',
      'sssssooowww..',
      '.sswoWWWowww.',
      '...woWSWowww.',
      '....oWWWo....',
      '.....ooo.....',
    ],
    spire: [
      '.....C.......',
      '....CCc......',
      '....CCc....C.',
      '.....c....CC.',
      '.........CC..',
      '....sSk.CCCC.',
      '....sSk...Cc.',
      '....sCk..Cc..',
      '....sSk..c...',
      '...ssSkk.....',
      '...sSSSk.....',
      '..ssSSSkk....',
      '..sssskkk....',
    ],
    guard: [
      '..........oB.',
      '.sssssss.oBBo',
      '.sCCCCCCoBBo.',
      '.sCCCCCoBBo..',
      '.sCCccoBBo.s.',
      '.sCCcoBBocCs.',
      '.sCo.BBocCCs.',
      '.sGGoBocCCCs.',
      '..GGGocCCCs..',
      '.oGoGGoCCCs..',
      'oGo.sGocCs...',
      '.o...sscs....',
      '......ss.....',
    ],
    upgrade: [
      '....Y....',
      '...YGG...',
      '..YG.GG..',
      '.YG...GG.',
      '....G....',
      '...GGg...',
      '..GG.gg..',
      '.GG...gg.',
      '.........',
    ],
    sell: [
      '..ooooo..',
      '.oYYGGGo.',
      '.oYGgGGo.',
      '.oGGgGgo.',
      '.oGGGggo.',
      '..ooooo..',
      '..EEEEE..',
      '...EeE...',
      '....e....',
    ],
    helm: [
      '....E....',
      '..SSSSS..',
      '.SBSSSSs.',
      '.SSSSSSs.',
      '.SooSoos.',
      '.SS.S.ss.',
      '.SS.S.ss.',
      '..S...s..',
    ],
    hand: [
      '...oo....',
      '..oBBo...',
      '..oBBo...',
      '..oBBooo.',
      '..oBBbBbo',
      'ooBBBbBbo',
      'oBBBBBBBo',
      '.oBBBBbo.',
      '..ooooo..',
    ],
    star: [
      '..Y..',
      'YGGGG',
      '.GGG.',
      'GG.Gg',
      'G...g',
    ],
    starEmpty: [
      '..s..',
      'sssss',
      '.sss.',
      'ss.ss',
      's...s',
    ],
  };

  const iconMeta = {};
  for (const name in ICONS) {
    const rows = ICONS[name];
    let w = 0;
    for (const r of rows) if (r.length > w) w = r.length;
    iconMeta[name] = [w, rows.length];
  }

  function iconCanvas(name) {
    const key = 'i\u0001' + name;
    const hit = cache.get(key);
    if (hit) { cache.delete(key); cache.set(key, hit); return hit; }
    const rows = ICONS[name], m = iconMeta[name];
    const cv = document.createElement('canvas');
    cv.width = m[0]; cv.height = m[1];
    const c = cv.getContext('2d');
    for (let y = 0; y < rows.length; y++) {
      const r = rows[y];
      for (let x = 0; x < r.length; x++) {
        const col = PAL[r[x]];
        if (col) { c.fillStyle = col; c.fillRect(x, y, 1, 1); }
      }
    }
    return remember(key, { cv });
  }

  function icon(ctx, name, x, y, s, alpha) {
    if (!ICONS[name]) return;
    const a = alpha === undefined ? 1 : alpha;
    if (a <= 0) return;
    s = Math.max(1, Math.round(s || 1));
    const e = iconCanvas(name);
    if (ctx.imageSmoothingEnabled) ctx.imageSmoothingEnabled = false;
    const ga = ctx.globalAlpha;
    if (a < 1) ctx.globalAlpha = ga * a;
    ctx.drawImage(e.cv, Math.round(x), Math.round(y), e.cv.width * s, e.cv.height * s);
    if (a < 1) ctx.globalAlpha = ga;
  }

  function iconSize(name) {
    const m = iconMeta[name];
    return m ? [m[0], m[1]] : [0, 0];
  }

  return { LINE, CAP, measure, text, icon, iconSize, icons: Object.keys(ICONS), palette: PAL };
})();

const BattleWidgets = {
  meter(c, { x, y, width, height, border, background, color, fill }) {
    c.fillStyle = background;
    c.fillRect(x - border, y - border, width + 2 * border, height + 2 * border);
    c.fillStyle = color;
    c.fillRect(x, y, fill, height);
  },

  structureDetails(ui, { title, lines, actions = [], status, level, minWidth = 0, rowGap = 6, buttonHeight }) {
    const { c, s, LH, mp, text, tw, colors, place, plate, button } = ui;
    const gap = 3 * s, iconW = 9 * s;
    const actionW = Math.max(0, ...actions.map(a => Math.max(tw(a.label), tw(a.measureAs || '')))) + iconW + 11 * s;
    const rowWidth = actions.length ? actionW * actions.length + gap * (actions.length - 1) : tw(status || '');
    const w = Math.max(minWidth, rowWidth, tw(title) + (level == null ? 0 : 26 * s), ...lines.map(l => tw(l.text))) + mp * 2;
    const by0 = mp + LH * (lines.length + 1) + rowGap * s;
    const h = by0 + (status ? LH : buttonHeight) + mp;
    const [x, y] = place(w, h), bx = x + mp, by = y + by0;
    plate(x, y, w, h);
    text(title, bx, y + mp - s, colors.amber);
    if (level != null) for (let i = 0; i < 3; i++) {
      PX.icon(c, i <= level ? 'star' : 'starEmpty', x + w - mp - (3 - i) * 6 * s, y + mp, s);
    }
    lines.forEach((l, i) => text(l.text, bx, y + mp + LH * (i + 1) + (level == null ? 0 : s), l.color));
    if (status) text(status, bx, by, colors.dim);
    const bw = actions.length ? Math.floor((w - mp * 2 - gap * (actions.length - 1)) / actions.length) : 0;
    actions.forEach((a, i) => {
      const x = bx + i * (bw + gap);
      const r = button(x, by, bw, buttonHeight, a.id, a.enabled, a.run, null, a.selected);
      const tx = x + (a.center ? Math.round((bw - tw(a.label) - 12 * s) / 2) : 4 * s);
      const ty = by + Math.round((buttonHeight - LH) / 2) + r.dy;
      PX.icon(c, a.icon, tx, ty, s, a.enabled ? 1 : a.disabledOpacity ?? .4);
      text(a.label, tx + iconW + 3 * s, ty, a.color);
    });
    return { x, y, w, h };
  },
};

const HeroCard = (() => {
  function pixelLabel(className) {
    const canvas = document.createElement('canvas');
    canvas.className = `hero-pixel ${className}`;
    canvas.setAttribute('aria-hidden', 'true');
    return canvas;
  }

  function drawLabel(canvas, label, color) {
    const key = `${label}/${color}`;
    if (canvas.dataset.label === key) return;
    canvas.dataset.label = key;
    const scale = 2, width = PX.measure(label);
    canvas.width = width * scale;
    canvas.height = PX.LINE * scale;
    PX.text(canvas.getContext('2d'), label, 0, 0, scale, color);
    canvas.style.setProperty('--glyph-width', `${width / PX.LINE}em`);
  }

  function create(id, { title, action, labels }) {
    const slot = document.createElement('div');
    slot.className = 'hero-slot';
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.hero = id;
    button.title = title;
    button.style.setProperty('--hero-color', HERO_PORTRAIT_COLORS[id].crest);
    button.addEventListener('click', action);
    const copy = document.createElement('span');
    copy.className = 'hero-card-labels';
    const fields = labels.map(className => {
      if (className === 'hero-custom-text' || className === 'hero-duel-state') {
        const span = document.createElement('span');
        span.className = className;
        return span;
      }
      return pixelLabel(className);
    });
    copy.append(...fields);
    button.append(makeHeroPortrait(id), copy);
    slot.append(button);
    return { slot, button, fields };
  }

  return { create, pixelLabel, drawLabel };
})();


const HERO_PORTRAIT_COLORS = {
  custom: { bg: '#312536', crest: '#bb91da', plate: '#514066', light: '#83659d', trim: '#e2bb88' },
  yue: { bg: '#381f23', crest: '#c45140', plate: '#77332e', light: '#ae5140', trim: '#e5b670' },
  li: { bg: '#202c39', crest: '#5186a2', plate: '#35485b', light: '#5d8293', trim: '#b2c0b7' },
  han: { bg: '#23333c', crest: '#679aab', plate: '#345460', light: '#628a95', trim: '#d1b279' },
  zhang: { bg: '#1d3530', crest: '#72976f', plate: '#31594e', light: '#518573', trim: '#c5a66b' },
};

function makeHeroPortrait(id, appearance, canvas = document.createElement('canvas')) {
  canvas.className = 'hero-portrait';
  canvas.setAttribute('aria-hidden', 'true');
  canvas.width = 24;
  canvas.height = 24;
  const ctx = canvas.getContext('2d');
  const palette = appearance ? { ...HERO_PORTRAIT_COLORS.custom,
    crest: appearance.color, plate: `color-mix(in srgb, ${appearance.color} 55%, #20202a)`,
    light: `color-mix(in srgb, ${appearance.color} 75%, #ded0c6)` } : HERO_PORTRAIT_COLORS[id];
  if (appearance) id = CUSTOM_OUTFITS[appearance.outfit];
  const ink = '#14151a';
  const block = (color, x, y, w, h) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  };
  // Sample the shapes on the sprite grid so edges never get antialiased.
  const shape = (color, points) => {
    ctx.beginPath();
    points.forEach(([x, y], index) => index ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
    ctx.closePath();
    for (let y = 0; y < canvas.height; y++) for (let x = 0; x < canvas.width; x++) {
      if (ctx.isPointInPath(x + .5, y + .5)) block(color, x, y, 1, 1);
    }
  };
  block(palette.bg, 0, 0, 24, 24);
  block(palette.plate, 1, 1, 22, 1);
  block('#1a2027', 0, 19, 24, 5);
  block(palette.crest, 2, 3, 1, 8);
  block(palette.plate, 21, 6, 1, 8);
  shape(ink, [[1,24],[2,20],[5,17],[9,15],[15,15],[19,17],[22,20],[23,24]]);
  shape(palette.plate, [[2,24],[4,20],[8,17],[16,17],[20,20],[22,24]]);
  shape(palette.light, [[3,22],[5,19],[8,18],[10,20],[8,22]]);
  shape(palette.light, [[15,20],[17,18],[20,20],[21,22],[17,22]]);
  block(palette.trim, 4, 22, 4, 1);
  block(palette.trim, 17, 22, 4, 1);
  shape(ink, [[6,7],[9,4],[15,4],[19,7],[19,13],[16,17],[14,20],[10,19],[7,16],[5,12]]);
  shape('#9a5c42', [[7,10],[17,9],[18,12],[16,16],[14,18],[10,17],[7,14]]);
  shape('#cd8a5f', [[8,9],[16,9],[16,14],[14,16],[10,16],[8,13]]);
  block('#e3ad76', 9, 11, 3, 1);
  block('#e3ad76', 12, 12, 1, 2);
  block(ink, 9, 11, 2, 1);
  block(ink, 14, 11, 2, 1);
  block('#704630', 11, 15, 3, 1);
  if (id === 'yue') {
    shape(ink, [[10,5],[11,2],[15,0],[18,1],[16,3],[15,6]]);
    shape(palette.crest, [[11,5],[12,2],[15,1],[17,1],[15,3],[14,5]]);
    shape('#56606b', [[6,8],[8,5],[12,4],[16,5],[19,8],[17,10],[8,10]]);
    block('#87908d', 9, 6, 5, 1);
    block(palette.trim, 7, 9, 11, 1);
    block(palette.trim, 12, 7, 1, 2);
    block(palette.crest, 10, 19, 5, 4);
  } else if (id === 'li') {
    shape('#556877', [[5,8],[7,5],[10,3],[14,3],[17,5],[19,8],[18,12],[16,10],[8,10],[6,13]]);
    block('#9aa9a6', 10, 4, 2, 3);
    block(palette.trim, 7, 8, 11, 1);
    block('#758d90', 6, 10, 1, 4);
    block('#758d90', 17, 10, 1, 4);
    shape('#35292a', [[8,14],[11,15],[14,15],[17,13],[16,17],[13,20],[10,18]]);
    block('#765446', 11, 17, 2, 1);
  } else {
    shape(ink, [[5,9],[7,5],[9,4],[16,4],[19,7],[21,9],[20,13],[18,13],[18,9]]);
    shape(palette.light, [[6,9],[8,6],[12,5],[16,6],[19,8],[17,10],[8,10]]);
    block(palette.trim, 8, 8, 8, 1);
    block(palette.crest, 17, 9, 3, 2);
    shape('#372a28', [[8,14],[11,15],[14,15],[17,13],[16,17],[13,18],[10,17]]);
    shape('#a38351', [[7,18],[9,17],[17,22],[17,24],[15,24]]);
  }
  return canvas;
}


const MAP_PICKER = (() => {
  const dialog = document.getElementById('map-picker');
  const options = document.getElementById('map-options');
  const cancel = document.getElementById('map-cancel');
  const form = dialog.querySelector('form'), season = form.elements.season;
  const weather = form.elements.weather, weatherValue = document.getElementById('map-weather-value');
  const atlas = document.getElementById('map-atlas'), view = document.getElementById('map-atlas-view');
  const sheet = document.getElementById('map-atlas-sheet'), image = document.getElementById('map-atlas-image');
  const title = document.getElementById('map-atlas-name'), seasonNote = document.getElementById('map-atlas-season');
  const objective = document.getElementById('map-atlas-objective');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const thumbnails = {"ashen-autumn": "media/map-thumbnails/ashen-autumn.webp", "ashen-spring": "media/map-thumbnails/ashen-spring.webp", "ashen-summer": "media/map-thumbnails/ashen-summer.webp", "ashen-winter": "media/map-thumbnails/ashen-winter.webp", "ashen": "media/map-thumbnails/ashen.webp", "bagong-spring": "media/map-thumbnails/bagong-spring.webp", "bagong-summer": "media/map-thumbnails/bagong-summer.webp", "bagong-winter": "media/map-thumbnails/bagong-winter.webp", "bagong": "media/map-thumbnails/bagong.webp", "dunes-autumn": "media/map-thumbnails/dunes-autumn.webp", "dunes-spring": "media/map-thumbnails/dunes-spring.webp", "dunes-summer": "media/map-thumbnails/dunes-summer.webp", "dunes-winter": "media/map-thumbnails/dunes-winter.webp", "dunes": "media/map-thumbnails/dunes.webp", "ember-autumn": "media/map-thumbnails/ember-autumn.webp", "ember-spring": "media/map-thumbnails/ember-spring.webp", "ember-summer": "media/map-thumbnails/ember-summer.webp", "ember-winter": "media/map-thumbnails/ember-winter.webp", "ember": "media/map-thumbnails/ember.webp", "fen-autumn": "media/map-thumbnails/fen-autumn.webp", "fen-spring": "media/map-thumbnails/fen-spring.webp", "fen-summer": "media/map-thumbnails/fen-summer.webp", "fen-winter": "media/map-thumbnails/fen-winter.webp", "fen": "media/map-thumbnails/fen.webp", "frost-autumn": "media/map-thumbnails/frost-autumn.webp", "frost-spring": "media/map-thumbnails/frost-spring.webp", "frost-summer": "media/map-thumbnails/frost-summer.webp", "frost-winter": "media/map-thumbnails/frost-winter.webp", "frost": "media/map-thumbnails/frost.webp", "yao-duel-spring": "media/map-thumbnails/yao-duel-spring.webp", "yao-duel-summer": "media/map-thumbnails/yao-duel-summer.webp", "yao-duel-winter": "media/map-thumbnails/yao-duel-winter.webp", "yao-duel": "media/map-thumbnails/yao-duel.webp"};
  const previewOf = key => thumbnails[`${key}-${season.value}`] || thumbnails[key];
  let wasPaused = false, switching = false, fold, drag;
  function showWeatherValue() {
    pixelDialogText(weatherValue, `${weather.value}%`);
    const amount = Number(weather.value) / 100;
    atlas.style.setProperty('--atlas-wind', amount * .42);
    atlas.style.setProperty('--atlas-speed', `${7 - amount * 5}s`);
  }
  function syncAtlas(animate) {
    const bio = MAPS.find(entry => entry.key === form.elements.biome.value);
    if (!bio) return;
    const selected = form.querySelector('.season-options input:checked');
    const ink = selected?.parentElement.style.getPropertyValue('--season') || '#cc9053';
    const src = previewOf(bio.key);
    if (src) image.src = src;
    else image.removeAttribute('src');
    atlas.style.setProperty('--atlas-ink', ink);
    options.style.setProperty('--atlas-option', ink);
    title.textContent = bio.name;
    seasonNote.textContent = selected?.nextElementSibling.textContent || '';
    objective.textContent = bio.objective ? `镇守：${bio.objective}` : '';
    fold?.cancel();
    if (animate && !reducedMotion.matches && sheet.animate) {
      fold = sheet.animate([
        { transform: 'rotateX(-72deg)' },
        { transform: 'rotateX(5deg)', offset: .76 },
        { transform: 'rotateX(0deg)' },
      ], { duration: 460, easing: 'cubic-bezier(.22,.74,.33,1)' });
    }
  }
  function resetTilt() {
    drag = undefined;
    view.removeAttribute('data-dragging');
    view.style.removeProperty('--atlas-x');
    view.style.removeProperty('--atlas-y');
  }
  view.addEventListener('pointerdown', e => {
    if (!e.isPrimary || e.button !== 0 || reducedMotion.matches) return;
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
    view.setPointerCapture(e.pointerId);
    view.setAttribute('data-dragging', '');
  });
  view.addEventListener('pointermove', e => {
    if (drag?.id !== e.pointerId) return;
    const angle = n => `${Math.max(-17, Math.min(17, n * .24))}deg`;
    view.style.setProperty('--atlas-x', angle(drag.y - e.clientY));
    view.style.setProperty('--atlas-y', angle(e.clientX - drag.x));
  });
  view.addEventListener('lostpointercapture', resetTilt);
  weather.addEventListener('input', showWeatherValue);
  options.addEventListener('change', () => syncAtlas(true));
  form.querySelector('.season-options').addEventListener('change', () => {
    for (const img of options.querySelectorAll('.map-preview')) img.src = previewOf(img.dataset.biome);
    syncAtlas(true);
  });

  function open() {
    if (dialog.open || switching) return;
    document.getElementById('map-warning').textContent = '确认后将结束本局，并在所选地图开始新局。';
    season.value = selectedSeason();
    weather.value = weatherAmount();
    showWeatherValue();
    options.replaceChildren(...MAPS.map(bio => {
      const label = document.createElement('label'), input = document.createElement('input');
      input.type = 'radio'; input.name = 'biome'; input.value = bio.key;
      input.checked = bio.key === G.B.bio.key;
      const caption = document.createElement('span');
      caption.className = 'map-caption';
      const name = document.createElement('span');
      const title = bio.key === 'bagong' ? bio.name : bio.chapter ? `${bio.name} · ${bio.chapter}` : bio.name;
      name.dataset.pixelLabel = '';
      name.textContent = title;
      caption.append(input, name);

      if (thumbnails[bio.key]) {
        const preview = document.createElement('img');
        preview.className = 'map-preview'; preview.alt = '';
        preview.width = 448; preview.height = 224;
        preview.dataset.biome = bio.key; preview.src = previewOf(bio.key);
        label.append(preview);
      }
      if (input.checked) {
        const current = document.createElement('span');
        current.className = 'map-current';
        caption.append(current);
        current.dataset.pixelLabel = '';
        current.textContent = '当前';
      }
      label.append(caption);
      return label;
    }));
    wasPaused = G.paused;
    G.paused = true;
    UI.closeMenu(); UI.dropTouches(); UI.keys.clear();
    dialog.showModal();
    resetTilt();
    syncAtlas(true);
    pixelDialogLabels(dialog);
    cancel.focus({ preventScroll: true });
    dialog.scrollTop = 0;
  }

  cancel.addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => { if (!switching) G.paused = wasPaused; });
  form.addEventListener('submit', e => {
    e.preventDefault();
    if (switching) return;
    const biome = new FormData(e.currentTarget).get('biome');
    if (!MAPS.some(b => b.key === biome)) return;
    const params = new URLSearchParams(location.hash.slice(1));
    for (const key of ['board', 'level', 'k', 'ff', 'phase', 'cam']) params.delete(key);
    params.set('biome', biome);
    params.set('season', selectedSeason(season.value));
    params.set('weather', weatherAmount(weather.value));
    switching = true;
    location.replace('#' + params);
    location.reload();
  });
  return { open, active: () => dialog.open };
})();

// Battle overlay, shared toolbar and layout bounds for world-anchored menus.
function createBattleHUD(U, { proj, colors: COLR, plate, text, tw, wrap, hudGold }, input, drawBuildMenu) {
  const { callWave, toggleCommand, togglePause, cycleSpeed, soundTap, openCamp } = input;
  function drawHeroFeedback() {
    if (G.phase !== 'play') return;
    const { s } = U;
    const c = U.ctx, placed = [], badgeHeight = (PX.LINE + 6) * s;
    const badge = (unit, height, label, color) => {
      const p = proj(unit.x, unit.y + height, unit.z);
      const w = tw(label) + 8 * s;
      const left = p.x - w / 2;
      if (left < 0 || left + w > R.dw || p.y > R.dh - 32 * s) return;
      let top = p.y;
      for (const other of placed) {
        if (left < other.right && left + w > other.left && top < other.bottom && top + badgeHeight > other.top) {
          top = other.bottom + 2 * s;
        }
      }
      if (top < R.hudTop + 4 * s || top > R.dh - 32 * s) return;
      placed.push({ left, right: left + w, top, bottom: top + badgeHeight });
      placed.sort((a, b) => a.top - b.top);
      plate(left, top, w, badgeHeight, { bd: color });
      text(label, p.x, top + 3 * s, color, { align: 'c' });
    };
    const { mark, units: { li, zhang } } = HERO;
    const target = mark?.monster;
    if (target && G.t < mark.end && target.vis && !target.dead && !target.dying && target.hp > 0) {
      badge(target, target.hitH * 2 + 1.45, '集火', '#ffcf74');
    }
    if (li?.active > 0 && !li.retreat) {
      let blocked = 0;
      for (const enemy of G.mons) {
        if (!enemy.heroBlock || enemy.dead || enemy.dying) continue;
        blocked++;
        const { x, y } = proj(enemy.x, enemy.y + enemy.hitH * 2 + .5, enemy.z);
        c.fillStyle = COLR.dark;
        c.fillRect(x - 4 * s, y - 3 * s, 8 * s, 5 * s);
        c.fillStyle = '#a4dbff';
        c.fillRect(x - 2 * s, y - 2 * s, 4 * s, 2 * s);
      }
      badge(li, 3.65, `拦截 ${blocked}/4`, '#a4dbff');
    }
    if (zhang?.active > 0 && !zhang.retreat) {
      badge(zhang.site, 1.35, '伏击减速', '#95efda');
    }
  }

  function draw() {
    const c = U.ctx, s = U.s, W = R.dw, H = R.dh, pad = 5 * s, LH = PX.LINE * s;
    const duel = G.B.duel;
    c.clearRect(0, 0, W, H); U.btns.length = 0;
    if (!duel) updateHeroPanel();
    const pix = Math.max(1, Math.round(R.dh / R.ih));
    const forecast = !duel && G.phase === 'play' && !G.spawning && !G.bossWave ? G.dualWave : null;
    if (!duel && G.phase === 'play' && !forecast) {
      const { x, y, z } = G.B.cave.label, p = proj(x, y, z), name = G.B.bio.enemyStart.name;
      const half = tw(name) / 2 + 4 * s;
      if (p.x >= half && p.x <= W - half && p.y > R.safe[1] + 28 * s && p.y < H - LH - 24 * s) {
        text(name, p.x, p.y, '#e6baa0', { align: 'c', outline: COLR.dark });
      }
    }
    if (!duel) for (const b of G.hbars) {
      const p = proj(b.x, b.y, b.z), w = (b.boss ? 34 : b.man ? 8 : 9) * pix, h = (b.boss ? 2 : 1) * pix, x = Math.round(p.x - w / 2), y = Math.round(p.y);
      if (x < -w || x > W || y < 0 || y > H) continue;
      c.globalAlpha = b.f >= .999 ? .4 : .95;
      BattleWidgets.meter(c, { x, y, width: w, height: h, border: pix, background: COLR.dark,
        color: b.man ? '#7fb6ea' : b.f > .5 ? '#d9a13c' : b.f > .25 ? '#e0762c' : '#e04a32',
        fill: Math.max(pix, Math.round(w * b.f)) });
      c.globalAlpha = 1;
      if (b.custom) {
        c.save();
        c.font = `600 ${7 * s}px CinderwatchSC, system-ui, sans-serif`;
        c.textAlign = 'center';
        c.lineWidth = 2 * s;
        c.strokeStyle = COLR.dark;
        c.fillStyle = COLR.tx;
        c.strokeText(b.name, p.x, y - 4 * pix);
        c.fillText(b.name, p.x, y - 4 * pix);
        c.restore();
      } else if (b.boss || b.hero) text(b.name, p.x, y - LH - 2 * pix, COLR.tx, { align: 'c', outline: COLR.dark });
    }
    const [iL, iT, iR, iB] = R.safe, Wr = W - iR, Hb = H - iB, tch = U.touch, mouse = U.inside && !tch && !U.panning;
    const over = (x, y, w, h) => mouse && U.mx >= x && U.mx <= x + w && U.my >= y && U.my <= y + h;
    const stats = [['flame', `${Math.ceil(G.lives)}/${G.maxLives}`, U.hurt > 0 ? COLR.red : COLR.tx], ['coin', '' + hudGold(), U.deny > 0 ? COLR.red : (U.goldBump > 0 ? '#ffe2a0' : COLR.tx)], ['skull', '' + G.slain, U.slainBump > .5 ? '#ffffff' : COLR.tx]];
    let wS = pad; for (const st of stats) wS += PX.iconSize(st[0])[0] * s + 2 * s + Math.max(tw(st[1]), tw('000')) + 6 * s; wS += pad - 6 * s;
    const hS = 10 * s + pad * 2 - 2 * s, x0 = 5 * s + iL, y0 = 5 * s + iT;
    plate(x0, y0, wS, hS, U.hurt > 0 ? { bd: COLR.red } : {});
    let x = x0 + pad; const goldPos = { x: 0, y: 0 };
    for (const st of stats) {
      const [iw, ih] = PX.iconSize(st[0]); const iy = y0 + Math.round((hS - ih * s) / 2);
      PX.icon(c, st[0], x, iy, s, st[0] === 'flame' ? .55 + .45 * (G.lives / G.maxLives) : 1); if (st[0] === 'coin') { goldPos.x = x + iw * s / 2; goldPos.y = iy + ih * s / 2; }
      x += iw * s + 2 * s; text(st[1], x, y0 + Math.round((hS - LH) / 2) + s, st[2]); x += Math.max(tw(st[1]), tw('000')) + 6 * s;
    }
    const g3 = 3 * s, dpr = R.dpr || 1;
    U.hud.length = 0; U.hudHot = false;
    if (duel) {
      R.hudTop = duel.syncUI({ left: x0, right: x0 + wS, top: y0, bottom: y0 + hS, gap: g3 });
    } else {
    const wn = waveLabel(forecast ? G.level * 5 + G.k + 1 : Math.max(1, waveNumber())), callable = G.phase === 'play' && !G.spawning && !G.bossWave && G.nextIn > .4;
    let sub, frac = -1;
    if (G.phase === 'play') { if (!G.spawning && !G.bossWave && G.nextIn > 0) { sub = callable && (tch || over(U.waveRect ? U.waveRect.x : -1, U.waveRect ? U.waveRect.y : -1, U.waveRect ? U.waveRect.w : 0, U.waveRect ? U.waveRect.h : 0)) ? '提前开波 +' + Math.round(G.nextIn * 3) : `${Math.ceil(G.nextIn)} 秒后开波`; frac = 1 - G.nextIn / (forecast ? DUAL_WAVE_WAIT : 6.5); } else { const n = G.mons.length + G.queue.length; sub = `敌军 ${n}`; } }
    else sub = G.phase === 'defeat' ? defeatLabel(G.B) : G.phase === 'clear' ? victoryLabel(G.B) : '战场重塑中';
    const bw = PX.iconSize('banner')[0] * s, wW = Math.max(bw + 3 * s + tw(wn), tw(sub), tw('0 秒后开波'), tw('提前开波 +00')) + pad * 2 + 4 * s, hW = LH * 2 + pad * 2 + s;
    const you = U.playerActive(), ct = you ? '玩家指挥' : '自动指挥', cs = you ? '交还指挥' : '点地基接管';
    const ic = you ? 'hand' : 'helm', icw = PX.iconSize(ic)[0] * s, cW = Math.max(icw + 3 * s + tw(ct), tw(cs)) + pad * 2 + 2 * s, xc = Wr - cW - 5 * s;
    const xw = Math.round(W / 2 - wW / 2);
    let yc = y0, yw = y0;
    if (xc < x0 + wS + g3) yc = y0 + hS + g3;
    if (xw < x0 + wS + g3 || (yc === y0 && xw + wW > xc - g3) || yc !== y0) yw = Math.max(y0 + hS, yc + (yc === y0 || xw + wW > xc - g3 ? hW : 0)) + g3;
    R.hudTop = Math.max(y0 + hS, yc + hW, yw + hW);
    const hotW = callable && over(xw, yw, wW, hW); U.waveRect = callable ? { id: 'wave', x: xw, y: yw, w: wW, h: hW, fn: callWave, hud: true } : null; if (callable) U.hud.push(U.waveRect); if (hotW) U.hudHot = true;
    plate(xw, yw, wW, hW, hotW ? { bd: COLR.bdHi, bg: COLR.bg2 } : callable && tch ? { bd: '#8a6a3a' } : {});
    const tx0 = Math.round(W / 2 - (bw + 3 * s + tw(wn)) / 2);
    PX.icon(c, 'banner', tx0, yw + pad - s, s); text(wn, tx0 + bw + 3 * s, yw + pad, COLR.amber);
    text(sub, W / 2, yw + pad + LH + s, callable && (tch || hotW) ? COLR.tx : COLR.dim, { align: 'c' });
    if (frac >= 0) { c.fillStyle = '#2a2620'; c.fillRect(xw + 3 * s, yw + hW - 3 * s, wW - 6 * s, s); c.fillStyle = COLR.amber; c.fillRect(xw + 3 * s, yw + hW - 3 * s, Math.round((wW - 6 * s) * sat(frac)), s); }
    const hotC = over(xc, yc, cW, hW); U.hud.push({ id: 'cmd', x: xc, y: yc, w: cW, h: hW, fn: toggleCommand, hud: true }); if (hotC) U.hudHot = true;
    plate(xc, yc, cW, hW, hotC ? { bd: COLR.bdHi, bg: COLR.bg2 } : you ? { bd: COLR.bdHi } : {});
    PX.icon(c, ic, xc + pad, yc + pad - s, s); text(ct, xc + pad + icw + 3 * s, yc + pad, you ? COLR.amber : COLR.tx); text(cs, xc + pad, yc + pad + LH + s, COLR.dim);
    if (forecast) {
      const scale = Math.max(1, Math.min(s, Math.floor((Wr - iL - pad * 4) / Math.max(...forecast.lines.map(line => tw(line) / s)))));
      const width = Math.max(...forecast.lines.map(line => tw(line) * scale / s)) + pad * 2;
      const height = PX.LINE * scale * 2 + pad * 2;
      const top = R.hudTop + 4 * s;
      plate(W / 2 - width / 2, top, width, height);
      forecast.lines.forEach((line, i) => {
        PX.text(c, line, W / 2, top + pad + i * PX.LINE * scale, scale, forecast.main === i ? COLR.amber : COLR.tx, { align: 'c' });
      });
      R.hudTop = top + height;
      const markers = [G.B.cave, G.B.reinforcement].map(({ label: { x, y, z } }, i) => {
        const point = proj(x, y, z);
        return { x: point.x, y: point.y, label: i === 0 ? '东线' : '西线', index: i };
      });
      const markerWidth = Math.max(...markers.map(m => tw(m.label))) + 2 * pad;
      const markerHeight = LH + 2 * pad;
      const [upper, lower] = markers.sort((a, b) => a.y - b.y);
      if (Math.abs(upper.x - lower.x) < markerWidth && lower.y - upper.y < markerHeight) {
        upper.y = lower.y - markerHeight - 2 * s;
      }
      for (const { x, y, label, index } of markers) {
        if (x < iL + markerWidth / 2 || x > Wr - markerWidth / 2 || y < R.hudTop + LH || y > Hb - 5 * LH) continue;
        plate(x - markerWidth / 2, y - pad, markerWidth, markerHeight);
        text(label, x, y, forecast.main === index ? COLR.amber : COLR.tx, { align: 'c' });
      }
    }
    drawHeroFeedback();
    }
    const hB = LH + pad * 2 - s, zb = tch ? Math.max(22 * s, Math.round(40 * dpr)) : hB;
    const yB = Hb - zb - 5 * s;
    const cornerStart = U.hud.length;
    let tipB = null;
    const sq = (id, x, w, fn, tip, icon, on, y = yB) => {
      const r = { id, x, y, w, h: zb, fn, hud: true }, hot = over(x, y, w, zb), down = U.press === id, dy = down ? s : 0; U.hud.push(r); if (hot) { U.hudHot = true; if (tip) tipB = { x: x + w / 2, y, tip }; }
      plate(x, y + dy, w, zb, hot || down ? { bd: COLR.bdHi, bg: COLR.bg2 } : on ? { bd: '#8a6a3a' } : {}); icon(x, y + dy, hot || down);
    };
    const glyph = (g, col) => (x, y) => { const k = Math.max(s, Math.floor(zb / 10)); PX.text(c, g, x + zb / 2, y + Math.round(zb / 2 - 3.5 * k), k, col, { align: 'c' }); };
    const label = (t, col) => (x, y) => { const k = Math.max(s, Math.floor(zb / 15)); PX.text(c, t, x + zb / 2, y + Math.round((zb - PX.LINE * k) / 2) + k, k, col, { align: 'c' }); };
    const bars = (x, y) => { const u = zb / 18; c.fillStyle = COLR.tx; if (G.paused) { for (let i = 0; i < 4; i++) c.fillRect(Math.round(x + (6.5 + i * 1.5) * u), Math.round(y + (5 + i) * u), Math.ceil(1.5 * u), Math.round((8 - 2 * i) * u)); } else { c.fillRect(Math.round(x + 6 * u), Math.round(y + 5 * u), Math.round(2.2 * u), Math.round(8 * u)); c.fillRect(Math.round(x + 9.8 * u), Math.round(y + 5 * u), Math.round(2.2 * u), Math.round(8 * u)); } };
    const play = G.phase === 'play' || G.phase === 'defeat', rightW = 2 * zb + g3;
    const homeLabel = '返回主页', homeW = Math.max(zb, tw(homeLabel) + 2 * pad);
    const mapLabel = '地图', mapW = Math.max(zb, tw(mapLabel) + 2 * pad), navW = mapW + g3 + homeW;
    let xl = 5 * s + iL;
    sq('pause', xl, zb, togglePause, G.paused ? '继续（P）' : '暂停（P）', bars, G.paused); xl += zb + g3;
    sq('speed', xl, zb, cycleSpeed, '倍速（Tab）', label(G.speed + 'x', G.speed > 1 ? COLR.amber : COLR.tx), G.speed > 1); xl += zb + g3;
    { const on = AU.ready && !AU.muted && (AU.musicVolume > 0 || AU.effectsVolume > 0), icn = on ? 'sound' : 'mute', k = Math.max(s, Math.floor(zb / 14)), [iw2, ih2] = PX.iconSize(icn), lbl = '声音设置', wl = iw2 * s + 3 * s + tw(lbl) + pad * 2;
      const wide = !AU.ready && xl + wl + navW + 3 * g3 + rightW + 5 * s + iR <= W;
      sq('sound', xl, wide ? wl : zb, soundTap, '声音设置', (x, y) => { if (wide) { PX.icon(c, icn, x + pad, y + Math.round((zb - ih2 * s) / 2), s, .85); text(lbl, x + pad + iw2 * s + 3 * s, y + Math.round((zb - LH) / 2) + s, COLR.tx); } else PX.icon(c, icn, x + Math.round((zb - iw2 * k) / 2), y + Math.round((zb - ih2 * k) / 2), k, AU.ready ? 1 : .8); }, !AU.ready);
      xl += (wide ? wl : zb) + g3; }
    let xr = Wr - 5 * s - zb; const cur = camZoomNow();
    sq('zin', xr, zb, () => camZoomBy(1.5), '放大（+）', glyph('+', cur < 2.99 ? COLR.tx : '#5a5448'), false); xr -= zb + g3;
    sq('zout', xr, zb, () => camZoomBy(1 / 1.5), '缩小（-）', glyph('-', cur > camZoomMin() + .01 ? COLR.tx : '#5a5448'), false);
    let yUp = yB - g3;
    let follow = null;
    if (CAM.man && play) {
      const lbl = '跟随战况', w = tw(lbl) + pad * 2, fits = xr - g3 - w >= xl, xf2 = fits ? xr - g3 - w : Wr - w - 5 * s, yf = fits ? yB + Math.round((zb - hB) / 2) : yB - g3 - hB, hotF = over(xf2, yf, w, hB);
      plate(xf2, yf, w, hB, hotF ? { bd: COLR.bdHi, bg: COLR.bg2 } : { bd: '#8a6a3a' }); text(lbl, xf2 + pad, yf + pad - s, COLR.tx);
      follow = { id: 'follow', x: xf2, y: yf, w, h: hB, fn: () => { camReset(); sfx('uiClick', CAM.x, CAM.z, .6); }, hud: true }; U.hud.push(follow); if (hotF) U.hudHot = true; if (!fits) yUp = Math.min(yUp, yf - g3);
    }
    const rightLimit = follow?.y === yB + Math.round((zb - hB) / 2) ? follow.x : xr;
    const navFits = xl + navW + g3 <= rightLimit;
    const navX = navFits ? xl : 5 * s + iL;
    let navY = navFits ? yB : yB - zb - g3;
    if (!navFits && follow && navX + navW + g3 > follow.x && navY + zb > follow.y) {
      navY = Math.min(navY, follow.y - zb - g3);
    }
    const navLabel = (label, w, color) => (x, y) => text(label, x + w / 2, y + Math.round((zb - LH) / 2) + s, color, { align: 'c' });
    sq('map', navX, mapW, MAP_PICKER.open, null, navLabel(mapLabel, mapW, COLR.amber), false, navY);
    sq('home', navX + mapW + g3, homeW, () => {
      if (window.parent !== window && new URLSearchParams(location.search).get('harbor') === 'game') {
        window.parent.postMessage({type:'harbor:battle-home'}, '*');
      } else {
        window.location.assign('../index.html');
      }
    }, null, navLabel(homeLabel, homeW, COLR.tx), false, navY);
    if (!navFits) yUp = Math.min(yUp, navY - g3);
    const cornersInUse = U.hud.slice(cornerStart).sort((a, b) => b.y - a.y);
    const previousLift = (U.heroDockLift || 0) * dpr;
    const dockElements = duel ? [duel.orders] : [];
    const dockBoxes = dockElements.map(el => {
      const box = el.getBoundingClientRect();
      return { left: box.left * dpr, right: box.right * dpr,
        top: box.top * dpr + previousLift, bottom: box.bottom * dpr + previousLift };
    });
    // Keep the buttons anchored, and only raise the center dock when their rows intersect.
    let lift = 0;
    for (const control of cornersInUse) {
      for (const box of dockBoxes) {
        if (box.left < control.x + control.w + g3 && box.right > control.x - g3 &&
            box.top - lift < control.y + control.h + g3) {
          lift = Math.max(lift, Math.ceil(box.bottom - control.y + g3));
        }
      }
    }
    const liftCss = lift / dpr;
    if (duel && liftCss !== (U.heroDockLift || 0)) duel.orders.style.setProperty('--duel-lift', `${liftCss}px`);
    U.heroDockLift = liftCss;
    const dockTop = Math.min(Hb, ...dockBoxes.map(box => box.top - lift));
    let bottom = Math.min(dockTop, yUp + g3);
    if (duel) drawDuelHUD(c, R.hudTop, bottom);
    yUp = Math.min(yUp, dockTop - g3);
    if (tipB && !tch) {
      const w = tw(tipB.tip) + pad * 2;
      const x = clamp(Math.round(tipB.x - w / 2), 4 * s + iL, Wr - w - 4 * s);
      let y = tipB.y - g3 - hB;
      for (const box of dockBoxes) {
        if (x < box.right + g3 && x + w > box.left - g3) y = Math.min(y, box.top - lift - g3 - hB);
      }
      plate(x, y, w, hB, { bd: COLR.bdHi });
      text(tipB.tip, x + pad, y + pad - s, COLR.tx);
      yUp = Math.min(yUp, y - g3);
    }
    const boxW = Wr - iL - 10 * s;
    if (G.paused) { const k = s + 1, t1 = '已暂停', w = PX.measure(t1) * k + pad * 4, h = PX.LINE * k + pad * 2; plate(Math.round(W / 2 - w / 2), yUp - h, w, h, { bd: COLR.bdHi }); PX.text(c, t1, W / 2, yUp - h + pad, k, COLR.amber, { align: 'c' }); yUp -= h + g3; if (duel) bottom = Math.min(bottom, yUp); }
    if (!duel && U.tip && !U.menu) {
      const d = monsterVisualCopy(U.tip.type), boss = (SONG_MON[U.tip.type] || MON[U.tip.type])?.boss, a = sat(Math.min(U.tip.t * 4, (5.2 - U.tip.t) * 2)), head = (boss ? '首领：' : '新敌人：') + d.name, lines = wrap(d.tip, Math.min(boxW - pad * 2, 46 * 6 * s));
      let w = tw(head); for (const l of lines) w = Math.max(w, tw(l)); w += pad * 2; const h = LH * (lines.length + 1) + pad * 2 - s, x = Math.round((iL + Wr - w) / 2), y = yUp - h;
      c.globalAlpha = a; plate(x, y, w, h, { bd: boss ? COLR.ember : '#8a6a3a' }); text(head, x + w / 2, y + pad - s, COLR.amber, { align: 'c' }); lines.forEach((l, k) => text(l, x + w / 2, y + pad - s + (k + 1) * LH, COLR.tx, { align: 'c' })); c.globalAlpha = 1; yUp = y - g3;
    } else if (!duel) {
      const first = U.titleT < 16, a = tch ? sat(Math.min(U.titleT - 7.2, first ? 1 : 3 - U.moved, U.manual && !first ? 0 : 1, 62 - U.titleT)) : sat(Math.min(U.titleT - 7.2, 3 - Math.min(U.moved, U.idle > 20 ? U.moved : 0) + (U.titleT < 18 ? 8 : 0)));
      if (a > .02 && !U.menu && !G.paused) {
        const parts = tch ? ['点地基建塔', '拖动移动视角', '双指或双击缩放'] : ['点地基建塔', '按 1-4 选塔', '空格提前开波', '滚轮缩放，拖动移动视角'];
        let lines = [parts.join(' · ')]; if (tw(lines[0]) + pad * 2 > boxW) { lines = parts.length > 3 ? [parts.slice(0, 2).join(' · '), parts.slice(2).join(' · ')] : parts; if (lines.some(l => tw(l) + pad * 2 > boxW)) lines = parts; }
        let w = 0; for (const l of lines) w = Math.max(w, tw(l)); w += pad * 2; const h = LH * lines.length + pad * 2 - s, hx = Math.round((iL + Wr - w) / 2), hy = yUp - h;
        if (w <= boxW) { c.globalAlpha = a; plate(hx, hy, w, h); lines.forEach((l, k) => text(l, hx + w / 2, hy + pad - s + k * LH, COLR.dim, { align: 'c' })); c.globalAlpha = 1; }
      }
    }
    for (let i = U.coins.length - 1; i >= 0; i--) {
      const q = U.coins[i]; q.t += R.frameDt; const u = sat(q.t / q.T), e = u * u * (3 - 2 * u), a = 1 - e;
      const px = a * a * q.sx + 2 * a * e * q.cx + e * e * goldPos.x, py = a * a * q.sy + 2 * a * e * q.cy + e * e * goldPos.y;
      PX.icon(c, 'coin', Math.round(px - 4 * s * .75), Math.round(py - 4 * s * .75), Math.max(2, s - 1), 1);
      if (u >= 1) { U.goldShown = Math.min(G.gold, U.goldShown + q.value); U.goldBump = 1; sfx('coin', CAM.x, CAM.z, .35, rnd()); U.coins.splice(i, 1); }
    }
    if (U.msg) {
      const m = U.msg; m.t += R.frameDt; const a = sat(Math.min(m.t * 3, (m.dur - m.t) * 2));
      if (m.t >= m.dur) U.msg = null; else if (!U.menu) { let sc = s + (m.big ? 2 : 1); while (sc > 2 && PX.measure(m.text) * sc + pad * 4 > Wr - iL - 6 * s) sc--; const w = PX.measure(m.text) * sc + pad * 4, h = PX.LINE * sc + pad * 2; c.globalAlpha = a; const yb = Math.max(Math.round(H * .2), R.hudTop + 4 * s); plate(Math.round(W / 2 - w / 2), yb, w, h, { bd: m.big ? COLR.ember : COLR.bdHi }); PX.text(c, m.text, W / 2, yb + pad, sc, m.big ? '#ffd9a8' : COLR.tx, { align: 'c' }); c.globalAlpha = 1; }
    }
    if (G.phase === 'play' && !U.menu) for (const site of G.B.campSites) {
      const camp = site.camp, d = camp && CAMP[camp.kind];
      if (camp?.state === 'build') continue;
      const label = d?.name || '营地';
      const icon = d?.icon || 'banner', iw = PX.iconSize(icon)[0] * s;
      const p = proj(site.x, site.y + (!camp ? .75 : camp.kind === 'barracks' ? 3 : 2.4), site.z);
      const w = iw + tw(label) + 11 * s, h = LH + 6 * s, x = Math.round(p.x - w / 2), y = Math.round(p.y - h);
      if (x < iL || x + w > Wr || y < R.hudTop + 3 * s || y + h > bottom - 3 * s) continue;
      const id = `camp-site-${site.slot}`, hot = over(x, y, w, h), ready = canCampSortie(site);
      U.hud.push({ id, x, y, w, h, fn: () => openCamp(site), hud: true });
      if (hot) U.hudHot = true;
      plate(x, y, w, h, { bd: hot ? COLR.bdHi : ready ? COLR.ok : '#8a6a3a' });
      PX.icon(c, icon, x + 4 * s, y + 3 * s, s);
      text(label, x + iw + 7 * s, y + 3 * s, ready ? COLR.ok : COLR.amber);
    }
    const railBottom = Math.min(bottom, ...cornersInUse.filter(b => b.x + b.w > Wr - heroDock.offsetWidth * dpr - 12 * dpr).map(b => b.y));
    heroDock.style.setProperty('--hero-rail-top', `${Math.ceil((R.hudTop + g3) / dpr)}px`);
    heroDock.style.setProperty('--hero-rail-bottom', `${Math.ceil((H - railBottom + g3) / dpr)}px`);
    const actionRail = duel ? duel.heroActions : heroPanel;
    const rail = actionRail.hidden ? null : heroDock.getBoundingClientRect();
    let railBlocked = false;
    const avoidRail = (x, y, w, h) => {
      if (!rail || y >= rail.bottom * dpr || y + h <= rail.top * dpr || x + w <= rail.left * dpr - g3) return x;
      const left = Math.floor(rail.left * dpr - g3 - w);
      if (left >= iL + 4 * s) return left;
      railBlocked = true;
      return x;
    };
    drawBuildMenu({ iL, Wr, top: R.hudTop, bottom, dpr, tch, boxW, avoidRail });
    heroDock.style.visibility = railBlocked ? 'hidden' : '';
    if (U.armed && mouse && G.phase === 'play') { const l = towerVisualCopy(U.armed).name + '：点击地基建造', w = tw(l) + pad * 2; const xx = clamp(U.mx + 10 * s, 2 * s, W - w - 2 * s), yy = clamp(U.my + 10 * s, 2 * s, H - LH - pad * 2); plate(xx, yy, w, LH + pad * 2 - s, { bd: COLR.bdHi }); text(l, xx + pad, yy + pad - s, COLR.tx); }
    if (!duel && U.titleT < 7 && !U.menu) {
      const a = sat(Math.min((U.titleT - .4) * 1.5, (6.6 - U.titleT) * 1.2));
      if (a > 0) {
        const t1 = document.title, maxW = boxW - pad * 4;
        const sc = Math.max(1, Math.min(s * 2, Math.floor(maxW / PX.measure(t1))));
        const subtitle = G.B.bio.chapter || (G.B.bio.standard ? '大道所在，官家所在' : ''), full = subtitle ? G.B.bio.name + ' · ' + subtitle : G.B.bio.name;
        const t2 = tw(full) > maxW ? [G.B.bio.name, ...wrap(subtitle, maxW)] : [full];
        if (G.best > 5) t2.push(...wrap('最佳纪录：' + waveLabel(G.best), maxW));
        let w = PX.measure(t1) * sc; for (const l of t2) w = Math.max(w, tw(l)); w += pad * 4; const h = PX.LINE * sc + LH * t2.length + pad * 2 + 2 * s, yy = yUp - h - 4 * s;
        c.globalAlpha = a; plate(Math.round(W / 2 - w / 2), yy, w, h); PX.text(c, t1, W / 2, yy + pad, sc, '#ffd9a8', { align: 'c' }); t2.forEach((l, k) => text(l, W / 2, yy + pad + PX.LINE * sc + s + k * LH, k === 0 && t2.length > 1 ? COLR.tx : COLR.dim, { align: 'c' })); c.globalAlpha = 1;
      }
    }
    if (HASH.fps) { text(R.fpsText || '', 6 * s + iL, Hb - 30 * s, COLR.ok, { outline: COLR.dark }); }
  }
  return draw;
}

// Browser controls, hit testing and gameplay commands shared by the HUD and menus.
function createBattleInput(U, proj) {
  const _o = new THREE.Vector3(), _d = new THREE.Vector3();
  const audioDialog = document.getElementById('audio-settings');
  const audioMute = document.getElementById('audio-mute');
  const audioChannels = ['music', 'effects'].map(channel => ({
    channel,
    slider: document.getElementById(`${channel}-volume`),
    output: document.getElementById(`${channel}-value`),
    storageKey: `cinderwatch.${channel}Volume`,
  }));

  function syncAudioMute() {
    audioMute.setAttribute('aria-pressed', String(AU.muted));
    pixelDialogText(audioMute, AU.muted ? '取消静音' : '全部静音');
  }

  function initAudioSettings() {
    for (const { channel, slider, output, storageKey } of audioChannels) {
      try {
        const saved = localStorage.getItem(storageKey);
        if (saved !== null && Number.isFinite(Number(saved))) AU.setVolume(channel, Number(saved));
      } catch (e) {}
      slider.value = String(Math.round(AU[`${channel}Volume`] * 100));
      pixelDialogText(output, `${slider.value}%`);
      slider.addEventListener('input', () => {
        const value = slider.valueAsNumber / 100;
        AU.setVolume(channel, value);
        pixelDialogText(output, `${slider.value}%`);
        try { localStorage.setItem(storageKey, String(value)); } catch (e) {}
      });
    }
    audioMute.addEventListener('click', () => setMute(!AU.muted));
    audioDialog.addEventListener('click', event => {
      if (event.target !== audioDialog) return;
      const box = audioDialog.getBoundingClientRect();
      if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) audioDialog.close();
    });
  }

  function init() {
    U.touch = !!(window.matchMedia && matchMedia('(pointer: coarse)').matches);
    const D = () => R.dpr || 1, pos = e => [e.clientX * D(), e.clientY * D()];
    window.addEventListener('pointerdown', e => {
      if (dialogOpen() || isBattleAction(e.target)) return;
      const [x, y] = pos(e); U.touch = e.pointerType !== 'mouse'; U.mx = x; U.my = y; U.inside = true; U.gp.active = false; U.moved = 0;
      U.ptrs.set(e.pointerId, { x, y, x0: x, y0: y });
      audioGesture();
      CAM.za = null;
      if (U.ptrs.size === 1) { const b = btnAt(x, y); U.gest = { mode: 'tap', hud: !!b || hudAt(x, y), btn: b }; U.press = b ? b.id : null; }
      else if (U.ptrs.size === 2) { const [a, b] = [...U.ptrs.values()]; U.gest = { mode: 'pinch', d: Math.hypot(a.x - b.x, a.y - b.y) || 1, cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2 }; U.press = null; }
      e.preventDefault();
    }, { passive: false });
    window.addEventListener('pointermove', e => {
      const [x, y] = pos(e), p = U.ptrs.get(e.pointerId);
      if (e.pointerType === 'mouse' || p) { U.mx = x; U.my = y; U.inside = true; U.moved = 0; U.gp.active = false; }
      if (!p) return;
      const g = U.gest;
      if (g && g.mode === 'pinch' && U.ptrs.size >= 2) {
        p.x = x; p.y = y; const [a, b] = [...U.ptrs.values()], d = Math.hypot(a.x - b.x, a.y - b.y) || 1, cx = (a.x + b.x) / 2, cy = (a.y + b.y) / 2;
        camPan(cx - g.cx, cy - g.cy); camZoomAt(d / g.d, cx, cy); g.d = d; g.cx = cx; g.cy = cy; return;
      }
      if (g && g.mode === 'tap' && !g.hud && Math.hypot(x - p.x0, y - p.y0) > (U.touch ? 10 : 6) * D()) { g.mode = 'pan'; U.press = null; }
      if (g && g.mode === 'pan') camPan(x - p.x, y - p.y);
      p.x = x; p.y = y;
    });
    const up = e => {
      const p = U.ptrs.get(e.pointerId); if (!p) return; U.ptrs.delete(e.pointerId); audioGesture(); U.keepAwake();
      const g = U.gest;
      if (U.ptrs.size === 0) { if (g && g.mode === 'tap' && e.type === 'pointerup') onTap(p.x, p.y, g.btn); U.gest = null; U.press = null; if (U.touch) U.inside = false; }
      else if (g && g.mode === 'pinch') U.gest = { mode: 'pan' };
    };
    window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
    window.addEventListener('pointerleave', () => { if (!U.ptrs.size) U.inside = false; });
    document.addEventListener('mouseleave', () => { if (!U.ptrs.size) U.inside = false; });
    window.addEventListener('wheel', e => { if (dialogOpen() || isBattleAction(e.target)) return; const [x, y] = pos(e), d = e.deltaMode === 1 ? e.deltaY * 33 : e.deltaY; camZoomTo(camZoomNow() * Math.exp(-clamp(d, -160, 160) * (e.ctrlKey ? .012 : .0024)), x, y, 16); e.preventDefault(); }, { passive: false });
    const stop = e => { if (!dialogOpen() && !isBattleAction(e.target) && e.cancelable) e.preventDefault(); };
    for (const ev of ['touchmove', 'touchcancel', 'dblclick', 'gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(ev, stop, { passive: false });
    document.addEventListener('touchstart', e => {
      stop(e); const n = e.touches.length;
      if (n < U.ptrs.size) { const keys = [...U.ptrs.keys()]; for (let i = 0; i < keys.length - n; i++) U.ptrs.delete(keys[i]); if (U.ptrs.size <= 1) { const p = [...U.ptrs.values()][0]; U.gest = p ? { mode: 'tap', hud: !!btnAt(p.x, p.y) || hudAt(p.x, p.y) } : null; } }
    }, { passive: false });
    document.addEventListener('touchend', e => { audioGesture(); stop(e); if (!e.touches.length && U.ptrs.size) setTimeout(() => { if (U.ptrs.size) U.dropTouches(); }, 80); }, { passive: false });
    if (window.visualViewport) for (const ev of ['resize', 'scroll']) window.visualViewport.addEventListener(ev, fixPageZoom);
    try { if (localStorage.getItem('cinderwatch.muted') === '1') AU.muted = true; G.best = +localStorage.getItem('cinderwatch.best') || 0; } catch (e) {}
    initAudioSettings();
    window.addEventListener('keyup', e => { U.keys.delete(e.code); });
    window.addEventListener('blur', () => U.keys.clear());
    window.addEventListener('contextmenu', e => e.preventDefault());
    window.addEventListener('keydown', e => {
      if (dialogOpen()) return;
      if (PAN[e.code] && !e.ctrlKey && !e.metaKey && !e.altKey) { U.keys.add(e.code); e.preventDefault(); }
      if (e.repeat) return; audioGesture(); U.keepAwake(); U.touch = false;
      const k = e.key;
      if (isBattleAction(e.target) && (k === ' ' || k === 'Enter' || k === 'Tab')) return;
      if (e.code === 'KeyL' && !e.ctrlKey && !e.metaKey && !e.altKey) { MAP_PICKER.open(); e.preventDefault(); return; }
      if (G.B?.bio.duel) {
        if (k === 'Escape') U.closeMenu();
        else if ((k === '1' || k === '2') && U.menu && !U.menu.pad.building) doBuild(U.menu.pad, Object.keys(DUEL_BUILDINGS)[+k - 1]);
        else if (k.toLowerCase() === 'p') togglePause();
        else if (k === 'Tab' && !e.target.closest?.('#duel-ui')) { cycleSpeed(); e.preventDefault(); }
        else if (k.toLowerCase() === 'm') setMute(!AU.muted);
        else if (k === '0' || k.toLowerCase() === 'f') camReset();
        else if (k === '+' || k === '=') camZoomBy(1.4);
        else if (k === '-' || k === '_') camZoomBy(1 / 1.4);
        return;
      }
      if (heroKeys[k] && HERO.recruited.has(heroKeys[k])) { useHero(heroKeys[k]); e.preventDefault(); }
      else if (!e.ctrlKey && !e.metaKey && !e.altKey && Object.hasOwn(heroPostKeys, k.toLowerCase())) {
        selectHero(heroPostKeys[k.toLowerCase()]); e.preventDefault();
      }
      else if (k >= '1' && k <= '4') { pickKind(TOWER_KINDS[+k - 1]); e.preventDefault(); }
      else if (k === ' ' || k === 'Enter') { callWave(); e.preventDefault(); }
      else if (k === 'Escape') { clearHeroSelection(); U.closeMenu(); }
      else if (k === 'u' || k === 'U') { if (U.menu?.headquarters) doHeadquartersUpgrade(); else { const t = (U.menu && U.menu.tower) || (U.hover && U.hover.tower); if (t) { touchInput(); doUpgrade(t); } } }
      else if (k === 'x' || k === 'X' || k === 'Delete' || k === 'Backspace') { const t = U.menu && U.menu.tower; if (t) { touchInput(); if (U.menu.sellArm) doSell(t); else { U.menu.sellArm = true; sfx('uiHover', t.x, t.z, .8); } } }
      else if (k === 'p' || k === 'P') { togglePause(); }
      else if (k === 'Tab') { cycleSpeed(); e.preventDefault(); }
      else if (k === '0') { camReset(); }
      else if (k === 'm' || k === 'M') { setMute(!AU.muted); }
      else if (k === '+' || k === '=') { camZoomBy(1.4); }
      else if (k === '-' || k === '_') { camZoomBy(1 / 1.4); }
      else if (k === 'c' || k === 'C') { toggleCommand(); }
      else if (k === 'f' || k === 'F' || k === 'Home') { camReset(); }
    });
  }
  const PAN = { ArrowLeft: [1, 0], ArrowRight: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1], KeyA: [1, 0], KeyD: [-1, 0], KeyW: [0, 1], KeyS: [0, -1] };
  function togglePause() { G.paused = !G.paused; sfx('uiClick', CAM.x, CAM.z, .6); }
  function cycleSpeed() { G.speed = G.speed % 3 + 1; if (G.paused) G.paused = false; sfx('uiClick', CAM.x, CAM.z, .6); }
  function soundTap() {
    audioGesture();
    syncAudioMute();
    if (!audioDialog.open) audioDialog.showModal();
    pixelDialogLabels(audioDialog);
  }
  U.keepAwake = () => { try { if (navigator.wakeLock && !document.hidden && (!U.wake || U.wake.released)) navigator.wakeLock.request('screen').then(w => { U.wake = w; }, () => {}); } catch (e) {} };
  U.dropTouches = () => { U.ptrs.clear(); U.gest = null; U.press = null; if (U.touch) U.inside = false; };
  function fixPageZoom() {
    const vv = window.visualViewport, m = document.getElementById('vp'); if (!vv || !m || Math.abs(vv.scale - 1) < .02) { U.vvN = 0; return; }
    const now = performance.now(); if (now - U.vvT < 250 || U.vvN > 12) return; U.vvT = now; U.vvN++;
    const c = 'width=device-width,initial-scale=1,minimum-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover';
    m.setAttribute('content', c + ',shrink-to-fit=no'); setTimeout(() => { m.setAttribute('content', c); try { window.scrollTo(0, 0); } catch (e) {} resizeRenderer(); }, 40);
  }
  function setMute(b) { AU.setMuted(b); syncAudioMute(); try { localStorage.setItem('cinderwatch.muted', b ? '1' : '0'); } catch (e) {} }
  function fullscreenOK() { const d = document; return !!(d.fullscreenEnabled || d.webkitFullscreenEnabled) && !(window.navigator.standalone); }
  function isFull() { const d = document; return !!(d.fullscreenElement || d.webkitFullscreenElement); }
  function toggleFull() {
    const d = document, el = d.documentElement;
    try { if (isFull()) (d.exitFullscreen || d.webkitExitFullscreen).call(d); else { const r = (el.requestFullscreen || el.webkitRequestFullscreen).call(el, { navigationUI: 'hide' }); if (r && r.catch) r.catch(() => {}); } } catch (e) {}
  }
  function buzz(p) { if (U.touch && navigator.vibrate) { try { navigator.vibrate(p); } catch (e) {} } }
  const isBattleAction = target => target instanceof Element && !!target.closest('#hero-dock, #duel-ui');

  function inRect(r, x, y, min = 0) {
    if (!r) return false; const m = min * (R.dpr || 1), mw = Math.max(0, m - r.w) / 2, mh = Math.max(0, m - r.h) / 2;
    return x >= r.x - mw && x <= r.x + r.w + mw && y >= r.y - mh && y <= r.y + r.h + mh;
  }
  function btnAt(x, y) {
    for (const b of U.btns) if (inRect(b, x, y, 0)) return b;
    for (const b of U.hud) if (inRect(b, x, y, 0)) return b;
    if (U.touch) {
      for (const b of U.btns) if (inRect(b, x, y, 44)) return b;
      for (const b of U.hud) if (inRect(b, x, y, 44)) return b;
    }
    return null;
  }
  function hudAt(x, y) { return inRect(U.menuRect, x, y, 0); }
  function callWave() { touchInput(); if (callWaveEarly()) { sfx('uiClick', CAM.x, CAM.z, .8); buzz(10); } else sfx('uiDeny', CAM.x, CAM.z, .5); }
  function audioGesture() { if (!AU.ready) AU.unlock(); }
  function touchInput() { U.idle = 0; U.manual = true; }
  function toggleCommand() { U.setManual(!U.manual); U.idle = 0; sfx('uiClick', CAM.x, CAM.z, .8); }
  function deny() { U.deny = 1; sfx('uiDeny', CAM.x, CAM.z, .6); buzz([18, 40, 18]); }
  function doBuild(pad, kind) { touchInput(); if (G.B.bio.duel ? duelBuild(G.B, pad, kind) : buildTower(pad, kind, true)) { sfx('uiClick', pad.x, pad.z, .8); buzz(12); U.menu = null; U.armed = null; return true; } deny(); return false; }
  function openCamp(site) {
    if (site.camp?.state === 'build') return;
    touchInput(); U.armed = null; U.lastTap.t = -9;
    U.menu = U.menu?.pad === site ? null : { pad: site, t: 0, focus: 0, sel: null };
    sfx('uiHover', site.x, site.z, .9); buzz(6);
  }
  function doCampBuild(site, kind) {
    if (!buildCamp(site, kind)) { deny(); return; }
    U.closeMenu(); buzz(12);
  }
  function doCampSortie(site) {
    if (!orderCampSortie(site)) return;
    U.closeMenu(); buzz(12);
  }
  function doUpgrade(t) { if (upgradeTower(t, true)) { sfx('uiClick', t.x, t.z, .8); buzz(12); U.menu = null; return true; } deny(); return false; }
  function doHeadquartersUpgrade() {
    if (HERO.level >= 3 || G.paused || G.B.hqBuild) return;
    touchInput();
    if (!upgradeHeadquarters()) { deny(); return; }
    buzz(12);
    U.menu = null;
    heroNote(`${objectiveName(G.B)}已升级 · 可招募一名武将`);
  }
  function doSell(t) { if (sellTower(t)) { U.menu = null; return true; } return false; }
  function pickKind(kind) {
    touchInput();
    if (U.menu?.pad.campSite) return;
    if (U.menu && U.menu.pad && !U.menu.headquarters && !U.menu.pad.tower) { doBuild(U.menu.pad, kind); return; }
    if (U.hover && !U.hover.tower && !U.hover.pad.campSite) { doBuild(U.hover.pad, kind); return; }
    const selected = U.gp.active && G.B.buildSites[U.gp.sel];
    if (selected && !selected.tower && !selected.campSite) { doBuild(selected, kind); return; }
    U.armed = U.armed === kind ? null : kind; U.menu = null; sfx('uiHover', CAM.x, CAM.z, .7);
  }
  function pickPad(mx, my) {
    if (!G.B || G.phase !== 'play') return null;
    const cam = R.cam; _o.set(mx / R.dw * 2 - 1, 1 - my / R.dh * 2, -1).unproject(cam); cam.getWorldDirection(_d);
    let best = null, bd = 1e9; const slop = U.touch ? clamp(24 * (R.viewW || 40) / (R.cssW || 800), 1.55, 2.3) : 1.55;
    for (const pad of G.B.buildSites) {
      const top = pad.building ? 2.4 : pad.campSite ? (pad.camp ? 2.7 : .65) : pad.tower ? Math.min(3.4, pad.tower.mounts ? pad.tower.mounts.top : 2) : .1;
      for (let h = 0; h <= top; h += .6) {
        const t = (pad.y + h - _o.y) / _d.y, x = _o.x + _d.x * t, z = _o.z + _d.z * t, d = Math.hypot(x - pad.x, z - pad.z), r = h === 0 ? slop : slop - .55;
        if (d < r && d + h * .01 < bd) { bd = d; best = pad; }
      }
    }
    return best ? { pad: best, tower: best.tower } : null;
  }
  function pickGround(x, y) {
    const { cam, dw, dh } = R, B = G.B;
    _o.set(x / dw * 2 - 1, 1 - y / dh * 2, -1).unproject(cam);
    cam.getWorldDirection(_d);
    // Clip the view ray to the battlefield before looking for the first terrain crossing.
    let lo = 0, end = cam.far - cam.near;
    for (const axis of ['x', 'z']) {
      const o = _o[axis], d = _d[axis], BH = axis === 'x' ? B.half : B.halfZ;
      if (Math.abs(d) < 1e-8) {
        if (Math.abs(o) > BH) return null;
        continue;
      }
      const a = (-BH - o) / d, b = (BH - o) / d;
      lo = Math.max(lo, Math.min(a, b));
      end = Math.min(end, Math.max(a, b));
    }
    if (lo >= end) return null;
    const above = t => _o.y + _d.y * t - B.heightAt(_o.x + _d.x * t, _o.z + _d.z * t);
    if (above(lo) < 0) return null;
    while (lo < end) {
      let hi = Math.min(lo + CELL * .5, end);
      if (above(hi) > 0) { lo = hi; continue; }
      for (let i = 0; i < 10; i++) {
        const mid = (lo + hi) * .5;
        if (above(mid) > 0) lo = mid; else hi = mid;
      }
      const wx = clamp(_o.x + _d.x * hi, -B.half, B.half), wz = clamp(_o.z + _d.z * hi, -B.halfZ, B.halfZ);
      return { x: wx, y: B.heightAt(wx, wz), z: wz };
    }
    return null;
  }
  function onTap(x, y, held) {
    const now = performance.now();
    const b = held && inRect(held, x, y, U.touch ? 44 : 8) ? held : btnAt(x, y); if (b) { if (!b.hud) touchInput(); b.fn(); return; }
    if (inRect(U.menuRect, x, y, 0)) return;
    if (G.B.bio.duel) {
      const camp = G.B.duel.sides[0], base = proj(camp.x, camp.y, camp.z), roof = proj(camp.x, camp.y + 4.5, camp.z);
      const margin = (U.touch ? 12 : 6) * R.dpr, halfW = 3.5 * R.dh / (R.cam.top - R.cam.bottom);
      const hitCamp = camp.hp > 0 && Math.abs(x - base.x) <= halfW + margin && y >= roof.y - margin && y <= base.y + margin;
      const pad = hitCamp ? camp : pickPad(x, y)?.pad;
      if (pad && pad !== U.menu?.pad) {
        U.menu = { pad, duelCamp: hitCamp, t: 0, focus: 0, sel: null };
        sfx('uiHover', pad.x, pad.z, .9); buzz(6);
      } else U.closeMenu();
      return;
    }
    if (heroTap(x, y, U.touch)) return;
    const hero = pickHero(x, y, U.touch);
    if (hero && selectHero(hero.id)) { U.lastTap.t = -9; return; }
    const base = pickHeadquarters(x, y, U.touch);
    if (base) {
      touchInput(); U.armed = null; U.lastTap.t = -9;
      U.menu = U.menu?.headquarters ? null : { pad: base, headquarters: true, t: 0, focus: 0 };
      sfx('uiHover', base.x, base.z, .9); buzz(6);
      return;
    }
    const h = pickPad(x, y);
    if (h?.pad.campSite) { openCamp(h.pad); return; }
    if (h) {
      touchInput(); U.lastTap.t = -9;
      if (!h.tower && U.armed) { doBuild(h.pad, U.armed); return; }
      if (U.menu && U.menu.pad === h.pad) { U.menu = null; return; }
      U.menu = { pad: h.pad, tower: h.tower, t: 0, focus: 0, sel: null, sellArm: false }; U.armed = null; sfx('uiHover', h.pad.x, h.pad.z, .9); buzz(6); return;
    }
    if (U.menu || U.armed) { U.menu = null; U.armed = null; U.lastTap.t = -9; return; }
    const selected = selectedHero();
    if (selected) {
      U.lastTap.t = -9;
      if (!G.paused) {
        const point = pickGround(x, y);
        if (point) { orderHeroMove(selected, point); buzz(6); }
      }
      return;
    }
    if (now - U.lastTap.t < 330 && Math.hypot(x - U.lastTap.x, y - U.lastTap.y) < 40 * (R.dpr || 1)) { U.lastTap.t = -9; if (CAM.man && CAM.mzoom > 1.3) camReset(); else camZoomTo(Math.max(1.9, (CAM.man ? CAM.mzoom : CAM.zoom) * 1.6), x, y); }
    else { U.lastTap.t = now; U.lastTap.x = x; U.lastTap.y = y; }
  }
  function pollGamepad(dt) {
    const pads = navigator.getGamepads ? navigator.getGamepads() : []; let gp = null; for (const p of pads) if (p && p.connected) { gp = p; break; }
    if (!gp || !G.B || G.phase !== 'play') return;
    const st = U.gp, sites = G.B.buildSites;
    if (st.sel >= sites.length) st.sel = 0;
    const b = i => !!(gp.buttons[i] && gp.buttons[i].pressed), was = i => !!st.prev[i], hit = i => b(i) && !was(i);
    let ax = (Math.abs(gp.axes[0]) > .5 ? Math.sign(gp.axes[0]) : 0) + (b(15) ? 1 : 0) - (b(14) ? 1 : 0), ay = (Math.abs(gp.axes[1]) > .5 ? Math.sign(gp.axes[1]) : 0) + (b(13) ? 1 : 0) - (b(12) ? 1 : 0);
    st.t -= dt;
    if ((ax || ay) && st.t <= 0) {
      st.t = .22; st.active = true; touchInput(); audioGesture();
      if (U.menu) { const n = U.btns.length || 1; U.menu.focus = ((U.menu.focus + (ax || ay)) % n + n) % n; sfx('uiHover', CAM.x, CAM.z, .6); }
      else {
        const P = sites; if (st.sel < 0) st.sel = 0; const cur = proj(P[st.sel].x, P[st.sel].y, P[st.sel].z); let best = -1, bs = 1e9;
        P.forEach((p, i) => { if (i === st.sel) return; const q = proj(p.x, p.y, p.z), dx = q.x - cur.x, dy = q.y - cur.y, along = dx * ax + dy * ay; if (along <= 4) return; const off = Math.abs(-dx * ay + dy * ax), sc = along + off * 2.2; if (sc < bs) { bs = sc; best = i; } });
        if (best >= 0) { st.sel = best; sfx('uiHover', CAM.x, CAM.z, .6); }
      }
    }
    if (!ax && !ay) st.t = 0;
    if (hit(0)) {
      touchInput(); audioGesture(); st.active = true; if (st.sel < 0) st.sel = 0;
      if (U.menu) U.btns[U.menu.focus]?.fn();
      else {
        const pad = sites[st.sel];
        if (pad.campSite) openCamp(pad);
        else { U.menu = { pad, tower: pad.tower, t: 0, focus: 0, sel: null, sellArm: false }; sfx('uiHover', pad.x, pad.z, .9); }
      }
    }
    if (hit(1)) { U.closeMenu(); touchInput(); }
    if (hit(2) && sites[st.sel]?.tower) { touchInput(); doUpgrade(sites[st.sel].tower); }
    if (hit(3) || hit(9)) callWave();
    for (let i = 0; i < 16; i++) st.prev[i] = b(i);
  }

  const dialogOpen = () => MAP_PICKER.active() || audioDialog.open || customHeroDialog.open;
  return { init, PAN, fixPageZoom, dialogOpen, pollGamepad, pickPad, inRect,
    callWave, toggleCommand, togglePause, cycleSpeed, soundTap, fullscreenOK, isFull, toggleFull,
    touchInput, buzz, deny, doBuild, openCamp, doCampBuild, doCampSortie, doUpgrade, doHeadquartersUpgrade, doSell };
}

// World-anchored building menus. Input commands are supplied by the controller.
function createBuildMenu(U, { proj, colors: COLR, plate, text, tw, wrap }, input) {
  const { inRect, touchInput, buzz, deny, doBuild, doCampBuild, doCampSortie, doUpgrade, doHeadquartersUpgrade, doSell } = input;
  function drawBuildMenu({ iL, Wr, top, bottom, dpr, tch, boxW, avoidRail }) {
    let hot = null;
    const c = U.ctx, s = U.s, LH = PX.LINE * s;
    const over = (x, y, w, h) => U.inside && !tch && !U.panning && inRect({ x, y, w, h }, U.mx, U.my);
    U.menuRect = null;
    const campUpgrading = U.menu?.duelCamp && U.menu.pad.construction;
    if (U.menu && G.phase === 'play' && !campUpgrading) {
      const m = U.menu, p = proj(m.pad.x, m.pad.y + (m.headquarters ? 3.2 : m.pad.camp?.kind === 'barracks' ? 2.55 : m.pad.camp ? 2 : m.tower ? Math.min(3.6, m.tower.mounts.top) : 1.2), m.pad.z), a = sat(m.t * 8), mp = 6 * s;
      const button = (bx, by, bw2, bh2, id, enabled, fn, kind, on) => {
        const ov = over(bx, by, bw2, bh2) && !U.gp.active, focused = U.gp.active && U.btns.length === m.focus;
        const b = { id, fn, kind, x: bx, y: by, w: bw2, h: bh2 }; U.btns.push(b); if (ov) hot = b; const down = U.press === id, lit = ov || focused || on || down;
        plate(bx, by + (down ? s : 0), bw2, bh2, { bg: lit ? COLR.bg2 : 'rgba(16,18,27,0.96)', bd: lit ? COLR.bdHi : (enabled ? COLR.bd : '#3a342c'), hi: lit ? 'rgba(232,176,74,0.18)' : null });
        return { lit, dy: down ? s : 0 };
      };
      const place = (wP, hP) => { const below = p.y - hP - 7 * s < top + 2 * s && p.y + 26 * s + hP < bottom - 4 * s; const y = below ? Math.round(p.y + 26 * s) : clamp(Math.round(p.y - hP - 7 * s), Math.min(top + 4 * s, bottom - hP - 4 * s), bottom - hP - 4 * s); const x = clamp(Math.round(p.x - wP / 2), 4 * s + iL, Wr - wP - 4 * s); return [avoidRail(x, y, wP, hP), y]; };
      const widgets = { c, s, LH, mp, text, tw, colors: COLR, place, plate, button };
      c.globalAlpha = a;
      const campSite = m.pad.campSite, camp = m.pad.camp;
      if (camp) {
        const site = m.pad, building = camp.state === 'build';
        const d = CAMP[camp.kind], ready = canCampSortie(site);
        let action = '出击';
        if (camp?.squad && !ready) {
          action = G.paused ? '已暂停' : camp.sortie > 0 && camp.squad.men.length ? `出击中 ${Math.ceil(camp.sortie)} 秒` :
            camp.squad.men.length ? '撤回中' : camp.waveUsed === G.k && G.k > 0 ? '本波已出击' : '等待开波';
        }
        const headings = [d.name, camp.squad ? '3 名守军 · 每波一次' : `波次结算 +${d.income} 金币`];
        const bh = Math.max(26 * s, tch ? 44 * dpr : 0), gap = 3 * s;
        const wP = Math.min(boxW, Math.max(103 * s, ...headings.map(tw)) + mp * 2);
        const hP = mp * 2 + LH * headings.length + (camp.squad && !building ? bh + gap : 0);
        const [px, py] = place(wP, hP), bx = px + mp, bw = wP - mp * 2;
        U.menuRect = { x: px, y: py, w: wP, h: hP };
        plate(px, py, wP, hP);
        headings.forEach((line, i) => text(line, bx, py + mp + i * LH, i ? COLR.dim : COLR.amber));
        const by = py + mp + headings.length * LH + gap;
        if (!building && camp.squad) {
          const r = button(bx, by, bw, bh, 'camp-sortie', ready, () => doCampSortie(site), null, false);
          const iy = by + Math.round((bh - LH) / 2) + r.dy;
          PX.icon(c, 'helm', bx + 5 * s, iy, s, ready ? 1 : .45);
          text(action, bx + 19 * s, iy, ready ? COLR.ok : COLR.dim);
        }
      } else if (m.duelCamp || m.pad.building) {
        const b = m.duelCamp ? m.pad : m.pad.building, stat = DUEL_UPGRADES[b.kind];
        const i = b.level - 1, cost = duelUpgradeCost(b), ready = canDuelUpgrade(G.B, b);
        const title = `${m.duelCamp ? '宋军大营' : DUEL_BUILDINGS[b.kind].name} ${b.level}级`;
        const hp = `耐久 ${Math.ceil(b.hp)}/${b.maxHp}`;
        const bonus = j => b.kind === 'archer' ? `伤害 ${stat.damage[j]} · 射程 ${stat.range[j]}` :
          b.kind === 'barracks' ? `援兵 ${stat.interval[j]} 秒` : `全军伤害 +${Math.round(14 + stat.bonus[j] * 100)}%`;
        const lines = [title, hp, bonus(i)];
        if (m.duelCamp) lines.push(`出兵 ${DUEL_CAMP_WAVES[i].map(k => DUEL_TROOPS[k].name).join(' · ')}`);
        if (cost !== undefined) {
          lines.push(`${b.level + 1}级 ${bonus(i + 1)}`);
          if (m.duelCamp) lines.push(`解锁 ${DUEL_TROOPS[DUEL_CAMP_WAVES[i + 1][1]].name}`);
        }
        const status = b.hp <= 0 ? '已摧毁' : b.construction ? (b.construction.nextLevel ? '升级中' : '建造中') : cost === undefined ? '已满级' : '';
        U.menuRect = BattleWidgets.structureDetails(widgets, {
          title, lines: lines.slice(1).map(text => ({ text, color: COLR.dim })), status,
          minWidth: 86 * s, rowGap: 3, buttonHeight: Math.max(24 * s, tch ? 44 * dpr : 0),
          actions: status ? [] : [{
            id: 'duel-upgrade', label: `升级 ${cost}`, icon: 'coin', center: true, enabled: ready,
            disabledOpacity: .5, color: ready ? COLR.amber : COLR.dim,
            run: () => { touchInput(); if (duelUpgrade(G.B, b)) buzz(12); else deny(); },
          }],
        });
      } else if (!m.tower && !m.headquarters) {
        const duel = G.B.bio.duel;
        const kinds = duel ? Object.keys(DUEL_BUILDINGS) : campSite ? Object.keys(CAMP) : TOWER_KINDS;
        const bwid = 31 * s, bh = 35 * s, gapb = 3 * s, rowW = kinds.length * bwid + (kinds.length - 1) * gapb;
        const hasSupply = campSite && G.B.campSites.some(p => p.camp?.kind === 'supply');
        const cost = k => duel ? DUEL_BUILDINGS[k].cost : campSite ? CAMP[k].cost : towerDefinition(k).cost[0];
        const canBuild = k => duel ? canDuelBuild(G.B, m.pad, k) : campSite ? canBuildCamp(m.pad, k) : G.gold >= cost(k);
        let lit = null; const fk = U.gp.active ? kinds[m.focus % kinds.length] : null;
        const lines = k => {
          const title = campSite || duel ? '选择建筑' : '选择塔型';
          if (!k) return tch ? [title, '点选图标查看说明，', '再点一次即可建造。'] : campSite || duel ? [title, '悬停查看建筑说明。'] : [title, '悬停查看塔型说明，', '也可按 1-4 选塔。'];
          if (duel) return [DUEL_BUILDINGS[k].name, DUEL_BUILDINGS[k].description];
          if (!campSite) { const d = towerVisualCopy(k); return [d.name, ...d.desc]; }
          if (k === 'barracks') return [CAMP[k].name, '每波可出击一次。', '派 3 名守军拦截敌军。'];
          return [CAMP[k].name, `波次结算 +${CAMP[k].income} 金币。`, '每图限建一座。'];
        };
        let textW = tw('再点一次建造'); for (const k of [null].concat(kinds)) for (const l of lines(k)) textW = Math.max(textW, tw(l));
        const wP = Math.max(rowW, textW) + mp * 2, hP = mp * 2 + LH + 3 * s + bh + 4 * s + LH * 3 + 2 * s + (tch ? LH + s : 0), [px, py] = place(wP, hP);
        U.menuRect = { x: px, y: py, w: wP, h: hP };
        plate(px, py, wP, hP); text(campSite || duel ? '在此建造' : '在此建塔', px + mp, py + mp - s, COLR.amber);
        const bx0 = px + Math.round((wP - rowW) / 2), by = py + mp + LH + 3 * s;
        kinds.forEach((kind, i) => {
          const price = String(cost(kind)), can = canBuild(kind), bx = bx0 + i * (bwid + gapb);
          const r = button(bx, by, bwid, bh, (campSite ? 'camp-' : 'b') + kind, can, () => {
            if (U.touch && !U.gp.active && m.sel !== kind) { m.sel = kind; sfx('uiHover', m.pad.x, m.pad.z, .8); }
            else if (campSite) doCampBuild(m.pad, kind);
            else doBuild(m.pad, kind);
          }, kind, m.sel === kind);
          const icon = duel ? DUEL_BUILDINGS[kind].icon : campSite ? CAMP[kind].icon : towerVisualCopy(kind).icon, [iw] = PX.iconSize(icon);
          PX.icon(c, icon, bx + Math.round((bwid - iw * s) / 2), by + 6 * s + r.dy, s, can ? 1 : .45);
          if (!tch && !campSite) text('' + (i + 1), bx + 3 * s, by + 2 * s + r.dy, COLR.dim);
          const cw2 = 10 * s + tw(price), cx0 = bx + Math.round((bwid - cw2) / 2);
          PX.icon(c, 'coin', cx0, by + bh - LH - 3 * s + r.dy, s, can ? 1 : .5); text(price, cx0 + 10 * s, by + bh - LH - 3 * s + r.dy, can ? COLR.amber : COLR.red);
          if (r.lit) lit = kind;
        });
        const ls = lines(lit || fk), ty = by + bh + 4 * s;
        text(ls[0], px + mp, ty, lit || fk ? COLR.tx : COLR.dim); text(ls[1], px + mp, ty + LH + s, COLR.dim); if (ls[2]) text(ls[2], px + mp, ty + LH * 2 + s, COLR.dim);
        if (tch && m.sel) {
          const can = canBuild(m.sel);
          text(can ? '再点一次建造' : m.sel === 'supply' && hasSupply ? '每图限建一座' : '金币不足', px + mp, ty + LH * 3 + 2 * s, can ? COLR.amber : COLR.red);
        }
      } else {
        const headquarters = m.headquarters, t = m.tower;
        const level = headquarters ? HERO.level - 1 : t.lvl;
        const name = headquarters ? objectiveName(G.B) : towerVisualCopy(t.kind).name;
        const maxed = level >= 2;
        const upc = maxed ? 0 : headquarters ? HQ_UPGRADES[HERO.level] : t.def.cost[level + 1];
        const building = headquarters && G.B.hqBuild;
        const can = !maxed && G.gold >= upc && (headquarters ? !G.paused && !building : t.state === 'active');
        const refund = headquarters ? 0 : Math.round(t.spent * .6);
        const ul = building ? '升级中' : maxed ? '已满级' : '升级 ' + upc;
        const sl = m.sellArm ? '确认 +' + refund : '出售 +' + refund;
        let stats;
        if (headquarters) {
          stats = [
            { text: `生命 ${G.lives}/${G.maxLives} · ${HQ_DEFENSE[headquartersDefenseKind(G.B)].name}`, color: COLR.tx },
            { text: `已招募 ${HERO.recruited.size} / ${HERO.level}`, color: COLR.dim },
          ];
          if (!maxed) stats.push({ text: `下级：生命 +${HQ_HEALTH[HERO.level + 1] - G.maxLives} · 武将 +1`, color: COLR.ok });
        } else {
          const d = t.def, L1 = level + 1, guard = t.kind === 'guard', songGuard = guard && G.B.bio.song;
          const formation = lvl => SONG_FORMATIONS[lvl].map(role => SONG_DEFENDERS[role].name).join('、');
          const st = songGuard ? formation(level) : guard ? `卫兵 ${d.n[level]} · 生命 ${d.hp[level]}` : `射程 ${d.range[level].toFixed(1)} · 伤害 ${d.dmg[level]}`;
          const nx = maxed ? `击杀 ${t.kills}` : songGuard ? `下级：${formation(L1)}` : guard ? `下级：卫兵 ${d.n[L1]} · 生命 ${d.hp[L1]}` : `下级：射程 ${d.range[L1].toFixed(1)} · 伤害 ${d.dmg[L1]}`;
          stats = [st, nx].flatMap((line, i) => (songGuard ? wrap(line, boxW - mp * 2) : [line]).map(text => ({ text, color: i === 0 ? COLR.tx : maxed ? COLR.dim : COLR.ok })));
        }
        const actions = [{ id: 'up', label: ul, icon: 'upgrade', enabled: can,
          run: headquarters ? doHeadquartersUpgrade : () => doUpgrade(t),
          color: building ? COLR.amber : can ? COLR.tx : maxed ? COLR.dim : COLR.red }];
        if (!headquarters) actions.push({
          id: 'sell', label: sl, measureAs: '确认 +' + refund, icon: 'sell', enabled: true, selected: m.sellArm,
          run: () => { if (!m.sellArm) { m.sellArm = true; sfx('uiHover', t.x, t.z, .8); } else { buzz(16); doSell(t); } },
          color: m.sellArm ? COLR.ember : COLR.tx,
        });
        U.menuRect = BattleWidgets.structureDetails(widgets, {
          title: name, level, lines: stats, actions, buttonHeight: (tch ? 24 : 15) * s,
        });
      }
      c.globalAlpha = 1;
    }
    if (hot && hot.id !== U.hotBtn?.id) sfx('uiHover', CAM.x, CAM.z, .5);
    U.hotBtn = hot;
  }
  return drawBuildMenu;
}


const UI = (() => {
  const U = {
    ctx: null, s: 3, goldShown: 0, hurt: 0, coins: [], msg: null, hover: null, menu: null, armed: null, idle: 99, mx: -1, my: -1, inside: false,
    btns: [], hotBtn: null, press: null, gp: { sel: -1, t: 0, prev: [] , active: false }, goldBump: 0, deny: 0, titleT: 0, rangeMesh: null, padMesh: null, manual: true, moved: 99, slainBump: 0, lastSlain: 0,
    touch: false, ptrs: new Map(), gest: null, lastTap: { t: -9, x: 0, y: 0 }, waveRect: null, menuRect: null, wake: null, panning: false,
    hud: [], tips: [], tip: null, keys: new Set(), vvT: 0, vvN: 0,
  };
  const COLR = { bg: 'rgba(9,11,17,0.86)', bg2: 'rgba(24,27,38,0.94)', bd: '#5d4c35', bdHi: '#e8b04a', tx: '#efe4cd', dim: '#a79e8a', amber: '#e8b04a', ember: '#ff8a3c', cold: '#8fc7ff', red: '#e5553c', dark: '#0b0d14', ok: '#9fd08a' };
  const _pv = new THREE.Vector3();
  function proj(x, y, z) { _pv.set(x, y, z).project(R.cam); return { x: (_pv.x * .5 + .5) * R.dw, y: (1 - (_pv.y * .5 + .5)) * R.dh }; }
  U.proj = proj;
  U.playerActive = () => U.manual;
  U.setManual = on => { U.manual = !!on; if (!on) { U.menu = null; U.armed = null; } };
  U.banner = (text, dur, big) => { U.msg = { text, t: 0, dur, big }; };
  U.ping = (x, y, z, byPlayer) => { fxTimed(4, x, y + .12, z, 5, 5, byPlayer ? 1.0 : 1.5, byPlayer ? 1.4 : 1.1, byPlayer ? 1.8 : .5, .7, .55, { ground: true }); };
  U.closeMenu = () => { U.menu = null; U.armed = null; };
  U.coinFrom = (x, y, z, value) => {
    if (U.coins.length > 70) { U.goldShown += value; return; }
    const p = proj(x, y, z); U.coins.push({ sx: p.x, sy: p.y, t: 0, T: rr(.55, .8), value, cx: p.x + rr(-60, 60) * U.s, cy: p.y - rr(30, 70) * U.s });
  };

  function plate(x, y, w, h, o = {}) {
    const c = U.ctx, s = U.s; x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
    c.fillStyle = o.bd || COLR.bd; c.fillRect(x + s, y, w - 2 * s, h); c.fillRect(x, y + s, w, h - 2 * s);
    c.fillStyle = o.bg || COLR.bg; c.fillRect(x + 2 * s, y + s, w - 4 * s, h - 2 * s); c.fillRect(x + s, y + 2 * s, w - 2 * s, h - 4 * s);
    if (o.hi) { c.fillStyle = o.hi; c.fillRect(x + 2 * s, y + s, w - 4 * s, s); }
  }
  function text(str, x, y, col, o) { return PX.text(U.ctx, str, x, y, U.s, col || COLR.tx, o); }
  const tw = str => PX.measure(str) * U.s;

  const hudGold = () => Math.floor(G.B.duel?.sides[0].gold ?? U.goldShown);
  function wrap(str, maxW) {
    const s = U.s;
    const out = []; let line = '', width = 0;
    for (const part of str.match(/(?:[\x21-\x7e]+|[^\s])[，。！？；：、）]*|\s+/gu) || []) {
      const space = !part.trim(), pw = tw(part) + s;
      if (width && !space && width + pw - s > maxW) { out.push(line.trimEnd()); line = ''; width = 0; }
      if (width || !space) { line += part; width += pw; }
    }
    if (width) out.push(line.trimEnd());
    return out;
  }
  const paint = { proj, colors: COLR, plate, text, tw, wrap, hudGold };
  const input = createBattleInput(U, proj);
  const drawBuildMenu = createBuildMenu(U, paint, input);
  const draw = createBattleHUD(U, paint, input, drawBuildMenu);
  function initUI() {
    const cv = document.getElementById('hud'); U.ctx = cv.getContext('2d'); U.ctx.imageSmoothingEnabled = false;
    const mk = (seg, col) => {
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array((seg + 1) * 6), 3)); const idx = [];
      for (let i = 0; i < seg; i++) { const a = i * 2; idx.push(a, a + 1, a + 3, a, a + 3, a + 2); } g.setIndex(idx);
      const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: .5, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6, side: THREE.DoubleSide }));
      m.frustumCulled = false; m.visible = false; m.renderOrder = 6; m.seg = seg; R.scene.add(m); return m;
    };
    U.rangeMesh = mk(96, new THREE.Color(1.5, 1.15, .6)); U.padMesh = mk(40, new THREE.Color(2.2, 1.7, .9));
    U.heroRing = mk(32, new THREE.Color(.7, 2.1, 1.4));
    U.heroTarget = mk(32, new THREE.Color(.7, 2.1, 1.4));
    input.init();
  }
  U.sawMonster = type => { if (G.seen[type]) return; G.seen[type] = 1; if (monsterVisualCopy(type).tip && U.tips.length < 4) U.tips.push(type); };
  function setRing(mesh, cx, cz, radius, width) {
    const P = mesh.geometry.attributes.position, a = P.array, H = G.B.heightAt, n = mesh.seg;
    for (let i = 0; i <= n; i++) { const t = i / n * TAU, c = Math.cos(t), s = Math.sin(t); for (let k = 0; k < 2; k++) { const r = radius + (k ? width : 0), x = cx + c * r, z = cz + s * r, o = (i * 2 + k) * 3; a[o] = x; a[o + 1] = H(x, z) + .1; a[o + 2] = z; } }
    P.needsUpdate = true; mesh.visible = true;
  }

  function update(dt) {
    const duel = G.B.duel;
    U.idle += dt; U.moved += dt; U.hurt = Math.max(0, U.hurt - dt * 1.6); U.goldBump = Math.max(0, U.goldBump - dt * 5); U.deny = Math.max(0, U.deny - dt * 3); U.titleT += dt; U.slainBump = Math.max(0, U.slainBump - dt * 4);
    if (G.slain !== U.lastSlain) { U.lastSlain = G.slain; U.slainBump = 1; }
    { const dpr = R.dpr || 1, iw = n => PX.iconSize(n)[0], m3 = PX.measure('000'); let sc = Math.max(2, Math.round(clamp(Math.min(R.cssH / 430, R.cssW / 225), 1.6, 4) * dpr));
      let st = 4; for (const [ic, v] of [['flame', `${Math.ceil(G.lives)}/${G.maxLives}`], ['coin', hudGold()], ['skull', G.slain]]) st += iw(ic) + 8 + Math.max(PX.measure('' + v), m3);
      const cm = Math.max(iw('helm') + 3 + PX.measure('自动指挥'), PX.measure('点地基接管')) + 12, minS = Math.max(2, Math.ceil(1.3 * dpr));
      while (sc > minS && (st + cm + 13) * sc + R.safe[0] + R.safe[2] > R.dw) sc--;
      U.s = sc; }
    U.panning = !!(U.gest && U.gest.mode === 'pan');
    if (U.keys.size) { let kx = 0, ky = 0; for (const k of U.keys) { kx += input.PAN[k][0]; ky += input.PAN[k][1]; } if (kx || ky) { CAM.za = null; camPan(kx * R.dh * .9 * dt, ky * R.dh * .9 * dt); } }
    if (U.tip) { U.tip.t += dt; if (U.tip.t > 5.2) U.tip = null; } else if (U.tips.length && U.titleT > 7.5) U.tip = { type: U.tips.shift(), t: 0 };
    if (window.visualViewport && Math.abs(window.visualViewport.scale - 1) > .02) input.fixPageZoom();
    if (!duel && !input.dialogOpen()) input.pollGamepad(dt);
    if (U.menu) { U.menu.t += dt; if ((U.menu.tower && !U.menu.tower.alive) || G.phase !== 'play' || (U.menu.headquarters && G.paused)) U.menu = null; else if (!U.menu.headquarters && U.menu.pad.tower !== U.menu.tower) U.menu.tower = U.menu.pad.tower; }
    if (G.phase !== 'play') { U.armed = null; U.hover = null; }
    else U.hover = (U.inside && !U.touch && !U.hotBtn && !U.panning) ? input.pickPad(U.mx, U.my) : null;
    if (U.goldShown > G.gold) U.goldShown = G.gold;
    if (!U.coins.length && U.goldShown < G.gold) U.goldShown = Math.min(G.gold, U.goldShown + Math.max(1, (G.gold - U.goldShown) * 6 * dt));
    const gpPad = U.gp.active && G.B.buildSites[U.gp.sel];
    const tgt = U.menu || (gpPad ? { pad: gpPad, tower: gpPad.tower } : U.hover);
    if (tgt && G.B && G.phase === 'play') {
      const pad = tgt.pad, pulse = .5 + .5 * Math.sin(G.t * 5);
      setRing(U.padMesh, pad.x, pad.z, pad.campSite ? 2.05 : 1.5, .1); U.padMesh.material.opacity = .45 + .25 * pulse;
      let range = 0, center = pad;
      const chosen = U.menu?.sel || U.hotBtn?.kind || (U.gp.active && U.btns[U.menu?.focus]?.kind);
      if (duel) range = pad.kind === 'camp' ? 0 : DUEL_UPGRADES[pad.building?.kind || chosen || 'archer']?.range?.[(pad.building?.level || 1) - 1] || 0;
      else if (pad.campSite) {
        if ((pad.camp?.kind || chosen) === 'barracks') {
          center = pathAt(pad.lane ? G.B.reinforcement.path : G.B, pad.s, {});
          range = CAMP.barracks.range;
        }
      } else if (!tgt.headquarters) range = tgt.tower?.range ?? towerDefinition(chosen || U.armed || 'archer').range[0];
      if (!range) U.rangeMesh.visible = false;
      else { setRing(U.rangeMesh, center.x, center.z, range, .07); U.rangeMesh.material.opacity = .34; }
    } else { U.padMesh.visible = false; U.rangeMesh.visible = false; }
    const hero = selectedHero();
    U.heroRing.visible = U.heroTarget.visible = false;
    if (hero) {
      setRing(U.heroRing, hero.x, hero.z, .76, .1);
      if (hero.destination) setRing(U.heroTarget, hero.destination.x, hero.destination.z, .4, .13);
    }
    const heroHover = U.inside && !U.touch && !U.panning && !HERO.aim && pickHero(U.mx, U.my, false);
    R.canvas.style.cursor = U.panning ? 'grabbing' : (U.hotBtn || U.hover || U.hudHot || heroHover) ? 'pointer' : hero && !G.paused ? 'crosshair' : 'default';
  }

  U.init = initUI; U.update = update; U.draw = draw;
  return U;
})();


const heroDock = document.getElementById('hero-dock');
const heroPanel = document.getElementById('hero-panel');
const heroStatus = document.getElementById('hero-status');
const heroFeedback = document.getElementById('hero-feedback');
const heroDeselect = document.getElementById('hero-deselect');
heroDeselect.addEventListener('click', clearHeroSelection);
const heroPickVector = new THREE.Vector3();
const hqRay = new THREE.Ray();
const hqBox = new THREE.Box3();
const hqHit = new THREE.Vector3();

function pickHeadquarters(x, y, touch) {
  if (G.phase !== 'play' || G.paused || HERO.aim) return null;
  const plan = headquartersPlan(G.B);
  const { base, wings, width, depth, height } = plan;
  hqRay.origin.set(x / R.dw * 2 - 1, 1 - y / R.dh * 2, -1).unproject(R.cam);
  R.cam.getWorldDirection(hqRay.direction);
  const pad = touch ? .52 : .12;
  const hit = (p, w, d, h) => {
    if (G.B.mirrored) [w, d] = [d, w];
    hqBox.min.set(p.x - w - pad, p.y - .15, p.z - d - pad);
    hqBox.max.set(p.x + w + pad, p.y + h + pad, p.z + d + pad);
    return hqRay.intersectBox(hqBox, hqHit) !== null;
  };
  if (HERO.level > 1) {
    for (const wing of wings) {
      if (hit(wing, 1.05, .9, HERO.level === 3 ? 4.68 : 3)) return wing;
    }
  }
  const defense = G.B.hqDefense;
  if (defense?.mounts && hit(defense, 1.25, 1.25, defense.mounts.top + .55)) return defense;
  return hit(base, width, depth, height) ? base : null;
}

const heroButtons = {};
const heroKeys = { '5': 'yue', '6': 'li', '7': 'zhang', '0': 'custom' };

for (const [key, id] of Object.entries(heroKeys)) {
  const info = HERO_INFO[id] || CUSTOM_HERO_DEFAULT;
  const { slot, button, fields: [name, skill, state] } = HeroCard.create(id, {
    title: `${key} · ${info.flag || info.skill}`,
    action: () => HERO.recruited.has(id) ? useHero(id) : recruitHero(id),
    labels: id === 'custom' ? ['hero-custom-text', 'hero-custom-text', 'hero-state'] : ['hero-name', 'hero-skill', 'hero-state'],
  });
  heroPanel.append(slot);
  heroButtons[id] = { button, name, skill, state, slot };
}
const heroPostKeys = { '8': 'li', '9': 'yue', j: 'zhang', k: 'custom' };
const heroPostLabels = { li: '彦仙调防', yue: '岳飞调防', zhang: '张荣调防', custom: '调防' };
const heroPostButtons = {};
for (const [key, id] of Object.entries(heroPostKeys)) {
  const button = document.createElement('button');
  const name = HERO_INFO[id]?.name || '自创武将';
  button.type = 'button';
  button.className = 'hero-move';
  button.hidden = true;
  button.setAttribute('aria-label', `${name}调防`);
  button.title = `${name}调防 · ${key.toUpperCase()}`;
  const label = HeroCard.pixelLabel('hero-name');
  button.append(label);
  button.addEventListener('click', () => selectHero(id));
  heroButtons[id].slot.append(button);
  heroPostButtons[id] = { button, label };
}

function selectedHero() {
  const unit = HERO.units[HERO.selected];
  return G.phase === 'play' && HERO.recruited.has(HERO.selected) && !unit?.retreat ? unit : null;
}

function clearHeroSelection() {
  if (document.activeElement === heroDeselect) heroPostButtons[HERO.selected]?.button.focus();
  HERO.selected = HERO.aim = null;
  HERO.noteUntil = 0;
  updateHeroPanel();
}

function selectHero(id) {
  if (G.phase !== 'play' || !HERO.recruited.has(id) || HERO.units[id]?.retreat) return false;
  UI.closeMenu();
  if (HERO.selected === id) clearHeroSelection();
  else {
    HERO.selected = id;
    HERO.aim = null;
    HERO.noteUntil = 0;
    updateHeroPanel();
  }
  return true;
}

function pickHero(x, y, touch) {
  if (G.phase !== 'play') return null;
  let best = (touch ? 15 : 9) * (R.dpr || 1), picked = null;
  for (const unit of Object.values(HERO.units)) {
    if (!HERO.recruited.has(unit.id) || unit.retreat) continue;
    const feet = UI.proj(unit.x, unit.y, unit.z);
    const head = UI.proj(unit.x, unit.y + 1.85, unit.z);
    const d = Math.hypot(x - feet.x, y - clamp(y, head.y, feet.y));
    if (d < best) { best = d; picked = unit; }
  }
  return picked;
}

function updateHeroPanel() {
  const playing = G.B && G.phase === 'play';
  const vacancy = HERO.recruited.size < HERO.level;
  heroPanel.hidden = !!G.B?.bio.duel || !playing || (!vacancy && HERO.recruited.size === 0);
  const selected = selectedHero();
  const message = playing && (HERO.aim || G.t < HERO.noteUntil) ? HERO.note : selected ? `已选中${HERO_INFO[selected.id].name}` : '';
  if (heroStatus.textContent !== message) heroStatus.textContent = message;
  heroStatus.hidden = !message;
  heroDeselect.hidden = !selected;
  heroFeedback.hidden = heroStatus.hidden && heroDeselect.hidden;
  if (heroPanel.hidden) return;
  for (const [id, { button, name, skill, state, slot }] of Object.entries(heroButtons)) {
    const unit = HERO.units[id];
    const info = HERO_INFO[id];
    const recruited = HERO.recruited.has(id);
    slot.hidden = button.hidden = !unit || (!recruited && !vacancy);
    if (button.hidden) continue;
    const aiming = HERO.aim === id;
    button.disabled = recruited ? !heroAvailable(unit) : G.paused;
    button.setAttribute('aria-pressed', String(aiming));
    let label = '就绪', color = '#b9c69b';
    if (!recruited) { label = '招募'; color = '#eec379'; }
    else if (unit.retreat) { label = '下波归队'; color = '#e7a48c'; }
    else if (aiming) { label = '选敌'; color = '#ffe0a8'; }
    else if (unit.destination) { label = '调防中'; color = '#ffe0a8'; }
    else if (unit.active > 0) { label = `${Math.ceil(unit.active)}秒生效`; color = '#eec379'; }
    else if (unit.cd > 0) { label = `${Math.ceil(unit.cd)}秒冷却`; color = '#baa894'; }
    if (id === 'custom') {
      const { outfit, color } = unit.appearance;
      const portrait = button.querySelector('.hero-portrait');
      const appearanceKey = `${outfit}/${color}`;
      if (portrait.dataset.appearance !== appearanceKey) {
        makeHeroPortrait(id, unit.appearance, portrait);
        portrait.dataset.appearance = appearanceKey;
        button.style.setProperty('--hero-color', color);
      }
      if (name.textContent !== info.name) name.textContent = info.name;
      if (skill.textContent !== info.skill) skill.textContent = info.skill;
    } else {
      HeroCard.drawLabel(name, info.name, '#ffdfaa');
      HeroCard.drawLabel(skill, info.skill, '#d7c9b1');
    }
    HeroCard.drawLabel(state, label, color);
    const accessibleLabel = `${info.name} · ${info.skill} · ${label}`;
    if (button.getAttribute('aria-label') !== accessibleLabel) button.setAttribute('aria-label', accessibleLabel);
  }
  for (const [id, { button, label }] of Object.entries(heroPostButtons)) {
    button.hidden = !HERO.recruited.has(id);
    if (button.hidden) continue;
    button.disabled = HERO.units[id].retreat;
    button.setAttribute('aria-pressed', String(selectedHero()?.id === id));
    HeroCard.drawLabel(label, heroPostLabels[id], '#ffdfaa');
  }
}

function heroTap(x, y, touch) {
  if (G.phase !== 'play' || G.paused || !HERO.aim) return false;
  const slop = (touch ? 25 : 17) * (R.dpr || 1);
  const distance = (px, py, pz) => {
    heroPickVector.set(px, py, pz).project(R.cam);
    return Math.hypot(x - (heroPickVector.x + 1) * R.dw / 2, y - (1 - heroPickVector.y) * R.dh / 2);
  };
  let target = null, best = slop;
  for (const m of G.mons) {
    if (m.dead || m.dying || !m.vis || m.hp <= 0) continue;
    const d = distance(m.x, m.y + m.hitH, m.z);
    if (d < best) { target = m; best = d; }
  }
  if (!markHeroTarget(target)) heroNote('请点选可见的敌军');
  return true;
}

const customHeroDialog = document.getElementById('custom-hero-editor');
const customHeroForm = document.getElementById('custom-hero-form');
const customHeroFields = customHeroForm.elements;
const customHeroPreview = document.getElementById('custom-hero-preview');
const customHeroPortrait = document.getElementById('custom-hero-portrait');
const customHeroHelp = document.getElementById('custom-hero-help');
const customHeroError = document.getElementById('custom-hero-error');

function updateCustomHeroPreview(resetPower = false) {
  const { effect, power, radius, cooldown, outfit, color } = customHeroFields;
  const appearanceKey = `${outfit.value}/${color.value}`;
  if (customHeroPortrait.dataset.appearance !== appearanceKey) {
    makeHeroPortrait('custom', { outfit: outfit.value, color: color.value }, customHeroPortrait);
    customHeroPortrait.dataset.appearance = appearanceKey;
  }
  const limits = CUSTOM_EFFECTS[effect.value];
  power.min = limits.min;
  power.max = limits.max;
  if (resetPower) power.value = limits.initial;
  customHeroPreview.textContent = `半径 ${radius.value || '—'} · ${power.value || '—'}${limits.unit} · 冷却 ${cooldown.value || '—'} 秒`;
}

function openCustomHeroEditor() {
  if (customHeroDialog.open) return;
  clearHeroSelection();
  UI.closeMenu();
  const profile = customHeroProfile || CUSTOM_HERO_DEFAULT;
  customHeroFields.heroName.value = profile.name;
  for (const key of ['skill', 'role', 'effect', 'power', 'radius', 'cooldown', 'outfit', 'color']) customHeroFields[key].value = profile[key];
  const deployed = HERO.recruited.has('custom');
  customHeroHelp.textContent = deployed ? '外观立即生效，姓名、兵种和技能从下一局生效。' : '占用一个招募名额。技能以武将当前位置为中心。';
  customHeroError.hidden = true;
  updateCustomHeroPreview();
  customHeroDialog.showModal();
  customHeroForm.querySelector('.editor-body').scrollTop = 0;
}

customHeroForm.addEventListener('input', event => updateCustomHeroPreview(event.target.name === 'effect'));
document.getElementById('custom-hero-cancel').addEventListener('click', () => customHeroDialog.close());
customHeroForm.addEventListener('submit', event => {
  event.preventDefault();
  const f = customHeroFields;
  const profile = normalizeCustomHero({ name: f.heroName.value, skill: f.skill.value, role: f.role.value, effect: f.effect.value,
    power: f.power.valueAsNumber, radius: f.radius.valueAsNumber, cooldown: f.cooldown.valueAsNumber,
    outfit: f.outfit.value, color: f.color.value });
  if (!profile) {
    customHeroError.textContent = '请输入武将姓名和技能名称。';
    customHeroError.hidden = false;
    return;
  }
  let saved = true;
  try { localStorage.setItem(CUSTOM_HERO_KEY, JSON.stringify(profile)); } catch { saved = false; }
  customHeroProfile = profile;
  const deployed = HERO.recruited.has('custom');
  if (deployed) applyCustomAppearance(HERO.units.custom, profile);
  else if (G.B) installCustomHero(G.B, profile);
  customHeroDialog.close();
  heroNote(saved ? (deployed ? '武将已保存 · 外观已更新' : '武将已保存 · 可在本局招募') : '浏览器存储不可用 · 本次打开期间可用');
  updateHeroPanel();
});

function initDuelUI() {
  const B = G.B, d = B.duel, player = d.sides[0];
  const panel = document.createElement('section');
  panel.id = 'duel-ui'; panel.setAttribute('aria-label', '尧山决战');
  panel.innerHTML = `<header class="duel-header">
    <div class="duel-camp song"><strong>宋军大营</strong><small>赵构 · 伤害 +14%</small><progress max="${DUEL_CAMP_HP}" aria-label="宋军大营耐久"></progress><output></output></div>
    <div class="duel-title"><strong>尧山决战</strong><output></output></div>
    <div class="duel-camp jin"><strong>金军大营</strong><small>完颜宗弼 · 伤害 +12%</small><progress max="${DUEL_CAMP_HP}" aria-label="金军大营耐久"></progress><output></output></div>
  </header>
  <div class="duel-result" role="status" hidden></div>
  <div class="duel-orders" aria-label="元帅军令"></div>`;
  const [songHP, jinHP] = panel.querySelectorAll('progress');
  const [songText, timer, jinText] = panel.querySelectorAll('header output');
  const header = panel.querySelector('.duel-header'), orders = d.orders = panel.querySelector('.duel-orders');
  const result = panel.querySelector('.duel-result');
  const resultText = document.createElement('strong'); result.append(resultText);
  function button(parent, label, action, title = label) {
    const b = document.createElement('button'); b.type = 'button'; b.textContent = label; b.title = title; b.setAttribute('aria-label', title);
    b.addEventListener('click', () => { if (!AU.ready) AU.unlock(); action(); }); parent.append(b); return b;
  }
  button(result, '再战', () => location.reload());
  const group = label => { const g = document.createElement('div'); g.className = 'duel-group'; g.setAttribute('role', 'group'); g.setAttribute('aria-label', label); orders.append(g); return g; };
  const reinforcements = document.createElement('output'); reinforcements.className = 'duel-reinforcements'; orders.append(reinforcements);
  const routes = group('下一批出兵路线');
  const routeButtons = [[0, '西路'], ['split', '分兵'], [1, '东路']].map(([lane, name]) => [lane,
    button(routes, name, () => { player.lane = lane; if (lane !== 'split') player.heroLane = lane; }, name === '分兵' ? '两路分兵' : `调兵至${name}`)]);
  const heroes = d.heroActions = document.createElement('div');
  heroes.className = 'hero-actions';
  heroes.setAttribute('role', 'group');
  heroes.setAttribute('aria-label', '武将动作栏');
  const heroButtons = ['yue', 'han'].map(key => {
    const def = DUEL_HEROES[key];
    const title = `招募${def.name}：${def.cost} 金`;
    const card = HeroCard.create(key, {
      title,
      action: () => { if (!AU.ready) AU.unlock(); duelHeroAction(B, key); },
      labels: ['hero-name', 'hero-duel-state'],
    });
    const [name, state] = card.fields;
    HeroCard.drawLabel(name, def.name, '#ffdfaa');
    card.button.setAttribute('aria-label', title);
    heroes.append(card.slot);
    return [key, card.button, state];
  });
  updateHeroPanel();
  document.body.append(panel);
  heroDock.append(heroes);
  const pressed = (b, on) => b.setAttribute('aria-pressed', String(on));
  const text = (node, value) => { if (node.textContent !== value) node.textContent = value; };
  d.syncUI = (stats) => {
    const scale = R.dpr || 1;
    const left = (R.dw - header.offsetWidth * scale) / 2;
    const top = left < stats.right + stats.gap ? stats.bottom + stats.gap : stats.top;
    header.style.top = `${Math.round(top / scale)}px`;
    const active = G.phase === 'play';
    const sec = Math.floor(d.time);
    text(timer, `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`);
    const enemy = d.sides[1];
    songHP.max = player.maxHp; jinHP.max = enemy.maxHp;
    songHP.value = Math.ceil(player.hp); jinHP.value = Math.ceil(enemy.hp);
    for (const camp of d.sides) {
      const el = header.children[camp.side ? 2 : 0];
      text(el.querySelector('strong'), `${camp.side ? '金' : '宋'}军大营 ${camp.level}级`);
      text(el.querySelector('small'), `${camp.name} · 伤害 +${Math.round((camp.bonus - 1) * 100)}%`);
    }
    text(songText, String(songHP.value)); text(jinText, String(jinHP.value));
    text(reinforcements, `援兵 ${Math.max(1, Math.ceil(player.next))} 秒`);
    for (const [lane, b] of routeButtons) { b.disabled = !active; pressed(b, player.lane === lane); }
    for (const [key, b, state] of heroButtons) {
      const unit = duelHeroUnit(B, key);
      const { name, cost, skill } = DUEL_HEROES[key];
      const remaining = Math.ceil(Math.max(0, (unit?.skillUntil || 0) - d.time));
      const cooldown = Math.ceil(Math.max(0, (unit?.skillReadyAt || 0) - d.time));
      const status = !unit ? `${cost} 金` : remaining ? `生效 ${remaining}秒` : cooldown ? `冷却 ${cooldown}秒` : skill.name;
      b.disabled = !active || G.paused || (unit ? cooldown > 0 : player.gold < cost);
      b.classList.toggle('duel-skill-ready', !!unit && !b.disabled);
      text(state, status);
      const label = !unit ? `招募${name}：${cost} 金` : cooldown ? `${name} · ${skill.name} · ${status}` : `${name} · 释放${skill.name}`;
      if (b.title !== label) { b.title = label; b.setAttribute('aria-label', label); }
    }
    if (d.winner !== null) { result.hidden = false; text(resultText, d.winner ? '宋军大营失守' : '金军大营已破'); }
    return Math.max(stats.bottom, top + header.offsetHeight * scale);
  };
}

function drawDuelHUD(c, top, bottom) {
  const d = G.B.duel, scale = R.dpr || 1;
  c.save();
  c.textAlign = 'center';
  c.lineJoin = 'round';
  c.strokeStyle = '#101713';
  c.lineWidth = 3 * scale;
  const label = (value, x, y, color, size = 12) => {
    if (y < top + (size + 2) * scale || y > bottom - 4 * scale) return;
    c.font = `600 ${size * scale}px CinderwatchSC, system-ui, sans-serif`;
    c.fillStyle = color; c.strokeText(value, x, y); c.fillText(value, x, y);
  };
  for (const [side, camp] of d.sides.entries()) {
    const p = UI.proj(camp.x, camp.y + 5.4, camp.z);
    label(side ? '金军大营' : '宋军大营', p.x, p.y, side ? '#99cfef' : '#ffad91', 14);
  }
  for (const [i, lane] of d.lanes.entries()) {
    const [x, z] = lane.pts[Math.floor(lane.pts.length / 2)];
    const p = UI.proj(x, G.B.heightAt(x, z) + .55, z);
    label(i ? '东路' : '西路', p.x, p.y, '#eee2bd');
  }
  for (const b of G.hbars) {
    const p = UI.proj(b.x, b.y, b.z), w = (b.structure ? 28 : b.hero ? 23 : 13) * scale;
    if (p.y < top + 4 * scale || p.y > bottom - 4 * scale) continue;
    BattleWidgets.meter(c, { x: p.x - w / 2, y: p.y, width: w, height: 3 * scale, border: scale,
      background: '#131711', color: b.man ? '#ea8a6f' : '#8ec6e7', fill: w * clamp(b.f, 0, 1) });
    if (b.name) label(b.name, p.x, p.y - 4 * scale, '#f6e3bb', 11);
  }
  c.restore();
}

const AU = (function () {
  const api = { ready: false, muted: false, musicVolume: 1, effectsVolume: 1, setVolume, unlock: unlock, setMuted: setMuted, setPaused: setPaused, play: play, setAmbience: setAmbience, update: update };

  let ctx = null, sr = 44100;
  let nMaster = null, nMute = null, nSfx = null, nAmb = null, nMusic = null;
  let musicVolume = null, effectsVolume = null, musicReverb = null, effectsReverb = null;
  let bufWhite = null, bufPink = null, bufBrown = null;
  let V = null;
  const shapeCurves = {};
  const ends = [];
  const last = {};
  const tgt = { fire: 0, wind: 0, tension: 0 }, cur = { fire: 0, wind: 0, tension: 0 }, app = { fire: -1, wind: -1, tension: -1 };
  const bed = { windG: null, gustG: null, windLP: [], whG: null, whF: null, fireG: null, popBus: null, droneG: null, droneLP: null, timer: 0, popAcc: 0 };
  const mus = { nextChord: 0, chord: 0, lastNote: -1, timpAt: 0, timpN: 0 };

  const rnd = Math.random;
  const rr = (a, b) => a + (b - a) * rnd();
  const cl = (x, a, b) => (x < a ? a : x > b ? b : x);
  const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);

  function gn(dest, v) { const g = ctx.createGain(); g.gain.value = v === undefined ? 0 : v; if (dest) g.connect(dest); return g; }
  function flt(dest, type, f, q) { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; if (q !== undefined) b.Q.value = q; if (dest) b.connect(dest); return b; }
  function panNode(pan, dest) {
    if (ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = cl(pan, -1, 1); if (dest) p.connect(dest); return p; }
    return gn(dest, 1);
  }
  function shape(dest, drive) {
    const ws = ctx.createWaveShaper();
    let c = shapeCurves[drive];
    if (!c) { c = new Float32Array(1024); const n = Math.tanh(drive); for (let i = 0; i < 1024; i++) c[i] = Math.tanh(drive * (i / 511.5 - 1)) / n; shapeCurves[drive] = c; }
    ws.curve = c; ws.oversample = '2x'; if (dest) ws.connect(dest); return ws;
  }
  function keep(src, e) { if (V && e > V.lastT) { V.last = src; V.lastT = e; } }
  function osc(type, f, t, dur, dest) {
    const o = ctx.createOscillator(); o.type = type; o.frequency.value = f; if (dest) o.connect(dest);
    const e = t + dur + 0.03; o.start(t); o.stop(e); keep(o, e); return o;
  }
  function noi(t, dur, dest, buf, rate) {
    const s = ctx.createBufferSource(); s.buffer = buf || bufWhite; s.loop = true; if (rate) s.playbackRate.value = rate; if (dest) s.connect(dest);
    const e = t + dur + 0.03; s.start(t, rnd() * (s.buffer.duration - 0.1)); s.stop(e); keep(s, e); return s;
  }
  function loopSrc(buf, dest, rate) {
    const s = ctx.createBufferSource(); s.buffer = buf; s.loop = true; if (rate) s.playbackRate.value = rate; s.connect(dest);
    s.start(ctx.currentTime, rnd() * (buf.duration - 0.1)); return s;
  }
  function loopOsc(type, f, dest) { const o = ctx.createOscillator(); o.type = type; o.frequency.value = f; if (dest) o.connect(dest); o.start(); return o; }

  function ad(param, t, peak, a, d) { param.setValueAtTime(0.0001, t); param.linearRampToValueAtTime(Math.max(0.0002, peak), t + a); param.exponentialRampToValueAtTime(0.0001, t + a + d); }
  function sw(param, t, f0, f1, dur) { param.setValueAtTime(Math.max(1, f0), t); param.exponentialRampToValueAtTime(Math.max(1, f1), t + dur); }

  function grains(dest, t, n, span, peak, dMin, dMax, f0, f1, q, shp) {
    const g = gn(dest, 0), f = flt(g, 'bandpass', (f0 + f1) * 0.5, q || 4);
    const ts = [];
    for (let i = 0; i < n; i++) { let u = rnd(); if (shp === 1) u = u * u; else if (shp === 2) u = 1 - u * u; ts.push(u * span); }
    ts.sort((a, b) => a - b);
    let end = t + 0.01;
    g.gain.setValueAtTime(0, t);
    for (let i = 0; i < n; i++) {
      const ti = t + ts[i], room = i < n - 1 ? ts[i + 1] - ts[i] - 0.004 : 9;
      if (room < 0.004) continue;
      const d = Math.min(rr(dMin, dMax), room), a = peak * rr(0.35, 1) * (shp === 1 ? 1 - 0.6 * ts[i] / span : 1);
      f.frequency.setValueAtTime(rr(f0, f1), ti);
      g.gain.setValueAtTime(0.0001, ti);
      g.gain.linearRampToValueAtTime(Math.max(0.0002, a), ti + 0.0015);
      g.gain.exponentialRampToValueAtTime(0.0001, ti + 0.0015 + d);
      end = ti + 0.0015 + d;
    }
    noi(t, end - t + 0.02, f);
    return end;
  }

  function voice(pan, gain, send, bus) {
    const out = gn(null, gain);
    const tail = panNode(pan, bus || nSfx); out.connect(tail);
    let wet = null;
    if (send > 0) { wet = gn(bus === nMusic ? musicReverb : effectsReverb, send); tail.connect(wet); }
    return { out: out, tail: tail, wet: wet, last: null, lastT: 0 };
  }
  function finishVoice(v) {
    const done = () => { try { v.out.disconnect(); v.tail.disconnect(); if (v.wet) v.wet.disconnect(); } catch (e) {} };
    if (v.last) v.last.onended = done; else done();
    if (V === v) V = null;
  }

  function makeBuffers() {
    const mk = (secs, fill) => {
      const len = (sr * secs) | 0, fade = (sr * 0.06) | 0, x = new Float32Array(len + fade);
      fill(x);
      let pk = 0; for (let i = 0; i < x.length; i++) pk = Math.max(pk, Math.abs(x[i]));
      const b = ctx.createBuffer(1, len, sr), d = b.getChannelData(0), k = 1 / (pk || 1);
      for (let i = 0; i < len; i++) d[i] = x[i] * k;
      for (let i = 0; i < fade; i++) { const u = i / fade; d[i] = (x[i] * u + x[len + i] * (1 - u)) * k; }
      return b;
    };
    bufWhite = mk(2, (x) => { for (let i = 0; i < x.length; i++) x[i] = rnd() * 2 - 1; });
    bufPink = mk(5, (x) => {
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (let i = 0; i < x.length; i++) {
        const w = rnd() * 2 - 1;
        b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759; b2 = 0.969 * b2 + w * 0.153852;
        b3 = 0.8665 * b3 + w * 0.3104856; b4 = 0.55 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.016898;
        x[i] = b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362; b6 = w * 0.115926;
      }
    });
    bufBrown = mk(5, (x) => { let b = 0; for (let i = 0; i < x.length; i++) { b = (b + 0.02 * (rnd() * 2 - 1)) / 1.02; x[i] = b; } });
  }
  function makeImpulse() {
    const len = (sr * 2.9) | 0, b = ctx.createBuffer(2, len, sr);
    for (let ch = 0; ch < 2; ch++) {
      const d = b.getChannelData(ch); let lp = 0;
      const e1 = 0.17 + ch * 0.021, e2 = 0.31 - ch * 0.027;
      for (let i = 0; i < len; i++) {
        const t = i / sr, w = rnd() * 2 - 1;
        const a = cl(0.2 + t * 0.42, 0, 0.94);
        lp += (w - lp) * (1 - a);
        let env = Math.exp(-t * 2.5) * (t < 0.022 ? t / 0.022 : 1);
        if (t > e1 && t < e1 + 0.02) env += 0.5 * Math.exp(-(t - e1) * 160);
        if (t > e2 && t < e2 + 0.025) env += 0.32 * Math.exp(-(t - e2) * 130);
        d[i] = lp * env * (1 + a * 2.2);
      }
    }
    return b;
  }

  function ding(d, t, f, peak) {
    const g = gn(d); osc('sine', f, t, 0.3, g); ad(g.gain, t, peak, 0.002, 0.2);
    const g2 = gn(d); osc('sine', f * 2.42, t, 0.15, g2); ad(g2.gain, t, peak * 0.3, 0.001, 0.06);
  }
  function whoomp(d, t, peak, len) {
    const w = gn(d), wf = flt(w, 'lowpass', 300, 1.2); noi(t, len + 0.2, wf);
    wf.frequency.setValueAtTime(180, t); wf.frequency.exponentialRampToValueAtTime(1100, t + len * 0.25); wf.frequency.exponentialRampToValueAtTime(320, t + len);
    ad(w.gain, t, peak, len * 0.18, len * 0.9);
    const g = gn(d), o = osc('sine', 70, t, len * 0.7, g); sw(o.frequency, t, 62, 115, len * 0.5); ad(g.gain, t, peak * 0.6, len * 0.15, len * 0.5);
  }
  function hornNote(d, t, f, dur, peak, bright) {
    const env = gn(d), body = flt(env, 'peaking', 480, 1.0); body.gain.value = 5;
    const lp = flt(body, 'lowpass', 300, 0.8), cents = [-8, 0, 7], oscs = [], vib = gn(null, 0);
    for (let i = 0; i < 3; i++) { const o = osc('sawtooth', f, t, dur + 0.6, gn(lp, 0.33)); o.detune.value = cents[i]; vib.connect(o.detune); oscs.push([o, f]); }
    const sub = osc('triangle', f / 2, t, dur + 0.6, gn(lp, 0.25)); vib.connect(sub.detune); oscs.push([sub, f / 2]);
    osc('sine', 5.3, t, dur + 0.6, vib); vib.gain.setValueAtTime(0, t + dur * 0.35); vib.gain.linearRampToValueAtTime(9, t + dur * 0.8);
    const a = Math.min(0.28, dur * 0.25);
    env.gain.setValueAtTime(0.0001, t); env.gain.linearRampToValueAtTime(peak * 0.6, t + a); env.gain.linearRampToValueAtTime(peak, t + dur * 0.75); env.gain.setTargetAtTime(0.0001, t + dur, 0.11);
    lp.frequency.setValueAtTime(260, t); lp.frequency.linearRampToValueAtTime(900 * bright, t + a); lp.frequency.linearRampToValueAtTime(1700 * bright, t + dur * 0.75); lp.frequency.setTargetAtTime(350, t + dur, 0.14);
    const n = gn(env, 0.03), nf = flt(n, 'bandpass', 1300, 1); noi(t, dur + 0.5, nf);
    return oscs;
  }

  const S = {};
  S.bow = (d, t) => {
    const k = rr(0.92, 1.1);
    const g = gn(d), bp = flt(g, 'bandpass', 900 * k, 1.1);
    const o = osc('triangle', 210 * k, t, 0.2, bp); sw(o.frequency, t, 230 * k, 118 * k, 0.11);
    const o2 = osc('sawtooth', 425 * k, t, 0.12, gn(bp, 0.25)); sw(o2.frequency, t, 470 * k, 240 * k, 0.08);
    ad(g.gain, t, 0.9, 0.002, 0.14);
    const w = gn(d), wf = flt(w, 'bandpass', 1800, 1.3); noi(t, 0.22, wf); sw(wf.frequency, t, 2400, 700, 0.18); ad(w.gain, t + 0.005, 0.22, 0.02, 0.15);
  };
  S.arrowHit = (d, t) => {
    const k = rr(0.85, 1.2);
    const g = gn(d), o = osc('sine', 170 * k, t, 0.12, g); sw(o.frequency, t, 190 * k, 70 * k, 0.07); ad(g.gain, t, 0.55, 0.002, 0.08);
    const n = gn(d), nf = flt(n, 'bandpass', 520 * k, 5); noi(t, 0.08, nf); ad(n.gain, t, 0.5, 0.001, 0.05);
    const c = gn(d), cf = flt(c, 'highpass', 2600); noi(t, 0.04, cf); ad(c.gain, t, 0.16, 0.0005, 0.014);
  };
  S.cannon = (d, t, p) => {
    const k = rr(0.9, 1.08) * (1 - 0.18 * p), sh = shape(d, 2.2);
    const g = gn(sh), o = osc('sine', 120 * k, t, 0.9, g); sw(o.frequency, t, 125 * k, 33 * k, 0.4); ad(g.gain, t, 1.0, 0.003, 0.7);
    const g2 = gn(sh), o2 = osc('triangle', 64 * k, t, 0.6, g2); sw(o2.frequency, t, 70 * k, 28 * k, 0.5); ad(g2.gain, t, 0.5, 0.004, 0.5);
    const b = gn(sh), bf = flt(b, 'lowpass', 1200, 0.7); noi(t, 0.7, bf); sw(bf.frequency, t, 1600, 140, 0.45); ad(b.gain, t, 0.7, 0.002, 0.5);
    const c = gn(d), cf = flt(c, 'highpass', 1100); noi(t, 0.1, cf); ad(c.gain, t, 0.5, 0.0008, 0.05);
    const r = gn(d), rf = flt(r, 'lowpass', 230, 0.5); noi(t + 0.05, 1.5, rf, bufBrown); ad(r.gain, t + 0.05, 0.5, 0.12, 1.2);
  };
  S.explode = (d, t, p) => {
    const k = rr(0.88, 1.12) * (1 - 0.25 * p), L = 1 + 0.5 * p, sh = shape(d, 1.8);
    const g = gn(sh), o = osc('sine', 90 * k, t, 0.6 * L, g); sw(o.frequency, t, 95 * k, 30 * k, 0.32 * L); ad(g.gain, t, 0.95, 0.003, 0.45 * L);
    const b = gn(sh), bf = flt(b, 'lowpass', 2600, 0.8); noi(t, 0.7 * L, bf); sw(bf.frequency, t, 3000, 180, 0.4 * L); ad(b.gain, t, 0.75, 0.002, 0.45 * L);
    const m = gn(d), mf = flt(m, 'bandpass', 420 * k, 0.9); noi(t, 0.5, mf); ad(m.gain, t, 0.35, 0.004, 0.3 * L);
    grains(d, t + 0.12, 9 + ((p * 6) | 0), 0.8 * L, 0.2, 0.015, 0.05, 500, 2400, 5, 1);
    const r = gn(d), rf = flt(r, 'lowpass', 180); noi(t + 0.05, 1.1 * L, rf, bufBrown); ad(r.gain, t + 0.05, 0.4, 0.1, 0.9 * L);
  };
  S.charge = (d, t) => {
    const k = rr(0.94, 1.06), D = 0.55, lp = flt(d, 'lowpass', 3200), g = gn(lp);
    const o = osc('sine', 380 * k, t, D, g); sw(o.frequency, t, 380 * k, 1500 * k, D);
    const o2 = osc('triangle', 572 * k, t, D, gn(g, 0.35)); sw(o2.frequency, t, 572 * k, 2270 * k, D);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.11, t + D * 0.85); g.gain.exponentialRampToValueAtTime(0.0001, t + D);
    const n = gn(d), nf = flt(n, 'bandpass', 2000, 3); noi(t, D, nf); sw(nf.frequency, t, 1500, 5200, D);
    n.gain.setValueAtTime(0.0001, t); n.gain.exponentialRampToValueAtTime(0.05, t + D * 0.9); n.gain.exponentialRampToValueAtTime(0.0001, t + D + 0.02);
  };
  S.zap = (d, t, p) => {
    const k = rr(0.9, 1.1), lp = flt(d, 'lowpass', 7500);
    const c = gn(lp), cf = flt(c, 'highpass', 1700); noi(t, 0.1, cf); ad(c.gain, t, 0.8, 0.0005, 0.045);
    const t2 = t + rr(0.03, 0.07), c2 = gn(lp), cf2 = flt(c2, 'bandpass', 2600 * k, 0.8); noi(t2, 0.12, cf2); ad(c2.gain, t2, 0.5, 0.0005, 0.07);
    const z = gn(lp, 0), zf = flt(z, 'bandpass', 2100 * k, 2.2), zo = osc('sawtooth', 96 * k, t, 0.24, zf); sw(zo.frequency, t, 130 * k, 70 * k, 0.2);
    z.gain.setValueAtTime(0, t);
    for (let i = 0; i < 9; i++) z.gain.setValueAtTime(rnd() < 0.7 ? rr(0.15, 0.4) : 0.02, t + 0.002 + i * 0.022);
    z.gain.linearRampToValueAtTime(0, t + 0.23);
    grains(lp, t + 0.02, 10, 0.28, 0.3, 0.004, 0.014, 2800, 6000, 3, 1);
    const r = gn(d), rf = flt(r, 'lowpass', 170); noi(t, 1.0, rf, bufBrown); ad(r.gain, t + 0.01, 0.55 + 0.25 * p, 0.03, 0.8);
    const th = gn(d), to = osc('sine', 70, t, 0.3, th); sw(to.frequency, t, 80, 38, 0.2); ad(th.gain, t, 0.45, 0.003, 0.22);
  };
  S.clash = (d, t) => {
    const f0 = rr(1500, 2300), lp = flt(d, 'lowpass', 7000);
    const R = [1, 1.48, 2.08, 2.57, 3.31, 4.13], A = [0.3, 0.22, 0.2, 0.13, 0.09, 0.06];
    for (let i = 0; i < 6; i++) { const g = gn(lp); osc(i % 2 ? 'sine' : 'triangle', f0 * R[i] * rr(0.995, 1.005), t, 0.4, g); ad(g.gain, t, A[i], 0.001, rr(0.2, 0.32) / (1 + i * 0.45)); }
    const c = gn(lp), cf = flt(c, 'highpass', 3000); noi(t, 0.03, cf); ad(c.gain, t, 0.35, 0.0005, 0.012);
    const b = gn(lp), bf = flt(b, 'bandpass', 1200, 2.5); noi(t, 0.06, bf); ad(b.gain, t, 0.35, 0.001, 0.035);
  };
  S.slash = (d, t) => {
    const k = rr(0.85, 1.2);
    const s = gn(d), sf = flt(s, 'bandpass', 2600, 1.5); noi(t, 0.08, sf); sw(sf.frequency, t, 1500, 4200, 0.05); ad(s.gain, t, 0.12, 0.02, 0.035);
    const t1 = t + 0.04;
    const c = gn(d), cf = flt(c, 'bandpass', 800 * k, 1.4); noi(t1, 0.14, cf); sw(cf.frequency, t1, 900 * k, 280 * k, 0.08); ad(c.gain, t1, 0.7, 0.002, 0.08);
    const g = gn(d), o = osc('sine', 150 * k, t1, 0.1, g); sw(o.frequency, t1, 160 * k, 75 * k, 0.06); ad(g.gain, t1, 0.5, 0.002, 0.07);
    const b = gn(d), bf = flt(b, 'bandpass', 1700 * k, 9); noi(t1, 0.05, bf); ad(b.gain, t1, 0.25, 0.001, 0.03);
  };
  S.ratSqueal = (d, t) => {
    const k = rr(0.85, 1.2), lp = flt(d, 'lowpass', 4800), bp = flt(lp, 'bandpass', 2700 * k, 2.5);
    const n = rnd() < 0.4 ? 2 : 1;
    for (let i = 0; i < n; i++) {
      const ti = t + i * rr(0.12, 0.16), kk = k * (i ? 1.12 : 1), g = gn(bp), o = osc('sawtooth', 2100 * kk, ti, 0.16, g);
      o.frequency.setValueAtTime(2000 * kk, ti); o.frequency.exponentialRampToValueAtTime(3100 * kk, ti + 0.04); o.frequency.exponentialRampToValueAtTime(1700 * kk, ti + 0.13);
      osc('sine', rr(55, 85), ti, 0.16, gn(o.frequency, 220));
      ad(g.gain, ti, i ? 0.1 : 0.16, 0.008, 0.11);
    }
  };
  S.boneRattle = (d, t) => {
    grains(d, t, 8 + ((rnd() * 4) | 0), 0.38, 0.5, 0.012, 0.04, 600, 1900, 11, 1);
    grains(d, t + 0.02, 4, 0.3, 0.3, 0.02, 0.05, 250, 520, 8, 1);
    const g = gn(d), o = osc('sine', 210, t, 0.08, g); sw(o.frequency, t, 230, 130, 0.05); ad(g.gain, t, 0.3, 0.002, 0.05);
  };
  S.squelch = (d, t, p) => {
    const k = rr(0.8, 1.2) * (1 - 0.3 * p);
    const g = gn(d), f = flt(g, 'lowpass', 500, 7); noi(t, 0.35, f);
    f.frequency.setValueAtTime(320 * k, t); f.frequency.exponentialRampToValueAtTime(1500 * k, t + 0.07); f.frequency.exponentialRampToValueAtTime(260 * k, t + 0.26);
    ad(g.gain, t, 0.5, 0.008, 0.26);
    const b = gn(d), o = osc('sine', 170 * k, t, 0.3, b);
    o.frequency.setValueAtTime(190 * k, t); o.frequency.exponentialRampToValueAtTime(85 * k, t + 0.09); o.frequency.exponentialRampToValueAtTime(230 * k, t + 0.2);
    ad(b.gain, t, 0.4, 0.005, 0.2);
    for (let i = 0; i < 3; i++) {
      const ti = t + 0.1 + i * rr(0.05, 0.09), dg = gn(d), f0 = rr(420, 800) * k, q = osc('sine', f0, ti, 0.06, dg);
      sw(q.frequency, ti, f0, f0 * 1.9, 0.035); ad(dg.gain, ti, 0.12, 0.003, 0.035);
    }
  };
  S.batScreech = (d, t) => {
    const k = rr(0.88, 1.15), lp = flt(d, 'lowpass', 5200), bp = flt(lp, 'bandpass', 3300 * k, 3.5);
    for (let i = 0; i < 2; i++) {
      const ti = t + i * rr(0.06, 0.085), g = gn(bp), o = osc('square', 3600 * k, ti, 0.07, g);
      sw(o.frequency, ti, 3900 * k, 2500 * k, 0.055); ad(g.gain, ti, 0.07, 0.004, 0.05);
    }
    const n = gn(lp), nf = flt(n, 'bandpass', 2400, 1); noi(t, 0.16, nf); ad(n.gain, t, 0.05, 0.01, 0.12);
  };
  S.roar = (d, t, p) => {
    const k = rr(0.92, 1.06) * (1 - 0.15 * p), D = 1.25;
    const env = gn(d), am = gn(env, 0.65);
    osc('sawtooth', rr(22, 28), t, D + 0.3, gn(am.gain, 0.35));
    const f1 = flt(am, 'bandpass', 380, 4), f2 = flt(gn(am, 0.4), 'bandpass', 1050, 6), f3 = flt(gn(am, 0.9), 'lowpass', 170);
    const pre = shape(f1, 3); pre.connect(f2); pre.connect(f3);
    const src = gn(pre, 0.5), base = [80 * k, 81.3 * k, 40 * k];
    const os = [osc('sawtooth', base[0], t, D + 0.2, src), osc('sawtooth', base[1], t, D + 0.2, src), osc('square', base[2], t, D + 0.2, gn(src, 0.5))];
    for (let i = 0; i < 3; i++) {
      const b = base[i], fr = os[i].frequency;
      fr.setValueAtTime(b * 0.85, t); fr.linearRampToValueAtTime(b * 1.3, t + 0.3); fr.linearRampToValueAtTime(b * 1.1, t + 0.7); fr.linearRampToValueAtTime(b * 0.65, t + D);
    }
    f1.frequency.setValueAtTime(330, t); f1.frequency.linearRampToValueAtTime(640, t + 0.35); f1.frequency.linearRampToValueAtTime(420, t + D);
    f2.frequency.setValueAtTime(900, t); f2.frequency.linearRampToValueAtTime(1300, t + 0.35); f2.frequency.linearRampToValueAtTime(950, t + D);
    const n = gn(am, 0.12), nf = flt(n, 'bandpass', 700, 0.9); noi(t, D + 0.2, nf);
    env.gain.setValueAtTime(0.0001, t); env.gain.linearRampToValueAtTime(0.85, t + 0.12); env.gain.linearRampToValueAtTime(0.7, t + 0.7); env.gain.exponentialRampToValueAtTime(0.0001, t + D + 0.15);
  };
  S.bossStep = (d, t, p) => {
    const k = rr(0.9, 1.1) * (1 - 0.2 * p), sh = shape(d, 1.6);
    const g = gn(sh), o = osc('sine', 60 * k, t, 0.5, g); sw(o.frequency, t, 66 * k, 29 * k, 0.26); ad(g.gain, t, 1.0, 0.004, 0.36);
    const n = gn(sh), nf = flt(n, 'lowpass', 150); noi(t, 0.4, nf, bufBrown); ad(n.gain, t, 0.9, 0.004, 0.25);
    const c = gn(d), cf = flt(c, 'bandpass', 900, 0.8); noi(t + 0.015, 0.2, cf); ad(c.gain, t + 0.015, 0.1, 0.004, 0.13);
    grains(d, t + 0.05, 4, 0.25, 0.07, 0.01, 0.03, 700, 2000, 4, 1);
  };
  S.bossDie = (d, t) => {
    const D = 1.5, k = rr(0.95, 1.05);
    const env = gn(d), am = gn(env, 0.7); osc('sawtooth', 19, t, D + 0.3, gn(am.gain, 0.3));
    const f1 = flt(am, 'bandpass', 420, 4), f3 = flt(gn(am, 0.8), 'lowpass', 170);
    const pre = shape(f1, 2.5); pre.connect(f3);
    const src = gn(pre, 0.5), a = osc('sawtooth', 92 * k, t, D + 0.2, src), b = osc('sawtooth', 93.5 * k, t, D + 0.2, src);
    sw(a.frequency, t, 100 * k, 36 * k, D); sw(b.frequency, t, 101.6 * k, 37 * k, D);
    f1.frequency.setValueAtTime(560, t); f1.frequency.exponentialRampToValueAtTime(230, t + D);
    env.gain.setValueAtTime(0.0001, t); env.gain.linearRampToValueAtTime(0.8, t + 0.1); env.gain.linearRampToValueAtTime(0.5, t + D * 0.8); env.gain.exponentialRampToValueAtTime(0.0001, t + D + 0.2);
    const tc = t + 1.15, sh = shape(d, 2);
    const g = gn(sh), o = osc('sine', 75, tc, 0.9, g); sw(o.frequency, tc, 80, 24, 0.5); ad(g.gain, tc, 1.0, 0.004, 0.7);
    const n = gn(sh), nf = flt(n, 'lowpass', 1800, 0.7); noi(tc, 0.9, nf); sw(nf.frequency, tc, 2200, 120, 0.6); ad(n.gain, tc, 0.75, 0.003, 0.6);
    grains(d, tc + 0.1, 16, 1.1, 0.28, 0.02, 0.07, 300, 1800, 5, 1);
    const r = gn(d), rf = flt(r, 'lowpass', 140); noi(tc, 1.4, rf, bufBrown); ad(r.gain, tc, 0.6, 0.1, 1.2);
  };
  S.coin = (d, t, p) => {
    const f = 1560 * Math.pow(2, (p * 5 + rr(-0.4, 0.4)) / 12), lp = flt(d, 'lowpass', 6500);
    const g = gn(lp); osc('sine', f, t, 0.15, g); ad(g.gain, t, 0.2, 0.002, 0.09);
    const g2 = gn(lp); osc('sine', f * 2.42, t, 0.1, g2); ad(g2.gain, t, 0.06, 0.001, 0.05);
    ding(lp, t + 0.055, f * 1.498, 0.2);
    const c = gn(lp), cf = flt(c, 'highpass', 3500); noi(t, 0.02, cf); ad(c.gain, t, 0.06, 0.0005, 0.008);
  };
  S.hammer = (d, t, p) => {
    const k = rr(0.82, 1.22) * (1 + 0.3 * (p - 0.5));
    const n = gn(d), nf = flt(n, 'bandpass', 760 * k, 9); noi(t, 0.07, nf); ad(n.gain, t, 1.0, 0.001, 0.035);
    const g = gn(d), o = osc('sine', 200 * k, t, 0.08, g); sw(o.frequency, t, 215 * k, 140 * k, 0.05); ad(g.gain, t, 0.45, 0.001, 0.05);
    const m = gn(d); osc('sine', 2900 * k, t, 0.06, m); ad(m.gain, t, 0.045, 0.001, 0.035);
    const c = gn(d), cf = flt(c, 'highpass', 2200); noi(t, 0.02, cf); ad(c.gain, t, 0.12, 0.0005, 0.008);
  };
  S.buildDone = (d, t) => {
    const g = gn(d), o = osc('sine', 125, t, 0.25, g); sw(o.frequency, t, 130, 58, 0.14); ad(g.gain, t, 0.8, 0.003, 0.18);
    const n = gn(d), nf = flt(n, 'lowpass', 600); noi(t, 0.15, nf); ad(n.gain, t, 0.5, 0.002, 0.09);
    whoomp(d, t + 0.1, 0.5, 0.5);
    grains(d, t + 0.2, 7, 0.5, 0.12, 0.004, 0.02, 1800, 5000, 3, 1);
  };
  S.sell = (d, t) => {
    grains(d, t, 9, 0.42, 0.7, 0.03, 0.07, 280, 900, 6, 1);
    const g = gn(d), o = osc('sine', 110, t + 0.08, 0.25, g); sw(o.frequency, t + 0.08, 120, 55, 0.15); ad(g.gain, t + 0.08, 0.6, 0.004, 0.18);
    const lp = flt(d, 'lowpass', 6500);
    for (let i = 0; i < 3; i++) ding(lp, t + 0.26 + i * 0.085, 1500 * Math.pow(2, (i * 2) / 12), 0.16);
  };
  S.horn = (d, t) => {
    const f = 146.83 * rr(0.985, 1.015);
    const os = hornNote(d, t, f, 1.5, 0.5, 1);
    for (let i = 0; i < os.length; i++) { const fr = os[i][0].frequency, b = os[i][1]; fr.setValueAtTime(b, t + 0.52); fr.exponentialRampToValueAtTime(b * 1.4983, t + 0.6); }
  };
  S.hornBoss = (d, t) => {
    const f = 73.42 * rr(0.99, 1.01);
    hornNote(d, t, f, 1.25, 0.55, 0.8);
    hornNote(d, t + 1.45, f * 0.7937, 1.9, 0.6, 0.85);
    const r = gn(d), rf = flt(r, 'lowpass', 110); noi(t + 1.45, 2.2, rf, bufBrown); ad(r.gain, t + 1.45, 0.35, 0.6, 1.5);
  };
  S.leak = (d, t) => {
    const f = 196 * rr(0.97, 1.03), lp = flt(d, 'lowpass', 1900);
    const R = [0.5, 1, 1.19, 1.56, 2, 2.51], A = [0.35, 0.5, 0.3, 0.2, 0.14, 0.08], D = [1.3, 1.1, 0.8, 0.6, 0.45, 0.3];
    for (let i = 0; i < 6; i++) { const g = gn(lp); osc('sine', f * R[i], t, D[i] + 0.1, g); ad(g.gain, t, A[i] * 0.6, 0.006, D[i]); }
    const th = gn(d), tf = flt(th, 'lowpass', 300); noi(t, 0.12, tf); ad(th.gain, t, 0.4, 0.003, 0.08);
    const fl = gn(d), am = gn(fl, 0.5), ff = flt(am, 'bandpass', 520, 0.8); noi(t, 0.75, ff); osc('sine', rr(15, 21), t, 0.75, gn(am.gain, 0.5));
    sw(ff.frequency, t, 900, 260, 0.6); ad(fl.gain, t + 0.02, 0.4, 0.06, 0.55);
  };
  S.footmanDie = (d, t) => {
    const k = rr(0.9, 1.1);
    const g = gn(d), o = osc('sine', 115 * k, t, 0.25, g); sw(o.frequency, t, 120 * k, 50 * k, 0.14); ad(g.gain, t, 0.75, 0.003, 0.17);
    const n = gn(d), nf = flt(n, 'lowpass', 420); noi(t, 0.2, nf); ad(n.gain, t, 0.5, 0.003, 0.12);
    grains(d, t + 0.04, 6, 0.36, 0.22, 0.02, 0.06, 1700, 3600, 10, 1);
  };
  S.uiHover = (d, t) => {
    const g = gn(d); osc('sine', rr(1250, 1400), t, 0.05, g); ad(g.gain, t, 0.07, 0.002, 0.03);
    const c = gn(d), cf = flt(c, 'bandpass', 3000, 2); noi(t, 0.02, cf); ad(c.gain, t, 0.05, 0.0005, 0.008);
  };
  S.uiClick = (d, t) => {
    const g = gn(d), o = osc('triangle', 900, t, 0.09, g); sw(o.frequency, t, 880, 1320, 0.035); ad(g.gain, t, 0.18, 0.002, 0.06);
    const w = gn(d); osc('sine', 300, t, 0.06, w); ad(w.gain, t, 0.15, 0.001, 0.035);
    const c = gn(d), cf = flt(c, 'bandpass', 2300, 1.5); noi(t, 0.03, cf); ad(c.gain, t, 0.2, 0.0005, 0.012);
  };
  S.uiDeny = (d, t) => {
    const lp = flt(d, 'lowpass', 700);
    for (let i = 0; i < 2; i++) {
      const ti = t + i * 0.11, g = gn(lp); osc('triangle', i ? 128 : 158, ti, 0.1, g); osc('square', i ? 64 : 79, ti, 0.1, gn(g, 0.3));
      g.gain.setValueAtTime(0.0001, ti); g.gain.linearRampToValueAtTime(0.3, ti + 0.008); g.gain.setValueAtTime(0.3, ti + 0.06); g.gain.linearRampToValueAtTime(0.0001, ti + 0.085);
    }
  };
  S.crumble = (d, t) => {
    const D = 3.0;
    const r = gn(d), rf = flt(r, 'lowpass', 130, 0.6); noi(t, D + 0.4, rf, bufBrown); sw(rf.frequency, t, 170, 60, D);
    r.gain.setValueAtTime(0.0001, t); r.gain.linearRampToValueAtTime(1.0, t + 0.35); r.gain.linearRampToValueAtTime(0.7, t + D * 0.6); r.gain.exponentialRampToValueAtTime(0.0001, t + D + 0.3);
    const s = gn(d), o = osc('sine', 44, t, D, s); sw(o.frequency, t, 48, 30, D); ad(s.gain, t, 0.5, 0.4, D - 0.4);
    grains(d, t + 0.1, 26, D - 0.3, 0.5, 0.05, 0.2, 180, 700, 3, 0);
    grains(d, t + 0.2, 16, D - 0.5, 0.2, 0.01, 0.04, 800, 2600, 5, 0);
  };
  S.rise = (d, t) => {
    const D = 3.0;
    const r = gn(d), rf = flt(r, 'lowpass', 70, 0.7); noi(t, D + 0.5, rf, bufBrown); sw(rf.frequency, t, 55, 240, D * 0.9);
    r.gain.setValueAtTime(0.0001, t); r.gain.exponentialRampToValueAtTime(0.9, t + D * 0.85); r.gain.exponentialRampToValueAtTime(0.0001, t + D + 0.35);
    const s = gn(d), o = osc('sine', 32, t, D + 0.2, s); sw(o.frequency, t, 30, 62, D * 0.9);
    s.gain.setValueAtTime(0.0001, t); s.gain.exponentialRampToValueAtTime(0.45, t + D * 0.85); s.gain.exponentialRampToValueAtTime(0.0001, t + D + 0.2);
    grains(d, t + 0.5, 14, D - 0.5, 0.55, 0.05, 0.12, 240, 720, 8, 2);
    const tf = t + D - 0.05, g = gn(d), o2 = osc('sine', 90, tf, 0.5, g); sw(o2.frequency, tf, 95, 42, 0.25); ad(g.gain, tf, 0.9, 0.004, 0.4);
    const n = gn(d), nf = flt(n, 'lowpass', 500); noi(tf, 0.3, nf); ad(n.gain, tf, 0.5, 0.003, 0.2);
  };
  S.beaconOut = (d, t) => {
    const w = gn(d), am = gn(w, 0.7), wf = flt(am, 'bandpass', 2400, 1.4); noi(t, 2.0, wf); sw(wf.frequency, t, 2600, 110, 1.7);
    osc('sine', 13, t, 2.0, gn(am.gain, 0.3));
    w.gain.setValueAtTime(0.0001, t); w.gain.linearRampToValueAtTime(0.7, t + 0.25); w.gain.exponentialRampToValueAtTime(0.0001, t + 1.9);
    const lw = gn(d), lf = flt(lw, 'lowpass', 400); noi(t, 1.6, lf, bufBrown); sw(lf.frequency, t, 500, 70, 1.4); ad(lw.gain, t, 0.6, 0.2, 1.3);
    const td = t + 0.7, dr = gn(d), dl = flt(dr, 'lowpass', 500);
    osc('sine', 55, td, 2.8, gn(dl, 0.6)); osc('sine', 82.6, td, 2.8, gn(dl, 0.35)); osc('triangle', 110.7, td, 2.8, gn(dl, 0.18)); osc('sine', 164.2, td, 2.8, gn(dl, 0.1));
    dr.gain.setValueAtTime(0.0001, td); dr.gain.linearRampToValueAtTime(0.5, td + 1.0); dr.gain.exponentialRampToValueAtTime(0.0001, td + 2.7);
    const a = gn(d), af = flt(a, 'bandpass', 3200, 0.7); noi(td, 2.6, af, bufPink);
    a.gain.setValueAtTime(0.0001, td); a.gain.linearRampToValueAtTime(0.06, td + 1.0); a.gain.exponentialRampToValueAtTime(0.0001, td + 2.6);
  };
  S.ignite = (d, t, p) => {
    whoomp(d, t, 0.75, 0.7 + 0.3 * p);
    grains(d, t + 0.12, 12, 0.9, 0.16, 0.004, 0.02, 1800, 5200, 3, 1);
    const r = gn(d), rf = flt(r, 'bandpass', 420, 0.7); noi(t + 0.1, 1.1, rf); ad(r.gain, t + 0.1, 0.18, 0.15, 0.85);
  };
  S.splash = (d, t) => {
    const k = rr(0.85, 1.15);
    const g = gn(d), f = flt(g, 'bandpass', 1300 * k, 0.8); noi(t, 0.4, f); sw(f.frequency, t, 900 * k, 2200 * k, 0.12); ad(g.gain, t, 0.45, 0.012, 0.28);
    const b = gn(d), o = osc('sine', 300 * k, t, 0.1, b); sw(o.frequency, t, 320 * k, 110 * k, 0.07); ad(b.gain, t, 0.4, 0.003, 0.07);
    grains(d, t + 0.08, 5, 0.32, 0.12, 0.006, 0.02, 2000, 4200, 6, 1);
  };

  const DEF = {
    bow: [S.bow, 0.05, 0.18, 1, 0.3, 0.55],
    arrowHit: [S.arrowHit, 0.045, 0.12, 0, 0.15, 0.5],
    cannon: [S.cannon, 0.09, 0.45, 2, 1.6, 0.9],
    explode: [S.explode, 0.08, 0.5, 2, 1.5, 0.85],
    charge: [S.charge, 0.12, 0.3, 0, 0.6, 0.6],
    zap: [S.zap, 0.09, 0.45, 1, 1.1, 0.7],
    clash: [S.clash, 0.06, 0.25, 1, 0.4, 0.55],
    slash: [S.slash, 0.06, 0.15, 1, 0.2, 0.55],
    ratSqueal: [S.ratSqueal, 0.09, 0.2, 0, 0.3, 0.5],
    boneRattle: [S.boneRattle, 0.07, 0.2, 1, 0.45, 0.6],
    squelch: [S.squelch, 0.08, 0.2, 1, 0.45, 0.6],
    batScreech: [S.batScreech, 0.09, 0.3, 0, 0.2, 0.5],
    roar: [S.roar, 0.6, 0.5, 3, 1.5, 0.85],
    bossStep: [S.bossStep, 0.12, 0.35, 2, 0.6, 0.9],
    bossDie: [S.bossDie, 1.0, 0.5, 3, 2.6, 0.9],
    coin: [S.coin, 0.035, 0.15, 0, 0.35, 0.5],
    hammer: [S.hammer, 0.05, 0.2, 0, 0.12, 0.5],
    buildDone: [S.buildDone, 0.12, 0.3, 1, 0.8, 0.65],
    sell: [S.sell, 0.15, 0.25, 1, 0.8, 0.6],
    horn: [S.horn, 1.0, 0.6, 3, 2.2, 0.75],
    hornBoss: [S.hornBoss, 1.5, 0.65, 3, 4.0, 0.8],
    leak: [S.leak, 0.15, 0.45, 2, 1.4, 0.7],
    footmanDie: [S.footmanDie, 0.09, 0.25, 1, 0.5, 0.6],
    uiHover: [S.uiHover, 0.04, 0, 2, 0.06, 0.6],
    uiClick: [S.uiClick, 0.04, 0.05, 3, 0.1, 0.7],
    uiDeny: [S.uiDeny, 0.1, 0.05, 3, 0.25, 0.7],
    crumble: [S.crumble, 1.0, 0.5, 3, 3.4, 0.9],
    rise: [S.rise, 1.0, 0.5, 3, 3.5, 0.85],
    beaconOut: [S.beaconOut, 1.5, 0.6, 3, 3.6, 0.85],
    ignite: [S.ignite, 0.15, 0.35, 2, 1.2, 0.7],
    splash: [S.splash, 0.09, 0.3, 0, 0.5, 0.5],
  };
  const CAP = [16, 22, 28, 34];

  function play(name, pan, gain, p) {
    if (!api.ready) return;
    const df = DEF[name];
    if (!df) return;
    const g = gain === undefined ? 1 : +gain;
    if (!(g > 0.003)) return;
    const now = ctx.currentTime;
    if (now - (last[name] === undefined ? -9 : last[name]) < df[1]) return;
    let c = 0;
    for (let i = ends.length - 1; i >= 0; i--) { if (ends[i] <= now) { ends[i] = ends[ends.length - 1]; ends.pop(); } else c++; }
    if (c >= CAP[df[3]]) return;
    last[name] = now;
    const t = now + 0.006 + rnd() * 0.014;
    const v = voice(+pan || 0, cl(g, 0, 1.5) * df[5], df[2], nSfx);
    V = v;
    try { df[0](v.out, t, cl(+p || 0, 0, 1)); } catch (e) {}
    finishVoice(v);
    ends.push(t + df[4]);
  }

  function startBeds() {
    bed.windG = gn(nAmb, 0); bed.windG.connect(gn(effectsReverb, 0.12));
    bed.gustG = gn(bed.windG, 0.7);
    for (let i = 0; i < 2; i++) { const lf = flt(flt(panNode(i ? 0.55 : -0.55, bed.gustG), 'highpass', 110, 0.5), 'lowpass', 420, 0.4); loopSrc(bufPink, gn(lf, 2.6), 0.8 + i * 0.13); bed.windLP.push(lf); }
    bed.whG = gn(bed.gustG, 0); bed.whF = flt(bed.whG, 'bandpass', 800, 7); loopSrc(bufPink, gn(bed.whF, 3), 1.0);
    bed.fireG = gn(nAmb, 0);
    const hiss = flt(flt(gn(bed.fireG, 0.1), 'lowpass', 4500), 'highpass', 900); loopSrc(bufWhite, hiss, 1.0);
    const roarG = gn(bed.fireG, 0.32), roarF = flt(flt(roarG, 'highpass', 75, 0.5), 'lowpass', 280, 0.5); loopSrc(bufBrown, roarF, 1.0);
    loopOsc('sine', 6.7, gn(roarG.gain, 0.1)); loopOsc('sine', 2.3, gn(roarG.gain, 0.07));
    bed.popBus = gn(bed.fireG, 2.0); bed.popBus.connect(gn(effectsReverb, 0.1));
    bed.droneG = gn(nMusic, 0); bed.droneG.connect(gn(musicReverb, 0.3));
    bed.droneLP = flt(bed.droneG, 'lowpass', 300, 0.6);
    const dv = gn(null, 4); loopOsc('sine', 4.9, dv);
    [[73.42, -5, 0.5], [73.42, 6, 0.5], [36.71, 0, 0.3], [110.0, 3, 0.12]].forEach((a) => { const o = loopOsc('sawtooth', a[0], gn(bed.droneLP, a[2])); o.detune.value = a[1]; dv.connect(o.detune); });
  }
  function pop() {
    const t = ctx.currentTime + rnd() * 0.08, big = rnd() < 0.12;
    const g = gn(null, 0), f = flt(g, 'bandpass', big ? rr(500, 1100) : rr(1400, 5200), rr(1.5, 6));
    const out = panNode(rr(-0.7, 0.7), bed.popBus); g.connect(out);
    const s = ctx.createBufferSource(); s.buffer = bufWhite; s.connect(f);
    const dur = big ? rr(0.025, 0.05) : rr(0.004, 0.018);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(big ? 0.5 : rr(0.12, 0.4), t + 0.0008); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.start(t, rnd() * 1.8); s.stop(t + dur + 0.02);
    s.onended = () => { try { g.disconnect(); out.disconnect(); } catch (e) {} };
  }
  function setAmbience(fire, wind, tension) {
    tgt.fire = cl(+fire || 0, 0, 1); tgt.wind = cl(+wind || 0, 0, 1); tgt.tension = cl(+tension || 0, 0, 1);
  }

  const CH = [
    { n: [38, 45, 50, 53, 57], m: [62, 65, 69, 72, 74, 76], to: [1, 2, 4, 3] },
    { n: [34, 41, 50, 53, 58], m: [62, 65, 70, 74, 69], to: [2, 0, 4] },
    { n: [31, 43, 46, 50, 55], m: [62, 67, 70, 74, 69], to: [0, 3, 1] },
    { n: [33, 40, 45, 48, 52], m: [64, 69, 72, 76, 67], to: [0, 1] },
    { n: [29, 41, 45, 48, 53], m: [60, 65, 69, 72, 77, 67], to: [2, 0, 1] },
  ];
  function padChord(t, c, dur) {
    const v = voice(0, 1, 0.5, nMusic); V = v;
    const env = gn(v.out), hp = flt(env, 'highpass', 50), sides = [], open = rr(560, 700);
    for (let s = 0; s < 2; s++) {
      const l = flt(panNode(s ? 0.4 : -0.4, hp), 'lowpass', 380, 0.5);
      l.frequency.setValueAtTime(380, t); l.frequency.linearRampToValueAtTime(open, t + dur * 0.5); l.frequency.linearRampToValueAtTime(400, t + dur + 4);
      sides.push(l);
    }
    const vib = gn(null, rr(2.5, 4)); osc('sine', rr(4.4, 5.2), t, dur + 7, vib);
    for (let i = 0; i < c.n.length; i++) {
      const f = mtof(c.n[i]);
      for (let s = 0; s < 2; s++) { const o = osc('sawtooth', f, t, dur + 7, gn(sides[s], i === 0 ? 0.05 : 0.036)); o.detune.value = (s ? 1 : -1) * rr(4, 8); vib.connect(o.detune); }
    }
    env.gain.setValueAtTime(0.0001, t); env.gain.linearRampToValueAtTime(1, t + 3.5); env.gain.setTargetAtTime(0.0001, t + dur, 1.3);
    finishVoice(v);
  }
  function pianoNote(t, m, vel) {
    const f = mtof(m), v = voice(rr(-0.3, 0.3), 1, 0.8, nMusic); V = v;
    const lp = flt(v.out, 'lowpass', 2200, 0.4);
    lp.frequency.setValueAtTime(Math.min(3200, f * 5), t); lp.frequency.exponentialRampToValueAtTime(Math.max(300, f * 1.3), t + 2.2);
    const dec = 3.6 * Math.pow(440 / f, 0.35), H = [[1, 1, 1], [2.002, 0.3, 0.55], [3.006, 0.1, 0.35], [4.012, 0.04, 0.22]];
    for (let i = 0; i < H.length; i++) { const h = H[i], g = gn(lp); osc('sine', f * h[0], t, dec * h[2] + 0.1, g); ad(g.gain, t, vel * 0.11 * h[1], 0.007, dec * h[2]); }
    const tg = gn(lp); osc('triangle', f, t, dec * 0.5, tg); ad(tg.gain, t, vel * 0.03, 0.006, dec * 0.4);
    const n = gn(v.out), nf = flt(n, 'lowpass', 900); noi(t, 0.05, nf); ad(n.gain, t, vel * 0.03, 0.002, 0.03);
    finishVoice(v);
  }
  function timp(t, vel) {
    const v = voice(rr(-0.15, 0.15), 1, 0.6, nMusic); V = v;
    const g = gn(v.out), o = osc('sine', 73.4, t, 1.3, g); sw(o.frequency, t, 80, 72.5, 0.08); ad(g.gain, t, vel, 0.006, 1.1);
    const g2 = gn(v.out); osc('sine', 110.4, t, 0.7, g2); ad(g2.gain, t, vel * 0.35, 0.005, 0.5);
    const g3 = gn(v.out); osc('sine', 147.5, t, 0.4, g3); ad(g3.gain, t, vel * 0.15, 0.004, 0.3);
    const n = gn(v.out), nf = flt(n, 'lowpass', 200); noi(t, 0.1, nf); ad(n.gain, t, vel * 0.6, 0.003, 0.06);
    finishVoice(v);
  }
  function pickNote(c) {
    let m = c.m[(rnd() * c.m.length) | 0];
    if (m === mus.lastNote) m = c.m[(c.m.indexOf(m) + 1) % c.m.length];
    mus.lastNote = m; return m;
  }
  function musicTick(now) {
    if (now > mus.nextChord - 0.3) {
      const t = Math.max(mus.nextChord, now + 0.05), c = CH[mus.chord], dur = rr(11, 15);
      padChord(t, c, dur);
      if (rnd() < 0.75) {
        const t1 = t + rr(3, 6.5); pianoNote(t1, pickNote(c), rr(0.6, 1));
        if (rnd() < 0.35) pianoNote(t1 + rr(2.4, 4.2), pickNote(c), rr(0.45, 0.8));
      }
      mus.nextChord = t + dur - 1.0;
      mus.chord = c.to[(rnd() * c.to.length) | 0];
    }
    if (cur.tension > 0.12) {
      if (mus.timpAt < now - 1) mus.timpAt = now + 0.4;
      if (now > mus.timpAt - 0.2) {
        const t = Math.max(mus.timpAt, now + 0.03), vel = 0.22 * cur.tension;
        timp(t, vel * (mus.timpN % 4 === 0 ? 1 : 0.7));
        if (mus.timpN % 4 === 3) timp(t + 1.8, vel * 0.45);
        mus.timpN++; mus.timpAt = t + 2.4;
      }
    }
  }

  function sync() { api.ready = !!ctx && ctx.state === 'running'; }
  function build() {
    sr = ctx.sampleRate;
    const lim = ctx.createDynamicsCompressor();
    lim.threshold.value = -8; lim.knee.value = 4; lim.ratio.value = 16; lim.attack.value = 0.002; lim.release.value = 0.18;
    lim.connect(ctx.destination);
    const sh = (dest, type, f, g, q) => { const b = flt(dest, type, f, q); b.gain.value = g; return b; };
    nMaster = gn(sh(sh(sh(flt(flt(lim, 'highpass', 32, 0.7), 'highpass', 32, 0.7), 'highshelf', 3000, 6), 'peaking', 1200, 3, 0.7), 'lowshelf', 180, -10), 0); nMaster.gain.setValueAtTime(0.0001, ctx.currentTime); nMaster.gain.linearRampToValueAtTime(0.5, ctx.currentTime + 0.6);
    nMute = gn(nMaster, api.muted ? 0 : 1);
    musicVolume = gn(nMute, api.musicVolume);
    effectsVolume = gn(nMute, api.effectsVolume);
    nSfx = gn(effectsVolume, 1);
    nAmb = gn(effectsVolume, 0.9);
    nMusic = gn(musicVolume, 0.5);
    makeBuffers();
    const impulse = makeImpulse();
    function makeReverb(volume) {
      const conv = ctx.createConvolver();
      conv.buffer = impulse;
      conv.connect(gn(volume, 0.5));
      return flt(conv, 'highpass', 120);
    }
    effectsReverb = makeReverb(effectsVolume);
    musicReverb = makeReverb(musicVolume);
    startBeds();
    mus.nextChord = ctx.currentTime + 1.5; mus.chord = 0;
  }
  function unlock() {
    if (!ctx) {
      const AC = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
      if (!AC) return false;
      try { ctx = new AC(); build(); ctx.onstatechange = sync; }
      catch (e) { try { if (ctx && ctx.close) ctx.close(); } catch (e2) {} ctx = null; api.ready = false; return false; }
    }
    if (ctx.state !== 'running' && ctx.resume) { const pr = ctx.resume(); if (pr && pr.then) pr.then(sync, () => {}); }
    sync();
    return api.ready;
  }
  let pausedByPage = false;
  function setPaused(b) {
    if (!ctx) return;
    if (b && ctx.state === 'running') { pausedByPage = true; if (ctx.suspend) ctx.suspend(); }
    else if (!b && pausedByPage) { pausedByPage = false; if (ctx.resume) { const pr = ctx.resume(); if (pr && pr.then) pr.then(sync, () => {}); } }
  }
  function setVolume(channel, value) {
    if (!Number.isFinite(value)) return;
    const volume = cl(value, 0, 1);
    const isMusic = channel === 'music';
    const key = isMusic ? 'musicVolume' : 'effectsVolume';
    const node = isMusic ? musicVolume : effectsVolume;
    api[key] = volume;
    if (ctx && node) node.gain.setTargetAtTime(volume, ctx.currentTime, 0.04);
  }
  function setMuted(b) {
    api.muted = !!b;
    if (ctx && nMute) nMute.gain.setTargetAtTime(api.muted ? 0 : 1, ctx.currentTime, 0.06);
  }
  function setP(key, param, v, now) { if (Math.abs(v - app[key]) > 0.004) { app[key] = v; param.setTargetAtTime(v, now, 0.12); } }
  function update(dt) {
    if (!ctx) return;
    sync();
    if (!api.ready) return;
    dt = cl(+dt || 0.016, 0, 0.1);
    const now = ctx.currentTime, k = 1 - Math.exp(-dt * 2.5);
    cur.fire += (tgt.fire - cur.fire) * k; cur.wind += (tgt.wind - cur.wind) * k; cur.tension += (tgt.tension - cur.tension) * k;
    setP('fire', bed.fireG.gain, cur.fire, now);
    setP('wind', bed.windG.gain, cur.wind, now);
    if (Math.abs(cur.tension - app.tension) > 0.004) {
      app.tension = cur.tension;
      bed.droneG.gain.setTargetAtTime(cur.tension * 0.1, now, 0.3);
      bed.droneLP.frequency.setTargetAtTime(280 + 220 * cur.tension, now, 0.3);
      nMusic.gain.setTargetAtTime(0.5 + 0.15 * cur.tension, now, 0.3);
    }
    bed.timer -= dt;
    if (bed.timer <= 0) {
      bed.timer = rr(2, 5);
      const tc = rr(1.2, 3), f = rr(200, 520) * (0.7 + 0.6 * cur.wind);
      for (let i = 0; i < bed.windLP.length; i++) bed.windLP[i].frequency.setTargetAtTime(f * rr(0.85, 1.15), now, tc);
      bed.gustG.gain.setTargetAtTime(rr(0.45, 1.0), now, tc);
      const w = rnd(); bed.whG.gain.setTargetAtTime(w * w * 0.3, now, tc); bed.whF.frequency.setTargetAtTime(rr(600, 1100), now, tc);
    }
    if (cur.fire > 0.02) {
      bed.popAcc += dt * (1.5 + 13 * cur.fire);
      let n = 0;
      while (bed.popAcc >= 1 && n++ < 4) { bed.popAcc -= rr(0.5, 1.5); pop(); }
      if (bed.popAcc > 4) bed.popAcc = 0;
    }
    musicTick(now);
  }

  return api;
})();


const CAM = { yaw: PI / 4, elev: 38 * PI / 180, dist: 90, x: 0, y: 0, z: 0, zoom: 1, fx: 0, fz: 0, sx: 0, sz: 0, man: false, mx: 0, mz: 0, mzoom: 1, base: 27, aspect: 1.6, za: null };
const _cr = new THREE.Vector3(), _cu = new THREE.Vector3(), _cd = new THREE.Vector3(), _ct = new THREE.Vector3();
function applyCamera() {
  const cam = R.cam, e = CAM.elev, sy = Math.sin(CAM.yaw), cy = Math.cos(CAM.yaw);
  _cd.set(Math.cos(e) * sy, Math.sin(e), Math.cos(e) * cy); _cr.set(cy, 0, -sy); _cu.set(-Math.sin(e) * sy, Math.cos(e), -Math.sin(e) * cy);
  const aspect = R.dw / R.dh, base = Math.max(R.viewH, lerp(R.fitTall, R.fitW, smooth(.62, 1.15, aspect)) / aspect) * MAP_SCALE * (G.B.half / BH), vh = base / CAM.zoom;
  CAM.base = base; CAM.aspect = aspect;
  R.px = vh / R.ih; R.viewW = vh * aspect; R.dofScale = base / R.viewH / CAM.zoom;
  _ct.set(CAM.x, CAM.y, CAM.z).addScaledVector(_cr, FX.shakeX).addScaledVector(_cu, FX.shakeY - R.shiftY + (R.hudTop || 0) / R.dh * vh * .5);
  const u = _ct.dot(_cr), v = _ct.dot(_cu), us = Math.round(u / R.px) * R.px, vs = Math.round(v / R.px) * R.px;
  R.sub.set((u - us) / R.px, (v - vs) / R.px);
  R.ditherOfs.set(((Math.round(us / R.px) % 8) + 8) % 8, ((Math.round(vs / R.px) % 8) + 8) % 8);
  _ct.addScaledVector(_cr, us - u).addScaledVector(_cu, vs - v);
  cam.left = -vh * aspect / 2; cam.right = vh * aspect / 2; cam.top = vh / 2; cam.bottom = -vh / 2; cam.near = 1; cam.far = 210;
  cam.position.copy(_ct).addScaledVector(_cd, CAM.dist); cam.up.set(0, 1, 0); cam.lookAt(_ct);
  cam.updateProjectionMatrix(); cam.updateMatrixWorld(true);
  R.focusZ = CAM.dist;
  R.dofD = (G.B.half - _ct.x) * _cd.x - _ct.y * _cd.y + (G.B.halfZ - _ct.z) * _cd.z;
}
function duelFitZoom(B) {
  const sy = Math.abs(Math.sin(CAM.yaw)), cy = Math.abs(Math.cos(CAM.yaw));
  const width = 2 * (B.half * cy + B.halfZ * sy);
  const height = 2 * (B.half * sy + B.halfZ * cy) * Math.sin(CAM.elev);
  return Math.min(.96, CAM.base * CAM.aspect * .94 / width, CAM.base * .78 / height);
}
function updateCamera(dt) {
  const B = G.B; let wx = 0, wz = 0, ws = 7, boss = false;
  if (G.phase === 'play' || G.phase === 'defeat') {
    for (const m of G.mons) {
      if (m.dead || (!m.vis && !m.fly)) continue;
      let w = 1 + 2.5 * m.prog; if (m.foe) w *= 2.4; if (m.flash > 0) w *= 1.5; if (m.def.boss) { w *= 16; boss = true; }
      wx += m.x * w; wz += m.z * w; ws += w;
    }
    for (const t of G.towers) if (t.recent > 5) { const w = Math.min(4, t.recent / 20); wx += t.x * w; wz += t.z * w; ws += w; }
  }
  let tx = wx / ws, tz = wz / ws; const l = Math.hypot(tx, tz), lim = lerp(10.5, 6.5, smooth(.62, 1.15, CAM.aspect)) * MAP_SCALE; if (l > lim) { tx *= lim / l; tz *= lim / l; }
  const away = G.phase === 'clear' || G.phase === 'crumble' || G.phase === 'rise';
  const fall = G.phase === 'defeat' && B.bio.song && !B.bio.duel;
  if (away) { tx = 0; tz = 0; }
  if (fall) {
    const target = B.objectiveDamage || B.gate;
    tx = target.x * .93;
    tz = target.z * .93;
  }
  CAM.fx = damp(CAM.fx, tx, fall ? 3.4 : .9, dt); CAM.fz = damp(CAM.fz, tz, fall ? 3.4 : .9, dt);
  CAM.sx = damp(CAM.sx, CAM.fx, fall ? 3 : .8, dt); CAM.sz = damp(CAM.sz, CAM.fz, fall ? 3 : .8, dt);
  if (away) { CAM.man = false; CAM.za = null; }
  if (CAM.za) { const a = CAM.za, z0 = CAM.man ? CAM.mzoom : CAM.zoom, r = a.to / z0; camZoomAt(Math.pow(r, 1 - Math.exp(-dt * (a.rate || 9))), a.px, a.py); if (Math.abs(Math.log(a.to / CAM.mzoom)) < .012 || Math.abs(CAM.mzoom - z0) < 1e-5) CAM.za = null; }
  if (CAM.man) { CAM.x = CAM.sx = CAM.mx; CAM.z = CAM.sz = CAM.mz; CAM.zoom = CAM.mzoom; }
  else {
    CAM.x = CAM.sx; CAM.z = CAM.sz;
    const zt = B.bio.duel ? duelFitZoom(B) : away ? .62 : (G.phase === 'defeat' ? 1.16 : (boss ? 1.14 : 1));
    CAM.zoom = damp(CAM.zoom, zt, zt < CAM.zoom ? 1.1 : .7, dt);
  }
  CAM.y = damp(CAM.y, away ? -2.2 : .4, 1, dt);
  const lk = window.__cw && window.__cw.lock; if (lk) { CAM.x = lk[0]; CAM.z = lk[1]; CAM.zoom = lk[2] || 1; }
}

function camGrab() { if (!CAM.man) { CAM.man = true; CAM.mx = CAM.x; CAM.mz = CAM.z; CAM.mzoom = CAM.zoom; } }
function camZoomMin() { return G.B.bio.duel ? duelFitZoom(G.B) : Math.min(1, CAM.base * CAM.aspect / (56 * MAP_SCALE * G.B.half / BH), CAM.base / (46 * MAP_SCALE * G.B.half / BH)); }
function camPan(dx, dy) {
  if (G.phase === 'crumble' || G.phase === 'rise' || G.phase === 'clear') return;
  camGrab(); const upp = CAM.base * CAM.aspect / CAM.mzoom / R.dw, se = Math.sin(CAM.elev), sy = Math.sin(CAM.yaw), cy = Math.cos(CAM.yaw), du = dx * upp, dv = -dy * upp;
  CAM.mx = clamp(CAM.mx - cy * du + sy * dv / se, 1 - G.B.half, G.B.half - 1); CAM.mz = clamp(CAM.mz + sy * du + cy * dv / se, 1 - G.B.halfZ, G.B.halfZ - 1);
}
function camZoomAt(f, px, py) {
  if (G.phase === 'crumble' || G.phase === 'rise' || G.phase === 'clear') return;
  camGrab(); const z0 = CAM.mzoom, z1 = clamp(z0 * f, camZoomMin(), 3), k = 1 - z0 / z1, upp = CAM.base * CAM.aspect / z0 / R.dw;
  const a = (px - R.dw / 2) * upp * k, b = -(py - R.dh / 2) * upp * k / Math.sin(CAM.elev), sy = Math.sin(CAM.yaw), cy = Math.cos(CAM.yaw);
  CAM.mx = clamp(CAM.mx + cy * a - sy * b, 1 - G.B.half, G.B.half - 1); CAM.mz = clamp(CAM.mz - sy * a - cy * b, 1 - G.B.halfZ, G.B.halfZ - 1); CAM.mzoom = z1;
}
function camReset() { CAM.man = false; CAM.za = null; }
function camZoomTo(z, px, py, rate) { CAM.za = { to: clamp(z, camZoomMin(), 3), px: px === undefined ? R.dw / 2 : px, py: py === undefined ? R.dh / 2 : py, rate }; }
function camZoomNow() { return CAM.za ? CAM.za.to : CAM.man ? CAM.mzoom : CAM.zoom; }
function camZoomBy(f) { camZoomTo(camZoomNow() * f); }

function sfx(name, x, z, gain = 1, p = 0) {
  if (!AU.ready) return;
  const dx = x - CAM.x, dz = z - CAM.z, u = dx * Math.cos(CAM.yaw) - dz * Math.sin(CAM.yaw);
  AU.play(name, clamp(u / ((R.viewW || 40) * .5), -1, 1) * .75, gain * clamp(1.12 - Math.hypot(dx, dz) / 46, .4, 1) * (.72 + .28 * CAM.zoom), p);
}

const _mm = new THREE.Matrix4(), _mq = new THREE.Quaternion(), _mv = new THREE.Vector3(), _ms = new THREE.Vector3(1, 1, 1), _torch = [];
function drawBuildMarkers(pads, gold, manual) {
  const k0 = (gold >= 70 ? 1 : .5) * (manual ? 1.25 : 1);
  for (const [i, p] of pads.entries()) {
    if (p.tower || p.building) continue;
    _mm.compose(_mv.set(p.x, p.y, p.z), _mq.setFromAxisAngle(_upv, (p.face ?? 0) + Math.sin(G.t * 1.3 + i * 2.1) * .3), _ms); KIT.marker.put(_mm, 0, null);
    const w = .5 + .5 * Math.sin(G.t * 2.1 + i * 1.7), sz = 3.7 + .25 * w, a = (.55 + .45 * w) * k0;
    FX.add.push(p.x, p.y + .07, p.z, sz, sz, 0, 0, 2.6, 1.6, .55, a, 4, 0, .52, 1);
  }
}
function step(rdt) {
  G.slowmo = Math.max(0, G.slowmo - rdt);
  const dt = rdt * (G.slowmo > 0 ? lerp(1, .32, sat(G.slowmo / .35)) : 1);
  G.t += dt; SH.uTime.value = G.t;
  const B = G.B;
  beginParts(); G.hbars.length = 0;
  updateFX(dt, G.t);
  const live = G.phase === 'play' || G.phase === 'defeat' || G.phase === 'clear';
  if (B.bio.duel) {
    if (G.phase === 'play') {
      updateDuel(B, dt);
      if (G.phase === 'play') drawBuildMarkers(B.buildSites, B.duel.sides[0].gold, true);
    }
    updateDuelStructures(B);
    drawDuelUnits(B);
  } else if (live) {
    if (G.phase === 'play') updateCamps(B, dt);
    updateWaves(dt); aiThink(dt);
    updatePuLanding(B, dt);
    updateHeroes(dt);
    updateHeadquartersDefense(B, dt);
    for (const t of G.towers) if (t.alive) t.update(dt);
    updateUnits(dt);
    for (let i = G.mons.length - 1; i >= 0; i--) if (G.mons[i].dead) swapRemove(G.mons, i);
    updateProjectiles(dt);
    for (const m of G.mons) drawMonster(m, G.t);
    for (const f of G.men) if (!f.dead) drawFootman(f);
    drawPuLanding(B);
    drawHeadquarters(B);
    drawHeroes();
    if (G.phase === 'play') drawBuildMarkers(B.pads, G.gold, UI.manual);
  }
  const spray = B.bio.spray;
  if (live && B.fallAt && spray === 'lava') {
    const f = B.fallAt, ax = Math.abs(f.oz), az = Math.abs(f.ox);
    if (rnd() < dt * 9) { const tau = rr(.1, 1.1), o = f.ext + f.v0 * tau, sd = rr(-.8, .8) * f.w; fxPart(f.x + f.ox * o + ax * sd, f.y - 4.5 * tau * tau, f.z + f.oz * o + az * sd, f.ox * rr(.2, 1.2) + rr(-.4, .4), rr(.2, 1.6), f.oz * rr(.2, 1.2) + rr(-.4, .4), rr(.6, 1.3), rr(.045, .075), rr(1.8, 3), rr(.6, 1.1), .12, { grav: 2.5, drag: .4, wob: 1 }); }
    if (rnd() < dt * 5) { const tau = rr(.5, 1.2), o = f.ext + f.v0 * tau, sd = rr(-.7, .7) * f.w; fxSmoke(f.x + f.ox * o + ax * sd, f.y - 4.5 * tau * tau, f.z + f.oz * o + az * sd, f.ox * rr(.1, .4), rr(.5, 1.3), f.oz * rr(.1, .4), rr(1.6, 2.8), rr(.4, .7), 1.1, .16, .12, .11, .3, { drag: .5, rise: .2 }); }
  }
  if (live && B.fallAt && spray === 'water') {
    const f = B.fallAt, ax = Math.abs(f.oz), az = Math.abs(f.ox);
    if (rnd() < dt * 16) { const tau = rr(.7, 1.25), o = f.ext + f.v0 * tau, d = 4.5 * tau * tau, sd = rr(-.8, .8) * f.w; fxSmoke(f.x + f.ox * o + ax * sd, f.y - d, f.z + f.oz * o + az * sd, f.ox * rr(.1, .5), rr(-1.6, -.6), f.oz * rr(.1, .5), rr(.9, 1.7), rr(.3, .5), .8, .9, 1.15, 1.5, .14, { drag: .5 }); }
    if (rnd() < dt * 16) { const tau = rr(.05, .5), o = f.ext + f.v0 * tau, sd = rr(-.9, .9) * f.w; fxPart(f.x + f.ox * o + ax * sd, f.y - 4.5 * tau * tau, f.z + f.oz * o + az * sd, f.ox * rr(.8, 1.6) + rr(-.3, .3), rr(-1, .6) - 9 * tau, f.oz * rr(.8, 1.6) + rr(-.3, .3), rr(.5, .9), rr(.04, .065), .3, .42, .62, { grav: 9, drag: .2 }); }
  }
  updateDebris(dt, FX.groundAt, d => { UI.coinFrom(d.p.x, d.p.y, d.p.z, d.value || 0); fxTimed(5, d.p.x, d.p.y, d.p.z, .5, .5, 2.4, 1.8, .6, .8, .12); });
  updatePhase(dt);
  updateCamera(dt);
  updateLights(dt, G.t, CAM.x, CAM.z);
  _torch.length = 0;
  for (const m of G.mons) if ((m.torch || m.glowL) && !m.dead && m.vis) _torch.push(m);
  for (const f of G.men) if (f.torch && !f.dead) _torch.push(f);
  for (const a of G.arrows) _torch.push(a);
  updateTorchLights(dt, _torch, CAM.x, CAM.z);
  collectMistLights();
  endParts(); endFX();
  UI.update(rdt);
  if (AU.ready) { let lit = 0; for (const t of G.towers) if (t.alive && t.em.on > .5 && t.kind !== 'spire') lit++; AU.setAmbience(sat((.3 + lit * .06) * LT.beaconOn + .05), sat((G.phase === 'play' ? .5 : .85) * B.bio.wind), G.bossAlive && G.phase === 'play' ? 1 : 0); AU.update(rdt); }
}

let _last = 0, _acc = 0, _frames = 0, _slow = 0, _fast = 0, _hold = 0, _back = 12;
function frame(now) {
  requestAnimationFrame(frame);
  if (now - _last < 10.5) return;
  const raw = (now - _last) / 1000, rdt = Math.min(.05, Math.max(.001, raw)); _last = now; R.frameDt = rdt;
  if (G.paused || customHeroDialog.open) { updateCamera(rdt); UI.update(rdt); } else for (let i = 0; i < G.speed; i++) step(rdt);
  R.fade = Math.min(1, R.fade + rdt * 1.6);
  applyCamera(); renderFrame(); UI.draw();
  if (document.hidden || raw > .25) { _acc = 0; _frames = 0; return; }
  _acc += raw; _frames++;
  if (_acc >= 2) {
    const ms = _acc / _frames * 1000;
    R.fpsText = (1000 / ms).toFixed(0) + ' 帧/秒  ' + R.iw + '×' + R.ih + '  绘制 ' + R.renderer.info.render.calls + '  敌军 ' + G.mons.length;
    if (ms > 22.5) { _slow++; _fast = 0; } else { _slow = 0; _fast = ms < 18.6 ? _fast + 1 : 0; }
    _hold -= _acc;
    if (!HASH.noscale) {
      if (_slow >= 3 && R.quality <= .55 && !R.lite) { R.lite = 1; _slow = 0; LT.moon.shadow.mapSize.set(1024, 1024); if (LT.moon.shadow.map) { LT.moon.shadow.map.dispose(); LT.moon.shadow.map = null; } }
      if (_slow >= 2 && R.quality > .55) { R.quality = Math.max(.55, R.quality - .15); resizeRenderer(); _slow = 0; _hold = _back; _back = Math.min(480, _back * 2); }
      else if (_fast >= 3 && R.quality < 1 && _hold <= 0) { R.quality = Math.min(1, R.quality + .15); resizeRenderer(); _fast = 0; }
    }
    _acc = 0; _frames = 0;
  }
}

function boot() {
  if (window.matchMedia && matchMedia('(pointer: coarse)').matches && !HASH.noscale) R.quality = .85;
  if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) FX.shakeK = .25;
  initRenderer(); initMaterials(); resizeRenderer(); initLights(); initFX(); initWeather(); initKits(); UI.init();
  KIT.marker = new PartBatch(S => {
    const gold = mulC(COL.gold, .85), amber = C(0xc9682a);
    S.box(.08, 1.15, .08, 0, .57, 0, COL.woodD, { l: L_WOOD, r: [0, 0, .05] }); S.cone(.07, .14, .03, 1.2, 0, COL.brass, { n: 4, l: L_METAL, emis: .05 });
    for (const [order, nz] of [[[0, 1, 2, 0, 2, 3], 1], [[0, 3, 2, 0, 2, 1], -1]]) { const q = [[.06, 1.1, 0], [.06, .68, 0], [.44, .78, 0], [.62, .89, 0]], cols = [gold, amber, amber, gold]; for (const k of order) S.v(q[k][0], q[k][1], q[k][2], 0, 0, nz, cols[k][0], cols[k][1], cols[k][2], q[k][0] * .5, q[k][1] * .5, L_CLOTH, .9, 0, .05); }
    S.rock(.12, -.2, .04, .15, C(0x767b88), {}); S.rock(.09, .22, .03, -.12, C(0x4c505c), {});
  }, 14, { rad: .1 });
  G.boardSeed = HASH.seed ? +HASH.seed : 1 + Math.floor(Math.random() * 9000);
  G.boardIndex = +(HASH.board || 0); G.level = +(HASH.level || 0);
  selectCampaignStart(HASH.biome, G.boardIndex);
  const B = G.B = buildBoard(G.boardSeed++, G.boardIndex++);
  R.scene.add(B.group); activateBoard(B, true);
  beginBattle(true);
  if (B.bio.duel) { CAM.yaw = PI / 8; applyCamera(); CAM.zoom = duelFitZoom(B); }
  window.addEventListener('resize', resizeRenderer);
  window.addEventListener('orientationchange', () => setTimeout(resizeRenderer, 120));
  if (window.visualViewport) window.visualViewport.addEventListener('resize', resizeRenderer);
  R.canvas.addEventListener('webglcontextlost', e => e.preventDefault());
  R.canvas.addEventListener('webglcontextrestored', () => location.reload());
  document.addEventListener('visibilitychange', () => { AU.setPaused(document.hidden); UI.dropTouches(); if (!document.hidden) { _last = performance.now(); UI.keepAwake(); } });
  window.addEventListener('blur', () => UI.dropTouches());
  for (const ev of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(ev, () => setTimeout(resizeRenderer, 60));
  window.__cw = { G, R, CAM, UI, LT, FX, AI, PX, MON, HERO, step, setPhase, spawnMonster, hitMonster, MAT, weatherState, tick(dt, render) { R.frameDt = dt; step(dt); R.fade = 1; applyCamera(); if (render) renderFrame(); UI.draw(); }, bench(n = 40) { const gl = R.renderer.getContext(), px = new Uint8Array(4); applyCamera(); renderFrame(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); const t0 = performance.now(); for (let i = 0; i < n; i++) { applyCamera(); renderFrame(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); } return +((performance.now() - t0) / n).toFixed(2); }, build(i, kind, lvl) { const pad = G.B.pads[i]; if (pad.tower) return; G.gold += 999; const t = buildTower(pad, kind, false); for (let k = 0; k < 90; k++) step(1 / 30); for (let l = 0; l < (lvl || 0); l++) { G.gold += 999; upgradeTower(t); for (let k = 0; k < 90; k++) step(1 / 30); } return t.kind + t.lvl; } };
  if (HASH.k) G.k = +HASH.k;
  if (HASH.ff) { const n = Math.round(+HASH.ff * 30); for (let i = 0; i < n; i++) step(1 / 30); CAM.sx = CAM.fx; CAM.sz = CAM.fz; R.fade = 1; }
  if (HASH.phase) setPhase(HASH.phase);
  if (HASH.cam) { const c = HASH.cam.split(',').map(Number); window.__cw.lock = c; }
  const ld = document.getElementById('load'); if (ld) ld.remove();
  if (HASH.manual) return;
  _last = performance.now();
  requestAnimationFrame(frame);
}
function start() {
  try { boot(); }
  catch (e) {
    const ld = document.getElementById('load');
    if (ld) {
      const tip = document.createElement('small');
      tip.textContent = '请使用已启用 WebGL 2 的浏览器。';
      ld.replaceChildren(`《${document.title}》无法启动`, document.createElement('br'), tip);
    }
    throw e;
  }
}
function startWhenFontReady() {
  if (!document.fonts) { start(); return; }
  document.fonts.load('600 16px CinderwatchSC', document.title).then(start, start);
}
if (HASH.manual || HASH.ff) startWhenFontReady(); else requestAnimationFrame(() => setTimeout(startWhenFontReady, 0));

})();