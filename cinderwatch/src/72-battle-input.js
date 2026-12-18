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
