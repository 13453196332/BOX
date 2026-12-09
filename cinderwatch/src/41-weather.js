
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
