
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
