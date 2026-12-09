(() => {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const playing = new WeakMap();
  function rise(el, direction = 1) {
    if (!el?.animate || reduced.matches) return;
    playing.get(el)?.cancel();
    const effect = el.animate([
      { transform: `perspective(900px) rotateX(${direction * -34}deg) translateY(10px)`, opacity: .52 },
      { transform: `perspective(900px) rotateX(${direction * 3}deg)`, opacity: 1, offset: .76 },
      { transform: 'none', opacity: 1 },
    ], { duration: 510, easing: 'cubic-bezier(.2,.72,.28,1)' });
    playing.set(el, effect);
  }
  document.addEventListener('paper:rise', event => rise(event.target));

  window.mountPaperDoorFade = () => {
    const shade = document.createElement('div');
    shade.className = 'harbor-door-shade';
    shade.setAttribute('aria-hidden', 'true');
    document.body.append(shade);
    let motion;
    return (to, duration) => {
      const from = Number(getComputedStyle(shade).opacity);
      motion?.cancel();
      shade.style.opacity = to;
      if (reduced.matches || !shade.animate || from === to) return Promise.resolve();
      motion = shade.animate([{opacity:from}, {opacity:to}], {duration, easing:'ease-in-out'});
      return motion.finished.catch(() => {});
    };
  };

  window.mountPaperCoast = (stage, area, send, ready) => {
    document.body.prepend(stage);
    document.body.classList.add('paper-coast');
    let queued = 0;
    const syncView = () => {
      if (!ready()) return;
      const range = document.documentElement.scrollHeight - innerHeight;
      const progress = range > 0 ? Math.min(1, Math.max(0, scrollY / range)) : 0;
      send('coast-progress', { progress });
    };
    const queueView = () => {
      if (!queued) queued = requestAnimationFrame(() => { queued = 0; syncView(); });
    };
    const syncVisibility = () => {
      if (ready()) send('visibility', { visible: !document.hidden });
    };
    addEventListener('scroll', queueView, { passive: true });
    addEventListener('resize', queueView);
    new ResizeObserver(queueView).observe(document.body);
    document.addEventListener('visibilitychange', syncVisibility);
    area.addEventListener('click', event => {
      if (!ready() || !event.detail || event.target.closest('a,button,summary,.hero-content,.harbor-directory')) return;
      const rect = stage.getBoundingClientRect();
      send('coast-pick', { x: (event.clientX - rect.left) / rect.width, y: (event.clientY - rect.top) / rect.height });
    });
    return () => { syncView(); syncVisibility(); };
  };

  const main = document.querySelector('main');
  if (!main) return;
  const page = location.pathname.split('/').pop();
  const town = ['about.html', 'tech-overview.html', 'new3D.html'].includes(page);
  const tools = ['tools.html', 'Excel.html', 'FortuneTeller.html', 'parse.html', 'perler.html'].includes(page);
  const works = page === 'works.html';
  if ((town || tools || works || page === 'life-weeks.html') && parent !== window && new URLSearchParams(location.search).get('harbor') === 'room') {
    document.body.classList.add('harbor-room-embedded');
    addEventListener('message', event => {
      if (event.source !== parent || event.data?.type !== 'harbor:theme') return;
      if (event.data.light) document.documentElement.dataset.theme = 'light';
      else delete document.documentElement.dataset.theme;
    });
    document.addEventListener('click', event => {
      const link = event.target.closest('a[href]');
      if (!link || link.hasAttribute('download') || event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const url = new URL(link.href);
      const base = new URL('.',location.href);
      if (url.protocol !== base.protocol || url.host !== base.host || url.pathname === location.pathname) return;
      const known = ['index.html','works.html','about.html','tech-overview.html','new3D.html','tools.html','parse.html','Excel.html','FortuneTeller.html','perler.html','life-weeks.html','cinderwatch/index.html'];
      if (!known.some(path => new URL(path,base).pathname === url.pathname)) return;
      event.preventDefault();
      parent.postMessage({type:'harbor:open',href:url.href},'*');
    });
  } else if (town || tools || works) {
    const forest = page === 'tech-overview.html';
    const stop = forest ? 'forest' : town ? 'town' : works ? 'pier' : 'tower';
    const archive = page === 'about.html';
    const room = archive ? 'archive' : town && !forest ? 'studio' : stop;
    const place = forest ? '展开拆解台' : archive ? '打开小屋门' : town ? '打开小镇屋门' : tools ? '打开灯塔门' : '打开工房门';
    if (!main.id) main.id = 'coast-room-content';
    const scene = document.createElement('section');
    scene.className = 'paper-page-scene';
    const stage = document.createElement('div');
    stage.className = 'coast-stage';
    stage.setAttribute('aria-hidden', 'true');
    stage.innerHTML = `<img class="harbor-poster" data-folded width="1024" height="510" alt="">
      <iframe title="纸艺海岸" tabindex="-1"></iframe>`;
    scene.innerHTML = `<button class="coast-local-pin" type="button" aria-controls="${main.id}" hidden>${place}</button>
      <nav aria-label="海岸地图"><a href="index.html#lighthouse" data-stop="tower">灯塔</a><a href="index.html#town" data-stop="town">小镇</a><a href="index.html#pier" data-stop="pier">码头</a><a href="index.html#contact">邮筒</a><a href="index.html#tech" data-stop="forest">森林</a></nav>
      <div class="paper-scene-actions"><button class="btn btn-primary" type="button" data-open-page>直接进入正文</button></div>`;
    const frame = stage.querySelector('iframe');
    const send = (type, payload) => frame.contentWindow?.postMessage({type:`foldcape:${type}`, ...payload}, '*');
    const pin = scene.querySelector('.coast-local-pin');
    const localLink = scene.querySelector(`[data-stop="${stop}"]`);
    let ready = false, loadTimeout, marker;
    function placePin() {
      if (!ready || !marker || document.body.classList.contains('archive-inside')) { pin.hidden = true; return; }
      const bounds = scene.getBoundingClientRect();
      const x = marker[0] * stage.clientWidth - bounds.left;
      const y = marker[1] * stage.clientHeight - bounds.top;
      const top = Math.max(128, 115 - bounds.top);
      const bottom = bounds.height - 104;
      pin.hidden = top > bottom;
      pin.style.left = `${Math.max(66, Math.min(bounds.width - 66, x))}px`;
      pin.style.top = `${Math.max(top, Math.min(bottom, y))}px`;
    }
    const cabinet = archive ? main.querySelector('.career-cabinet') : null;
    const fadeDoor = page === 'tech-overview.html' ? window.mountPaperDoorFade() : null;
    let doorTimer, entering=false, waitingForRoom=false, leaving=false;
    function showRoom(focus) {
      clearTimeout(doorTimer);
      entering=false;
      waitingForRoom=false;
      document.body.classList.add('archive-inside');
      void fadeDoor?.(0,235);
      placePin();
      if (!focus) return;
      scrollTo({top:0,behavior:'instant'});
      const heading = cabinet?.querySelector('h1') || main;
      heading.tabIndex = -1;
      heading.focus({preventScroll:true});
      if (!fadeDoor) rise(cabinet || main.querySelector('.works-grid,.tools-grid,.section-block,.tool-container,.preview-area,.canvas-wrap,.tech-container'));
    }
    async function enterRoom() {
      if (!entering) return;
      clearTimeout(doorTimer);
      entering=false;
      if (fadeDoor && ready && stage.dataset.handoff !== undefined && !reduced.matches) {
        waitingForRoom=true;
        await fadeDoor(1,170);
        if (!waitingForRoom) return;
      }
      if (!ready || stage.dataset.handoff === undefined || reduced.matches) {
        if (ready) send('archive-room', {inside:true});
        showRoom(true);
        return;
      }
      waitingForRoom=true;
      send('archive-room', {inside:true});
      doorTimer=setTimeout(() => showRoom(true), 900);
    }
    function approachRoom() {
      if (entering || waitingForRoom || document.body.classList.contains('archive-inside')) return;
      entering=true;
      if (!ready || stage.dataset.handoff === undefined || reduced.matches) { enterRoom(); return; }
      send('archive-door');
      doorTimer=setTimeout(enterRoom, 2500);
    }
    pin.addEventListener('click', approachRoom);
    localLink.setAttribute('aria-controls', main.id);
    localLink.addEventListener('click', event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      approachRoom();
    });
    addEventListener('scroll', placePin, {passive:true});
    addEventListener('resize', placePin);
    const syncCoast = window.mountPaperCoast(stage, scene, send, () => ready);
    function sceneFailed() {
      clearTimeout(loadTimeout);
      ready = false;
      delete stage.dataset.ready;
      delete stage.dataset.handoff;
      stage.dataset.scene = 'fallback';
      placePin();
      frame.removeAttribute('src');
      poster.src = forest ? 'harbor-overview.webp' : `harbor-${stop}.webp`;
      delete poster.dataset.folded;
    }
    function startScene() {
      loadTimeout = setTimeout(sceneFailed, 20000);
      frame.src = `tool-harbor-frame.html?mode=box&res=.72&room=${room}${dark()?'#night':''}`;
    }
    const syncMood = () => { if (ready) send('night', {night:document.documentElement.dataset.theme !== 'light'}); };
    window.addEventListener('message', event => {
      if (event.source !== frame.contentWindow) return;
      if (event.data?.type === 'foldcape:ready') {
        clearTimeout(loadTimeout);
        ready = true;
        send('focus', {id:stop});
        syncMood();
        syncCoast();
        if (document.body.classList.contains('archive-inside')) send('archive-room', {inside:true});
        stage.dataset.ready = '';
        const blend = !reduced.matches && poster.naturalWidth && frame.animate?.([{opacity:0},{opacity:1}],{duration:180,easing:'ease-out'});
        Promise.resolve(blend?.finished).catch(() => {}).then(() => {
          if (!ready) return;
          stage.dataset.handoff = '';
          send('reveal');
        });
      } else if (event.data?.type === 'foldcape:error') {
        sceneFailed();
      } else if (ready && event.data?.type === 'foldcape:archive-view' && event.data.inside && waitingForRoom) {
        showRoom(true);
      } else if (ready && event.data?.type === 'foldcape:archive-view' && !event.data.inside && leaving) {
        finishLeaving();
      } else if (ready && event.data?.type === 'foldcape:archive-door-open') {
        enterRoom();
      } else if (ready && event.data?.type === 'foldcape:markers') {
        marker = event.data.markers?.archive;
        placePin();
      } else if (ready && event.data?.type === 'foldcape:stop-click') {
        const clicked = event.data.id;
        if (clicked === stop) approachRoom();
        else if (clicked === 'tower') location.assign('index.html#lighthouse');
        else if (clicked === 'town') location.assign('index.html#town');
        else if (clicked === 'pier') location.assign('index.html#pier');
        else if (clicked === 'post') location.assign('index.html#contact');
        else if (clicked === 'forest') location.assign('index.html#tech');
      }
    });
    new MutationObserver(syncMood).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
    scene.querySelector('[data-open-page]').addEventListener('click', () => {
      if (entering || waitingForRoom) return;
      entering=true;
      enterRoom();
    });
    main.before(scene);
    const poster = stage.querySelector('.harbor-poster');
    const dark = () => document.documentElement.dataset.theme !== 'light';
    const shape = frame.clientWidth / frame.clientHeight < .93 ? 'narrow' : 'wide';
    poster.src = `harbor-folded-${shape}-${dark()?'night':'day'}.webp`;
    const deadline = new Promise(resolve => setTimeout(resolve, 500));
    Promise.race([poster.decode?.().catch(() => {}), deadline]).then(() => {
      requestAnimationFrame(() => requestAnimationFrame(startScene));
    });
    const returnLink = document.createElement('a');
    returnLink.className = 'paper-return btn btn-ghost btn-sm';
    returnLink.href = forest ? 'index.html#tech' : town ? 'index.html#town' : works ? 'index.html#pier' : 'index.html#lighthouse';
    const arrow = document.createElement('span');
    arrow.setAttribute('aria-hidden', 'true');
    arrow.textContent = '←';
    returnLink.append(arrow, town ? '返回海岸小镇' : works ? '返回作品码头' : '返回工具灯台');
    const row = document.createElement('div');
    row.className = 'paper-return-row';
    row.append(returnLink);
    if (archive) {
      document.body.classList.add('archive-room-page');
      const openLinkedRoom = () => {
        const id = location.hash === '#work-records' ? 'experience' : location.hash.slice(1);
        if (!document.getElementById(id)?.matches('.career-drawer')) return;
        showRoom(false);
        if (ready) send('archive-room', {inside:true});
      };
      openLinkedRoom();
      addEventListener('hashchange', openLinkedRoom, {capture:true});
    } else {
      const exit = document.createElement('button');
      exit.type = 'button';
      exit.className = 'archive-exit btn btn-ghost btn-sm';
      exit.textContent = forest ? '返回森林' : tools ? '返回灯塔外' : works ? '返回码头' : '返回小镇';
      row.append(exit);
    }
    function finishLeaving() {
      clearTimeout(doorTimer);
      leaving=false;
      void fadeDoor?.(0,235);
      placePin();
      (pin.hidden ? localLink : pin).focus({preventScroll:true});
    }
    (cabinet || row).querySelector('.archive-exit').addEventListener('click', async () => {
      if (leaving) return;
      leaving=Boolean(fadeDoor && ready && stage.dataset.handoff !== undefined && !reduced.matches);
      if (leaving) await fadeDoor(1,155);
      document.body.classList.remove('archive-inside');
      scrollTo({top:0,behavior:'instant'});
      if (ready) send('archive-room', {inside:false});
      if (leaving && ready) doorTimer=setTimeout(finishLeaving,650);
      else finishLeaving();
    });
    main.prepend(row);
  }

  // The existing visibility observers still decide when each section enters.
  const watched = new WeakSet();
  const watch = node => {
    if (!node.matches('.fade-in-up') || watched.has(node)) return;
    watched.add(node);
    node.dataset.paperEntrance = '';
  };
  main.querySelectorAll('.fade-in-up').forEach(watch);
  new MutationObserver(records => {
    for (const record of records) for (const node of record.addedNodes) {
      if (node.nodeType !== 1) continue;
      watch(node);
      node.querySelectorAll('.fade-in-up').forEach(watch);
    }
  }).observe(main, { childList: true, subtree: true });

  const contents = document.querySelector('.paper-contents');
  const sections = contents && [...contents.querySelectorAll('a[href^="#"]')];
  for (const link of sections || []) link.addEventListener('click', () => {
    for (const item of sections) item.removeAttribute('aria-current');
    link.setAttribute('aria-current', 'location');
    const panel = document.getElementById(link.hash.slice(1));
    panel?.querySelector('.section-header')?.dispatchEvent(new Event('paper:rise', { bubbles: true }));
  });

  const diagram = document.querySelector('.arch-diagram');
  const detail = document.getElementById('arch-detail');
  if (diagram && detail) {
    const buttons = [...diagram.querySelectorAll('button[data-detail]')];
    function select(button) {
      for (const item of buttons) item.setAttribute('aria-pressed', String(item === button));
      detail.textContent = button.dataset.detail;
      rise(detail);
    }
    for (const button of buttons) button.addEventListener('click', () => select(button));
  }
})();
