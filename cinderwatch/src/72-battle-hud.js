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
