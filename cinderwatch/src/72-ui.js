
const UI = (() => {
  const U = {
    ctx: null, s: 3, insetTop: 0, goldShown: 0, hurt: 0, coins: [], msg: null, hover: null, menu: null, armed: null, idle: 99, mx: -1, my: -1, inside: false,
    btns: [], hotBtn: null, press: null, gp: { sel: -1, t: 0, prev: [] , active: false }, goldBump: 0, deny: 0, hintT: 0, titleT: 0, rangeMesh: null, padMesh: null, soundRect: null, cmdRect: null, manual: true, moved: 99, focus: 0, slainBump: 0, lastSlain: 0,
    touch: false, ptrs: new Map(), gest: null, lastTap: { t: -9, x: 0, y: 0 }, waveRect: null, followRect: null, menuRect: null, wake: null, panning: false,
    hud: [], tips: [], tip: null, keys: new Set(), vvT: 0, vvN: 0,
  };
  const COLR = { bg: 'rgba(9,11,17,0.86)', bg2: 'rgba(24,27,38,0.94)', bd: '#5d4c35', bdHi: '#e8b04a', tx: '#efe4cd', dim: '#a79e8a', amber: '#e8b04a', ember: '#ff8a3c', cold: '#8fc7ff', red: '#e5553c', dark: '#0b0d14', ok: '#9fd08a' };
  const _pv = new THREE.Vector3(), _o = new THREE.Vector3(), _d = new THREE.Vector3();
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
    U.touch = !!(window.matchMedia && matchMedia('(pointer: coarse)').matches);
    const D = () => R.dpr || 1, pos = e => [e.clientX * D(), e.clientY * D()];
    window.addEventListener('pointerdown', e => {
      if (MAP_PICKER.active() || audioDialog.open || customHeroDialog.open || heroDock.contains(e.target)) return;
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
    window.addEventListener('wheel', e => { if (MAP_PICKER.active() || audioDialog.open || customHeroDialog.open) return; const [x, y] = pos(e), d = e.deltaMode === 1 ? e.deltaY * 33 : e.deltaY; camZoomTo(camZoomNow() * Math.exp(-clamp(d, -160, 160) * (e.ctrlKey ? .012 : .0024)), x, y, 16); e.preventDefault(); }, { passive: false });
    const stop = e => { if (!MAP_PICKER.active() && !audioDialog.open && !customHeroDialog.open && !heroDock.contains(e.target) && e.cancelable) e.preventDefault(); };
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
      if (MAP_PICKER.active() || audioDialog.open || customHeroDialog.open) return;
      if (PAN[e.code] && !e.ctrlKey && !e.metaKey && !e.altKey) { U.keys.add(e.code); e.preventDefault(); }
      if (e.repeat) return; audioGesture(); U.keepAwake(); U.touch = false;
      const k = e.key;
      if (e.target instanceof HTMLElement && heroDock.contains(e.target) && (k === ' ' || k === 'Enter')) return;
      if (heroKeys[k] && HERO.recruited.has(heroKeys[k])) { useHero(heroKeys[k]); e.preventDefault(); }
      else if (!e.ctrlKey && !e.metaKey && !e.altKey && Object.hasOwn(heroPostKeys, k.toLowerCase())) {
        selectHero(heroPostKeys[k.toLowerCase()]); e.preventDefault();
      }
      else if (k >= '1' && k <= '4') { pickKind(TOWER_KINDS[+k - 1]); e.preventDefault(); }
      else if (k === ' ' || k === 'Enter') { callWave(); e.preventDefault(); }
      else if (k === 'Escape') { clearHeroSelection(); U.closeMenu(); }
      else if ((k === 'l' || k === 'L') && !e.ctrlKey && !e.metaKey && !e.altKey) { MAP_PICKER.open(); e.preventDefault(); }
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
  U.sawMonster = type => { if (G.seen[type]) return; G.seen[type] = 1; if (monsterVisualCopy(type).tip && U.tips.length < 4) U.tips.push(type); };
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
  function doBuild(pad, kind) { touchInput(); if (buildTower(pad, kind, true)) { sfx('uiClick', pad.x, pad.z, .8); buzz(12); U.menu = null; U.armed = null; return true; } deny(); return false; }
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
      const top = pad.campSite ? (pad.camp ? 2.7 : .65) : pad.tower ? Math.min(3.4, pad.tower.mounts ? pad.tower.mounts.top : 2) : .1;
      for (let h = 0; h <= top; h += .6) {
        const t = (pad.y + h - _o.y) / _d.y, x = _o.x + _d.x * t, z = _o.z + _d.z * t, d = Math.hypot(x - pad.x, z - pad.z), r = h === 0 ? slop : slop - .55;
        if (d < r && d + h * .01 < bd) { bd = d; best = pad; }
      }
    }
    return best ? { pad: best, tower: best.tower } : null;
  }
  function pickGround(x, y) {
    const { cam, dw, dh } = R, B = G.B, BH = B.half;
    _o.set(x / dw * 2 - 1, 1 - y / dh * 2, -1).unproject(cam);
    cam.getWorldDirection(_d);
    // Clip the view ray to the battlefield before looking for the first terrain crossing.
    let lo = 0, end = cam.far - cam.near;
    for (const axis of ['x', 'z']) {
      const o = _o[axis], d = _d[axis];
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
      const wx = clamp(_o.x + _d.x * hi, -BH, BH), wz = clamp(_o.z + _d.z * hi, -BH, BH);
      return { x: wx, y: B.heightAt(wx, wz), z: wz };
    }
    return null;
  }
  function onTap(x, y, held) {
    const now = performance.now();
    const b = held && inRect(held, x, y, U.touch ? 44 : 8) ? held : btnAt(x, y); if (b) { if (!b.hud) touchInput(); b.fn(); return; }
    if (inRect(U.menuRect, x, y, 0)) return;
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
  function setRing(mesh, cx, cz, radius, width) {
    const P = mesh.geometry.attributes.position, a = P.array, H = G.B.heightAt, n = mesh.seg;
    for (let i = 0; i <= n; i++) { const t = i / n * TAU, c = Math.cos(t), s = Math.sin(t); for (let k = 0; k < 2; k++) { const r = radius + (k ? width : 0), x = cx + c * r, z = cz + s * r, o = (i * 2 + k) * 3; a[o] = x; a[o + 1] = H(x, z) + .1; a[o + 2] = z; } }
    P.needsUpdate = true; mesh.visible = true;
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

  function update(dt) {
    U.idle += dt; U.moved += dt; U.hurt = Math.max(0, U.hurt - dt * 1.6); U.goldBump = Math.max(0, U.goldBump - dt * 5); U.deny = Math.max(0, U.deny - dt * 3); U.titleT += dt; U.slainBump = Math.max(0, U.slainBump - dt * 4);
    if (G.slain !== U.lastSlain) { U.lastSlain = G.slain; U.slainBump = 1; }
    { const dpr = R.dpr || 1, iw = n => PX.iconSize(n)[0], m3 = PX.measure('000'); let sc = Math.max(2, Math.round(clamp(Math.min(R.cssH / 430, R.cssW / 225), 1.6, 4) * dpr));
      let st = 4; for (const [ic, v] of [['flame', `${G.lives}/${G.maxLives}`], ['coin', Math.floor(U.goldShown)], ['skull', G.slain]]) st += iw(ic) + 8 + Math.max(PX.measure('' + v), m3);
      const cm = Math.max(iw('helm') + 3 + PX.measure('自动指挥'), PX.measure('点地基接管')) + 12, minS = Math.max(2, Math.ceil(1.3 * dpr));
      while (sc > minS && (st + cm + 13) * sc + R.safe[0] + R.safe[2] > R.dw) sc--;
      U.s = sc; }
    U.panning = !!(U.gest && U.gest.mode === 'pan');
    if (U.keys.size) { let kx = 0, ky = 0; for (const k of U.keys) { kx += PAN[k][0]; ky += PAN[k][1]; } if (kx || ky) { CAM.za = null; camPan(kx * R.dh * .9 * dt, ky * R.dh * .9 * dt); } }
    if (U.tip) { U.tip.t += dt; if (U.tip.t > 5.2) U.tip = null; } else if (U.tips.length && U.titleT > 7.5) U.tip = { type: U.tips.shift(), t: 0 };
    if (window.visualViewport && Math.abs(window.visualViewport.scale - 1) > .02) fixPageZoom();
    if (!MAP_PICKER.active() && !audioDialog.open && !customHeroDialog.open) pollGamepad(dt);
    if (U.menu) { U.menu.t += dt; if ((U.menu.tower && !U.menu.tower.alive) || G.phase !== 'play' || (U.menu.headquarters && G.paused)) U.menu = null; else if (!U.menu.headquarters && U.menu.pad.tower !== U.menu.tower) U.menu.tower = U.menu.pad.tower; }
    if (G.phase !== 'play') { U.armed = null; U.hover = null; }
    else U.hover = (U.inside && !U.touch && !U.hotBtn && !U.panning) ? pickPad(U.mx, U.my) : null;
    if (U.goldShown > G.gold) U.goldShown = G.gold;
    if (!U.coins.length && U.goldShown < G.gold) U.goldShown = Math.min(G.gold, U.goldShown + Math.max(1, (G.gold - U.goldShown) * 6 * dt));
    const gpPad = U.gp.active && G.B.buildSites[U.gp.sel];
    const tgt = U.menu || (gpPad ? { pad: gpPad, tower: gpPad.tower } : U.hover);
    if (tgt && G.B && G.phase === 'play') {
      const pad = tgt.pad, pulse = .5 + .5 * Math.sin(G.t * 5);
      setRing(U.padMesh, pad.x, pad.z, pad.campSite ? 2.05 : 1.5, .1); U.padMesh.material.opacity = .45 + .25 * pulse;
      let range = 0, center = pad;
      const chosen = U.menu?.sel || U.hotBtn?.kind || (U.gp.active && U.btns[U.menu?.focus]?.kind);
      if (pad.campSite) {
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
    updateHeroPanel();
    c.clearRect(0, 0, W, H); U.btns.length = 0; let hot = null;
    const pix = Math.max(1, Math.round(R.dh / R.ih));
    const forecast = G.phase === 'play' && !G.spawning && !G.bossWave ? G.dualWave : null;
    if (G.phase === 'play' && !forecast) {
      const { x, y, z } = G.B.cave.label, p = proj(x, y, z), name = G.B.bio.enemyStart.name;
      const half = tw(name) / 2 + 4 * s;
      if (p.x >= half && p.x <= W - half && p.y > R.safe[1] + 28 * s && p.y < H - LH - 24 * s) {
        text(name, p.x, p.y, '#e6baa0', { align: 'c', outline: COLR.dark });
      }
    }
    for (const b of G.hbars) {
      const p = proj(b.x, b.y, b.z), w = (b.boss ? 34 : b.man ? 8 : 9) * pix, h = (b.boss ? 2 : 1) * pix, x = Math.round(p.x - w / 2), y = Math.round(p.y);
      if (x < -w || x > W || y < 0 || y > H) continue;
      c.globalAlpha = b.f >= .999 ? .4 : .95;
      c.fillStyle = COLR.dark; c.fillRect(x - pix, y - pix, w + 2 * pix, h + 2 * pix);
      c.fillStyle = b.man ? '#7fb6ea' : (b.f > .5 ? '#d9a13c' : b.f > .25 ? '#e0762c' : '#e04a32'); c.fillRect(x, y, Math.max(pix, Math.round(w * b.f)), h);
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
    const stats = [['flame', `${G.lives}/${G.maxLives}`, U.hurt > 0 ? COLR.red : COLR.tx], ['coin', '' + Math.floor(U.goldShown), U.deny > 0 ? COLR.red : (U.goldBump > 0 ? '#ffe2a0' : COLR.tx)], ['skull', '' + G.slain, U.slainBump > .5 ? '#ffffff' : COLR.tx]];
    let wS = pad; for (const st of stats) wS += PX.iconSize(st[0])[0] * s + 2 * s + Math.max(tw(st[1]), tw('000')) + 6 * s; wS += pad - 6 * s;
    const hS = 10 * s + pad * 2 - 2 * s, x0 = 5 * s + iL, y0 = 5 * s + iT + U.insetTop;
    plate(x0, y0, wS, hS, U.hurt > 0 ? { bd: COLR.red } : {});
    let x = x0 + pad; const goldPos = { x: 0, y: 0 };
    for (const st of stats) {
      const [iw, ih] = PX.iconSize(st[0]); const iy = y0 + Math.round((hS - ih * s) / 2);
      PX.icon(c, st[0], x, iy, s, st[0] === 'flame' ? .55 + .45 * (G.lives / G.maxLives) : 1); if (st[0] === 'coin') { goldPos.x = x + iw * s / 2; goldPos.y = iy + ih * s / 2; }
      x += iw * s + 2 * s; text(st[1], x, y0 + Math.round((hS - LH) / 2) + s, st[2]); x += Math.max(tw(st[1]), tw('000')) + 6 * s;
    }
    const wn = waveLabel(forecast ? G.level * 5 + G.k + 1 : Math.max(1, waveNumber())), callable = G.phase === 'play' && !G.spawning && !G.bossWave && G.nextIn > .4;
    let sub, frac = -1;
    if (G.phase === 'play') { if (!G.spawning && !G.bossWave && G.nextIn > 0) { sub = callable && (tch || over(U.waveRect ? U.waveRect.x : -1, U.waveRect ? U.waveRect.y : -1, U.waveRect ? U.waveRect.w : 0, U.waveRect ? U.waveRect.h : 0)) ? '提前开波 +' + Math.round(G.nextIn * 3) : `${Math.ceil(G.nextIn)} 秒后开波`; frac = 1 - G.nextIn / (forecast ? DUAL_WAVE_WAIT : 6.5); } else { const n = G.mons.length + G.queue.length; sub = `敌军 ${n}`; } }
    else sub = G.phase === 'defeat' ? defeatLabel(G.B) : G.phase === 'clear' ? victoryLabel(G.B) : '战场重塑中';
    const bw = PX.iconSize('banner')[0] * s, wW = Math.max(bw + 3 * s + tw(wn), tw(sub), tw('0 秒后开波'), tw('提前开波 +00')) + pad * 2 + 4 * s, hW = LH * 2 + pad * 2 + s;
    const you = U.playerActive(), ct = you ? '玩家指挥' : '自动指挥', cs = you ? '交还指挥' : '点地基接管';
    const ic = you ? 'hand' : 'helm', icw = PX.iconSize(ic)[0] * s, cW = Math.max(icw + 3 * s + tw(ct), tw(cs)) + pad * 2 + 2 * s, xc = Wr - cW - 5 * s, g3 = 3 * s;
    const xw = Math.round(W / 2 - wW / 2);
    let yc = y0, yw = y0;
    if (xc < x0 + wS + g3) yc = y0 + hS + g3;
    if (xw < x0 + wS + g3 || (yc === y0 && xw + wW > xc - g3) || yc !== y0) yw = Math.max(y0 + hS, yc + (yc === y0 || xw + wW > xc - g3 ? hW : 0)) + g3;
    const topH = Math.max(y0 + hS, yc + hW, yw + hW) - y0; R.hudTop = y0 + topH;
    U.hud.length = 0; U.hudHot = false;
    const hotW = callable && over(xw, yw, wW, hW); U.waveRect = callable ? { id: 'wave', x: xw, y: yw, w: wW, h: hW, hot: hotW, fn: callWave, hud: true } : null; if (callable) U.hud.push(U.waveRect); if (hotW) U.hudHot = true;
    plate(xw, yw, wW, hW, hotW ? { bd: COLR.bdHi, bg: COLR.bg2 } : callable && tch ? { bd: '#8a6a3a' } : {});
    const tx0 = Math.round(W / 2 - (bw + 3 * s + tw(wn)) / 2);
    PX.icon(c, 'banner', tx0, yw + pad - s, s); text(wn, tx0 + bw + 3 * s, yw + pad, COLR.amber);
    text(sub, W / 2, yw + pad + LH + s, callable && (tch || hotW) ? COLR.tx : COLR.dim, { align: 'c' });
    if (frac >= 0) { c.fillStyle = '#2a2620'; c.fillRect(xw + 3 * s, yw + hW - 3 * s, wW - 6 * s, s); c.fillStyle = COLR.amber; c.fillRect(xw + 3 * s, yw + hW - 3 * s, Math.round((wW - 6 * s) * sat(frac)), s); }
    const hotC = over(xc, yc, cW, hW); U.cmdRect = { id: 'cmd', x: xc, y: yc, w: cW, h: hW, hot: hotC, fn: toggleCommand, hud: true }; U.hud.push(U.cmdRect); if (hotC) U.hudHot = true;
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
    const dpr = R.dpr || 1;
    const hB = LH + pad * 2 - s, zb = tch ? Math.max(22 * s, Math.round(40 * dpr)) : hB;
    const yB = Hb - zb - 5 * s;
    const cornerStart = U.hud.length;
    let tipB = null;
    const sq = (id, x, w, fn, tip, icon, on, y = yB) => {
      const r = { id, x, y, w, h: zb, fn, hud: true }, hot = over(x, y, w, zb), down = U.press === id, dy = down ? s : 0; U.hud.push(r); if (hot) { U.hudHot = true; if (tip) tipB = { x: x + w / 2, y, tip }; }
      plate(x, y + dy, w, zb, hot || down ? { bd: COLR.bdHi, bg: COLR.bg2 } : on ? { bd: '#8a6a3a' } : {}); icon(x, y + dy, hot || down); return r;
    };
    const glyph = (g, col) => (x, y) => { const k = Math.max(s, Math.floor(zb / 10)); PX.text(c, g, x + zb / 2, y + Math.round(zb / 2 - 3.5 * k), k, col, { align: 'c' }); };
    const label = (t, col) => (x, y) => { const k = Math.max(s, Math.floor(zb / 15)); PX.text(c, t, x + zb / 2, y + Math.round((zb - PX.LINE * k) / 2) + k, k, col, { align: 'c' }); };
    const bars = (x, y) => { const u = zb / 18; c.fillStyle = COLR.tx; if (G.paused) { for (let i = 0; i < 4; i++) c.fillRect(Math.round(x + (6.5 + i * 1.5) * u), Math.round(y + (5 + i) * u), Math.ceil(1.5 * u), Math.round((8 - 2 * i) * u)); } else { c.fillRect(Math.round(x + 6 * u), Math.round(y + 5 * u), Math.round(2.2 * u), Math.round(8 * u)); c.fillRect(Math.round(x + 9.8 * u), Math.round(y + 5 * u), Math.round(2.2 * u), Math.round(8 * u)); } };
    const corners = (x, y) => { const u = Math.round(zb / 9), q = Math.round(zb / 5), f = isFull(); c.fillStyle = COLR.tx; for (const [ax, ay] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const cx = x + (ax ? zb - q - u : q), cy = y + (ay ? zb - q - u : q), ix = f ? (ax ? -1 : 1) : (ax ? 1 : -1), iy = f ? (ay ? -1 : 1) : (ay ? 1 : -1); c.fillRect(cx, cy, u, u); c.fillRect(cx - ix * u, cy, u, u); c.fillRect(cx, cy - iy * u, u, u); } };
    const play = G.phase === 'play' || G.phase === 'defeat', nR = (fullscreenOK() && tch ? 3 : 2), rightW = nR * zb + (nR - 1) * g3;
    let xl = 5 * s + iL;
    const mapLabel = '地图', mapW = Math.max(zb, tw(mapLabel) + 4 * s);
    sq('pause', xl, zb, togglePause, G.paused ? '继续（P）' : '暂停（P）', bars, G.paused); xl += zb + g3;
    sq('speed', xl, zb, cycleSpeed, '倍速（Tab）', label(G.speed + 'x', G.speed > 1 ? COLR.amber : COLR.tx), G.speed > 1); xl += zb + g3;
    { const on = AU.ready && !AU.muted && (AU.musicVolume > 0 || AU.effectsVolume > 0), icn = on ? 'sound' : 'mute', k = Math.max(s, Math.floor(zb / 14)), [iw2, ih2] = PX.iconSize(icn), lbl = '声音设置', wl = iw2 * s + 3 * s + tw(lbl) + pad * 2;
      const wide = !AU.ready && xl + wl + mapW + 3 * g3 + rightW + 5 * s + iR <= W;
      U.soundRect = sq('sound', xl, wide ? wl : zb, soundTap, '声音设置', (x, y) => { if (wide) { PX.icon(c, icn, x + pad, y + Math.round((zb - ih2 * s) / 2), s, .85); text(lbl, x + pad + iw2 * s + 3 * s, y + Math.round((zb - LH) / 2) + s, COLR.tx); } else PX.icon(c, icn, x + Math.round((zb - iw2 * k) / 2), y + Math.round((zb - ih2 * k) / 2), k, AU.ready ? 1 : .8); }, !AU.ready);
      xl += (wide ? wl : zb) + g3; }
    let xr = Wr - 5 * s - zb; const cur = camZoomNow();
    if (nR === 3) { sq('full', xr, zb, toggleFull, '全屏', corners, false); xr -= zb + g3; }
    sq('zin', xr, zb, () => camZoomBy(1.5), '放大（+）', glyph('+', cur < 2.99 ? COLR.tx : '#5a5448'), false); xr -= zb + g3;
    sq('zout', xr, zb, () => camZoomBy(1 / 1.5), '缩小（-）', glyph('-', cur > camZoomMin() + .01 ? COLR.tx : '#5a5448'), false);
    let yUp = yB - g3;
    const mapFits = xl + mapW + 2 * g3 <= xr, mapX = mapFits ? xl : 5 * s + iL;
    const mapY = mapFits ? yB : yB - zb - g3;
    sq('map', mapX, mapW, MAP_PICKER.open, null, (x, y) => text(mapLabel, x + mapW / 2, y + Math.round((zb - LH) / 2) + s, COLR.tx, { align: 'c' }), false, mapY);
    if (mapFits) xl += mapW + g3;
    else yUp = mapY - g3;
    if (CAM.man && play) {
      const lbl = '跟随战况', w = tw(lbl) + pad * 2, fits = xr - g3 - w >= xl, xf2 = fits ? xr - g3 - w : Wr - w - 5 * s, yf = fits ? yB + Math.round((zb - hB) / 2) : yB - g3 - hB, hotF = over(xf2, yf, w, hB);
      plate(xf2, yf, w, hB, hotF ? { bd: COLR.bdHi, bg: COLR.bg2 } : { bd: '#8a6a3a' }); text(lbl, xf2 + pad, yf + pad - s, COLR.tx);
      U.followRect = { id: 'follow', x: xf2, y: yf, w, h: hB, hot: hotF, fn: () => { camReset(); sfx('uiClick', CAM.x, CAM.z, .6); }, hud: true }; U.hud.push(U.followRect); if (hotF) U.hudHot = true; if (!fits) yUp = Math.min(yUp, yf - g3);
    } else U.followRect = null;
    const homeLabel = '返回主页';
    const homeW = Math.max(zb, tw(homeLabel) + 2 * pad);
    const rightLimit = U.followRect?.y === yB + Math.round((zb - hB) / 2) ? U.followRect.x : xr;
    const editorLabel = '自创武将', editorW = Math.max(zb, tw(editorLabel) + 2 * pad);
    const linksW = homeW + g3 + editorW;
    const homeFits = mapFits && xl + linksW + g3 <= rightLimit;
    const leftEdge = 5 * s + iL;
    const shareMapRow = !mapFits && mapX + mapW + g3 + linksW <= Wr - 5 * s;
    const homeX = homeFits ? xl : shareMapRow ? mapX + mapW + g3 : leftEdge;
    let homeY = homeFits ? yB : yB - zb - g3;
    if (!homeFits && !mapFits && !shareMapRow) homeY = mapY - zb - g3;
    const follow = U.followRect;
    if (!homeFits && follow && homeX + linksW + g3 > follow.x && homeY + zb > follow.y) {
      homeY = Math.min(homeY, follow.y - zb - g3);
    }
    sq('home', homeX, homeW, () => window.location.assign('../index.html'), null,
      (x, y) => text(homeLabel, x + homeW / 2, y + Math.round((zb - LH) / 2) + s, COLR.tx, { align: 'c' }), false, homeY);
    sq('custom-hero', homeX + homeW + g3, editorW, openCustomHeroEditor, null,
      (x, y) => text(editorLabel, x + editorW / 2, y + Math.round((zb - LH) / 2) + s, COLR.amber, { align: 'c' }), false, homeY);
    if (!homeFits) yUp = Math.min(yUp, homeY - g3);
    const cornersInUse = U.hud.slice(cornerStart).sort((a, b) => b.y - a.y);
    const previousLift = (U.heroDockLift || 0) * dpr;
    const dockBoxes = [heroPanel, heroFeedback].filter(el => !el.hidden).map(el => {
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
    if (liftCss !== (U.heroDockLift || 0)) heroDock.style.setProperty('--hero-dock-lift', `${liftCss}px`);
    U.heroDockLift = liftCss;
    const dockTop = Math.min(Hb, ...dockBoxes.map(box => box.top - lift));
    const bottom = Math.min(dockTop, yUp + g3);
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
    const wrap = (str, maxW) => {
      const out = []; let line = '', width = 0;
      for (const part of str.match(/(?:[\x21-\x7e]+|[^\s])[，。！？；：、）]*|\s+/gu) || []) {
        const space = !part.trim(), pw = tw(part) + s;
        if (width && !space && width + pw - s > maxW) { out.push(line.trimEnd()); line = ''; width = 0; }
        if (width || !space) { line += part; width += pw; }
      }
      if (width) out.push(line.trimEnd());
      return out;
    };
    const boxW = Wr - iL - 10 * s;
    if (G.paused) { const k = s + 1, t1 = '已暂停', w = PX.measure(t1) * k + pad * 4, h = PX.LINE * k + pad * 2; plate(Math.round(W / 2 - w / 2), yUp - h, w, h, { bd: COLR.bdHi }); PX.text(c, t1, W / 2, yUp - h + pad, k, COLR.amber, { align: 'c' }); yUp -= h + g3; }
    if (U.tip && !U.menu) {
      const d = monsterVisualCopy(U.tip.type), boss = (SONG_MON[U.tip.type] || MON[U.tip.type])?.boss, a = sat(Math.min(U.tip.t * 4, (5.2 - U.tip.t) * 2)), head = (boss ? '首领：' : '新敌人：') + d.name, lines = wrap(d.tip, Math.min(boxW - pad * 2, 46 * 6 * s));
      let w = tw(head); for (const l of lines) w = Math.max(w, tw(l)); w += pad * 2; const h = LH * (lines.length + 1) + pad * 2 - s, x = Math.round((iL + Wr - w) / 2), y = yUp - h;
      c.globalAlpha = a; plate(x, y, w, h, { bd: boss ? COLR.ember : '#8a6a3a' }); text(head, x + w / 2, y + pad - s, COLR.amber, { align: 'c' }); lines.forEach((l, k) => text(l, x + w / 2, y + pad - s + (k + 1) * LH, COLR.tx, { align: 'c' })); c.globalAlpha = 1; yUp = y - g3;
    } else {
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
      if (m.t >= m.dur) U.msg = null; else if (!U.menu) { let sc = s + (m.big ? 2 : 1); while (sc > 2 && PX.measure(m.text) * sc + pad * 4 > Wr - iL - 6 * s) sc--; const w = PX.measure(m.text) * sc + pad * 4, h = PX.LINE * sc + pad * 2; c.globalAlpha = a; const yb = Math.max(Math.round(H * .2), y0 + topH + 4 * s); plate(Math.round(W / 2 - w / 2), yb, w, h, { bd: m.big ? COLR.ember : COLR.bdHi }); PX.text(c, m.text, W / 2, yb + pad, sc, m.big ? '#ffd9a8' : COLR.tx, { align: 'c' }); c.globalAlpha = 1; }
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
    U.menuRect = null;
    if (U.menu && G.phase === 'play') {
      const m = U.menu, p = proj(m.pad.x, m.pad.y + (m.headquarters ? 3.2 : m.pad.camp?.kind === 'barracks' ? 2.55 : m.pad.camp ? 2 : m.tower ? Math.min(3.6, m.tower.mounts.top) : 1.2), m.pad.z), a = sat(m.t * 8), mp = 6 * s;
      const button = (bx, by, bw2, bh2, id, enabled, fn, kind, on) => {
        const ov = over(bx, by, bw2, bh2) && !U.gp.active, focused = U.gp.active && U.btns.length === m.focus;
        const b = { id, fn, kind, x: bx, y: by, w: bw2, h: bh2 }; U.btns.push(b); if (ov) hot = b; const down = U.press === id, lit = ov || focused || on || down;
        plate(bx, by + (down ? s : 0), bw2, bh2, { bg: lit ? COLR.bg2 : 'rgba(16,18,27,0.96)', bd: lit ? COLR.bdHi : (enabled ? COLR.bd : '#3a342c'), hi: lit ? 'rgba(232,176,74,0.18)' : null });
        return { lit, dy: down ? s : 0 };
      };
      const place = (wP, hP) => { const below = p.y - hP - 7 * s < y0 + topH + 2 * s && p.y + 26 * s + hP < bottom - 4 * s; return [clamp(Math.round(p.x - wP / 2), 4 * s + iL, Wr - wP - 4 * s), below ? Math.round(p.y + 26 * s) : clamp(Math.round(p.y - hP - 7 * s), Math.min(y0 + topH + 4 * s, bottom - hP - 4 * s), bottom - hP - 4 * s)]; };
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
      } else if (!m.tower && !m.headquarters) {
        const kinds = campSite ? Object.keys(CAMP) : TOWER_KINDS;
        const bwid = 31 * s, bh = 35 * s, gapb = 3 * s, rowW = kinds.length * bwid + (kinds.length - 1) * gapb;
        const hasSupply = campSite && G.B.campSites.some(p => p.camp?.kind === 'supply');
        const cost = k => campSite ? CAMP[k].cost : towerDefinition(k).cost[0];
        const canBuild = k => campSite ? canBuildCamp(m.pad, k) : G.gold >= cost(k);
        let lit = null; const fk = U.gp.active ? kinds[m.focus % kinds.length] : null;
        const lines = k => {
          const title = campSite ? '选择建筑' : '选择塔型';
          if (!k) return tch ? [title, '点选图标查看说明，', '再点一次即可建造。'] : campSite ? [title, '悬停查看建筑说明。'] : [title, '悬停查看塔型说明，', '也可按 1-4 选塔。'];
          if (!campSite) { const d = towerVisualCopy(k); return [d.name, ...d.desc]; }
          if (k === 'barracks') return [CAMP[k].name, '每波可出击一次。', '派 3 名守军拦截敌军。'];
          return [CAMP[k].name, `波次结算 +${CAMP[k].income} 金币。`, '每图限建一座。'];
        };
        let textW = tw('再点一次建造'); for (const k of [null].concat(kinds)) for (const l of lines(k)) textW = Math.max(textW, tw(l));
        const wP = Math.max(rowW, textW) + mp * 2, hP = mp * 2 + LH + 3 * s + bh + 4 * s + LH * 3 + 2 * s + (tch ? LH + s : 0), [px, py] = place(wP, hP);
        U.menuRect = { x: px, y: py, w: wP, h: hP };
        plate(px, py, wP, hP); text(campSite ? '在此建造' : '在此建塔', px + mp, py + mp - s, COLR.amber);
        const bx0 = px + Math.round((wP - rowW) / 2), by = py + mp + LH + 3 * s;
        kinds.forEach((kind, i) => {
          const price = String(cost(kind)), can = canBuild(kind), bx = bx0 + i * (bwid + gapb);
          const r = button(bx, by, bwid, bh, (campSite ? 'camp-' : 'b') + kind, can, () => {
            if (U.touch && !U.gp.active && m.sel !== kind) { m.sel = kind; sfx('uiHover', m.pad.x, m.pad.z, .8); }
            else if (campSite) doCampBuild(m.pad, kind);
            else doBuild(m.pad, kind);
          }, kind, m.sel === kind);
          const icon = campSite ? CAMP[kind].icon : towerVisualCopy(kind).icon, [iw] = PX.iconSize(icon);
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
        const iw9 = 9 * s, bh = (tch ? 24 : 15) * s, by0 = Math.round((bh - LH) / 2);
        const buttonWidth = headquarters ? tw(ul) : Math.max(tw(ul), tw(sl), tw('确认 +' + refund));
        const rowWidth = (buttonWidth + iw9 + 11 * s) * (headquarters ? 1 : 2) + (headquarters ? 0 : 3 * s);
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
        const wP = Math.max(rowWidth, tw(name) + 26 * s, ...stats.map(line => tw(line.text))) + mp * 2;
        const hP = mp * 2 + LH * (stats.length + 1) + 6 * s + bh, [px, py] = place(wP, hP);
        U.menuRect = { x: px, y: py, w: wP, h: hP };
        plate(px, py, wP, hP); text(name, px + mp, py + mp - s, COLR.amber);
        for (let i = 0; i < 3; i++) PX.icon(c, i <= level ? 'star' : 'starEmpty', px + wP - mp - (3 - i) * 6 * s, py + mp, s);
        stats.forEach((line, i) => text(line.text, px + mp, py + mp + LH * (i + 1) + s, line.color));
        const by = py + mp + LH * (stats.length + 1) + 6 * s;
        const bwf = headquarters ? wP - mp * 2 : Math.floor((wP - mp * 2 - 3 * s) / 2);
        const r = button(px + mp, by, bwf, bh, 'up', can, headquarters ? doHeadquartersUpgrade : () => doUpgrade(t), null, false);
        PX.icon(c, 'upgrade', px + mp + 4 * s, by + by0 + r.dy, s, can ? 1 : .4);
        text(ul, px + mp + 4 * s + iw9 + 3 * s, by + by0 + r.dy, building ? COLR.amber : can ? COLR.tx : maxed ? COLR.dim : COLR.red);
        if (!headquarters) {
          const sale = button(px + mp + bwf + 3 * s, by, bwf, bh, 'sell', true, () => { if (!m.sellArm) { m.sellArm = true; sfx('uiHover', t.x, t.z, .8); } else { buzz(16); doSell(t); } }, null, m.sellArm);
          PX.icon(c, 'sell', px + mp + bwf + 7 * s, by + by0 + sale.dy, s);
          text(sl, px + mp + bwf + 7 * s + iw9 + 3 * s, by + by0 + sale.dy, m.sellArm ? COLR.ember : COLR.tx);
        }
      }
      c.globalAlpha = 1;
    }
    if (hot !== U.hotBtn && hot) sfx('uiHover', CAM.x, CAM.z, .5);
    U.hotBtn = hot;
    if (U.armed && mouse && G.phase === 'play') { const l = towerVisualCopy(U.armed).name + '：点击地基建造', w = tw(l) + pad * 2; const xx = clamp(U.mx + 10 * s, 2 * s, W - w - 2 * s), yy = clamp(U.my + 10 * s, 2 * s, H - LH - pad * 2); plate(xx, yy, w, LH + pad * 2 - s, { bd: COLR.bdHi }); text(l, xx + pad, yy + pad - s, COLR.tx); }
    if (U.titleT < 7 && !U.menu) {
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
  U.init = initUI; U.update = update; U.draw = draw;
  return U;
})();
