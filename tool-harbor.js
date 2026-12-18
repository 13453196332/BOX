(() => {
  const hero = document.getElementById('tool-harbor');
  const frame = document.getElementById('harbor-frame');
  const stage = frame.parentElement;
  const poster = stage.querySelector('.harbor-poster');
  const fadeDoor = window.mountPaperDoorFade();
  let leaving, outdoorTimer, stagedContent;
  function revealCoast() {
    clearTimeout(outdoorTimer);
    outdoorTimer=undefined;
    void fadeDoor(0,235);
  }
  const room = document.getElementById('harbor-room');
  const title = document.getElementById('harbor-room-title');
  const links = document.getElementById('harbor-room-links');
  const exit = document.getElementById('harbor-room-exit');
  let content = document.getElementById('harbor-room-content');
  const routes = [...hero.querySelectorAll('[data-harbor-stop]')];
  const signs = {tower:document.getElementById('harbor-pin'), ...Object.fromEntries([...hero.querySelectorAll('[data-map-pin]')].map(sign => [sign.dataset.mapPin, sign]))};
  const contact = document.getElementById('contact');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const entries = {
    '#lighthouse': ['tower','工具目录','tools.html'],
    '#parse': ['tower','编码解析器','parse.html'],
    '#excel': ['tower','Excel 数据合并','Excel.html'],
    '#food': ['tower','今天吃什么','FortuneTeller.html'],
    '#perler': ['tower','拼豆图纸生成器','perler.html'],
    '#life-weeks': ['tower','人生 4000 周','life-weeks.html'],
    '#town': ['town','个人档案','about.html'],
    '#tech': ['forest','技术揭秘','tech-overview.html'],
    '#tech-visual': ['forest','画面怎么做','tech-overview.html','#visual'],
    '#tech-interaction': ['forest','交互怎么接','tech-overview.html','#interaction'],
    '#tech-data': ['forest','数据怎么来','tech-overview.html','#data'],

    '#pier': ['pier','作品图鉴','works.html'],
    '#game': ['pier','余烬守望','cinderwatch/index.html'],
  };
  const buildings = {tower:['#lighthouse','工具灯台'],town:['#town','个人档案'],forest:['#tech','松林拆解台'],pier:['#pier','作品码头']};
  const aliases = {'#tools':'#lighthouse','#works':'#pier','#exhibit':'#town'};
  const baseURL = new URL('.', location.href);
  const dark = () => document.documentElement.dataset.theme !== 'light';
  const send = (type, payload) => frame.contentWindow?.postMessage({type:`foldcape:${type}`, ...payload}, '*');
  const bench = document.getElementById('harbor-bench');
  const benchLinks = bench.querySelector('nav');
  const paper = document.getElementById('bench-paper');
  const paperTitle = document.getElementById('bench-paper-title');
  const paperNumber = document.getElementById('bench-paper-number');
  const paperNotes = document.getElementById('bench-paper-notes');
  const chapters = ['visual','interaction','data'];
  const paperChapter = hash => chapters.find(chapter => hash === `#tech-${chapter}`);
  let paperToken = 0, paperTimer, paperMotion, paperOrigin, paperClosing = false;
  function clearPaper() {
    ++paperToken;
    clearTimeout(paperTimer);
    paperMotion?.cancel();
    paperOrigin = undefined;
    paperClosing = false;
    paper.hidden = true;
  }
  function revealPaper(token, corners) {
    if (!paperChapter(route) || token !== paperToken || !paper.hidden) return;
    clearTimeout(paperTimer);
    paper.hidden = false;
    if (!reduced.matches && corners?.length === 4 && paper.animate) {
      const view = frame.getBoundingClientRect(), rect = paper.getBoundingClientRect();
      const xs = corners.map(([x]) => view.left + x * view.width);
      const ys = corners.map(([,y]) => view.top + y * view.height);
      const x = Math.min(...xs), y = Math.min(...ys);
      if ([...xs,...ys].every(Number.isFinite) && rect.width && rect.height) {
        const sx = Math.max(.08,(Math.max(...xs)-x)/rect.width);
        const sy = Math.max(.08,(Math.max(...ys)-y)/rect.height);
        paperOrigin = `translate(${x-rect.left}px,${y-rect.top}px) scale(${sx},${sy}) skewY(4deg)`;
        paperMotion = paper.animate([
          {transform:paperOrigin,opacity:0},
          {transform:'none',opacity:1},
        ],{duration:420,easing:'cubic-bezier(.2,.72,.26,1)'});
      }
    }
    paperTitle.focus({preventScroll:true});
  }
  function openPaper() {
    const chapter = paperChapter(route);
    paperTitle.textContent = entries[route][1];
    paperNumber.textContent = `0${chapters.indexOf(chapter)+1} / 制作图纸`;
    paperNotes.replaceChildren(document.getElementById(`bench-notes-${chapter}`).content.cloneNode(true));
    paper.scrollTop = 0;
    const live = ready && stage.dataset.handoff !== undefined;
    if (live) send('bench-detail',{token:paperToken,chapter});
    if (!live || reduced.matches) {
      revealPaper(paperToken);
      return;
    }
    const token = paperToken;
    paperTimer = setTimeout(() => revealPaper(token),2200);
  }
  function openBench() {
    benchLinks.inert = ready && stage.dataset.handoff !== undefined && !reduced.matches;
    if (ready) send('bench',{open:true});
  }
  let ready = false, markers, route = '', inside = '', pending, timer, loadTimer, returnFocus;
  stage.classList.add('coast-stage');
  const syncCoast = window.mountPaperCoast(stage, hero, send, () => ready && !inside);

  function routeFor(href) {
    let url;
    try { url = new URL(href, location.href); } catch { return null; }
    if (url.protocol !== baseURL.protocol || url.host !== baseURL.host) return null;
    if (url.pathname === location.pathname || url.pathname === new URL('index.html', baseURL).pathname) {
      const hash = aliases[url.hash] || url.hash;
      return !hash || hash === '#tool-harbor' ? {hash:''} : hash === '#contact' || Object.hasOwn(entries,hash) ? {hash} : null;
    }
    for (const [hash,entry] of Object.entries(entries)) {
      if (url.pathname === new URL(entry[2],baseURL).pathname) {
        const chapter = hash === '#tech' && chapters.find(id => url.hash === `#${id}`);
        return chapter ? {hash:`#tech-${chapter}`} : {hash, fragment:url.hash};
      }
    }
    return null;
  }

  function placeSigns() {
    const minY = hero.clientWidth <= 760 ? hero.querySelector('.hero-content').offsetTop + hero.querySelector('.hero-content').offsetHeight + 47 : 122;
    const maxY = hero.querySelector('.harbor-route').offsetTop - 7;
    const base = stage.getBoundingClientRect().top - hero.getBoundingClientRect().top;
    for (const [id,sign] of Object.entries(signs)) {
      const [x,y] = markers?.[id] || [];
      const projected = ready && Number.isFinite(x) && Number.isFinite(y);
      if (id !== 'tower') sign.hidden = !projected || Boolean(pending || inside) || x < .10 || x > .94 || y < (id==='forest' ? .015 : .09) || y > .9 || (id==='post' && route && route!=='#contact');
      else sign.dataset.offscreen = String(Boolean(pending || inside) || (projected && (x < .025 || x > .98)));
      if (!projected) continue;
      sign.style.setProperty('--pin-x',`${Math.max(70,Math.min(frame.clientWidth-70,x*frame.clientWidth))}px`);
      sign.style.setProperty('--pin-y',`${Math.max(id==='forest' && hero.clientWidth>760 ? 168 : minY,Math.min(maxY,base+y*frame.clientHeight+10))}px`);
    }
  }

  function syncContentMood() {
    content.contentWindow?.postMessage({type:'harbor:theme',light:!dark()}, '*');
  }
  function showRoom(id, fragment) {
    if (entries[route]?.[0] !== id) return;
    cancelPending();
    inside = id;
    hero.hidden = true;
    room.hidden = false;
    room.classList.toggle('harbor-battle', route === '#game');
    room.dataset.building = id;
    document.body.classList.add('harbor-indoors');
    title.textContent = buildings[id][1];
    links.replaceChildren(...Object.entries(entries).filter(([hash,entry]) => entry[0] === id && hash !== '#tech').map(([hash,[,label]]) => {
      const a = document.createElement('a');
      a.href = hash;
      a.textContent = label;
      if (hash === route) a.setAttribute('aria-current','location');
      return a;
    }));
    links.hidden = links.childElementCount < 2;
    const gameRoom = route === '#game';
    const gameOnline = gameRoom && /^https?:$/.test(baseURL.protocol);
    const childURL = new URL(gameOnline ? 'cinderwatch/play.html' : entries[route][2], baseURL);
    childURL.searchParams.set('harbor',gameRoom ? 'game' : 'room');
    if (fragment || entries[route][3]) childURL.hash = fragment || entries[route][3];
    exit.textContent = id==='forest' ? '← 返回拆解台' : '← 返回海岸';
    stagedContent?.remove();
    stagedContent = undefined;
    const next = content.cloneNode(false);
    next.title = entries[route][1];
    if (!gameRoom) next.dataset.loading = '';
    const keepCurrent = !gameRoom && content.hasAttribute('src') && !content.hasAttribute('data-loading') &&
      (route === '#tech' || new URL(content.src).pathname.endsWith('/tech-overview.html'));
    next.addEventListener('load', () => {
      if (stagedContent === next) {
        content.remove();
        next.id = 'harbor-room-content';
        content = next;
        stagedContent = undefined;
      }
      if (content !== next) return;
      syncContentMood();
      delete next.dataset.loading;
    }, {once:true});
    next.src = childURL.href;
    if (keepCurrent) {
      next.id = 'harbor-room-staged';
      stagedContent = next;
      content.after(next);
    } else {
      content.replaceWith(next);
      content = next;
    }
    title.focus({preventScroll:true});
    scrollTo({top:0,behavior:'instant'});
    revealCoast();
  }
  function cancelPending() {
    clearTimeout(timer);
    pending = undefined;
    delete hero.dataset.entering;
  }
  function leaveRoom() {
    stagedContent?.remove();
    stagedContent = undefined;
    const id = inside || pending?.id;
    cancelPending();
    if (ready && id && id !== 'forest') send('archive-room',{id,inside:false});
    if (inside) {
      const empty = content.cloneNode(false);
      empty.removeAttribute('src');
      content.replaceWith(empty);
      content = empty;
    }
    inside = '';
    hero.hidden = false;
    room.hidden = true;
    document.body.classList.remove('harbor-indoors');
  }
  async function enterRoom(request) {
    if (pending !== request || request.phase !== 'door') return;
    clearTimeout(timer);
    if (!ready || stage.dataset.handoff === undefined) { showRoom(request.id,request.fragment); return; }
    request.phase = 'cover';
    if (!reduced.matches) await fadeDoor(1,170);
    if (pending !== request) return;
    request.phase = 'inside';
    send('archive-room',{id:request.id,inside:true});
    timer = setTimeout(() => { if (pending === request) showRoom(request.id,request.fragment); },1000);
  }
  function show(hash, {push=false,focus=false,fragment='',covered=false}={}) {
    hash = aliases[hash] || hash;
    const entry = entries[hash];
    if (!entry && hash !== '#contact') hash = '';
    if (!covered && inside && inside !== 'forest' && inside !== entry?.[0] && ready && !reduced.matches) {
      const transition = leaving = {};
      void fadeDoor(1,155).then(() => {
        if (leaving === transition) show(hash,{push,focus,fragment,covered:true});
      });
      return;
    }
    const cancelledExit = leaving && !covered;
    leaving = undefined;
    if (covered) {
      clearTimeout(outdoorTimer);
      outdoorTimer = setTimeout(revealCoast,650);
    } else if (cancelledExit || pending?.phase === 'cover' || pending?.phase === 'inside') revealCoast();
    if (push && location.hash !== hash) history.pushState({harborFragment:fragment},'',hash || location.pathname + location.search);
    if (route === hash && (inside || pending || paperChapter(hash)) && !fragment) return;
    clearPaper();
    route = hash;
    const id = entry?.[0] || (hash === '#contact' ? 'post' : '');
    hero.dataset.stop = id;
    contact.hidden = id !== 'post';
    bench.hidden = hash !== '#tech' || Boolean(fragment);
    if (ready && id !== 'forest') send('bench',{open:false});
    for (const a of routes) {
      if (a.dataset.harborStop === id) a.setAttribute('aria-current','location');
      else a.removeAttribute('aria-current');
    }
    if (hash === '#tech' && !fragment) {
      leaveRoom();
      openBench();
      bench.querySelector('h2').focus({preventScroll:true});
    } else if (paperChapter(hash)) {
      leaveRoom();
      openPaper();
    } else if (id === 'forest') {
      if (inside !== 'forest') leaveRoom();
      if (ready) send('bench',{open:true});
      showRoom(id,fragment);
    } else if (entry) {
      if (inside === id) { showRoom(id,fragment); return; }
      leaveRoom();
      const request = pending = {id,fragment,phase:'door'};
      hero.dataset.entering = id;
      if (ready && stage.dataset.handoff !== undefined && !reduced.matches) {
        send('archive-door',{id});
        timer = setTimeout(() => enterRoom(request),3000);
      } else enterRoom(request);
    } else {
      leaveRoom();
      if (ready) send('focus',{id});
      if (focus) {
        if (id) contact.querySelector('button')?.focus({preventScroll:true});
        else if (returnFocus?.isConnected && !returnFocus.hidden) returnFocus.focus({preventScroll:true});
      }
    }
    placeSigns();
  }
  const close = () => show('',{push:true,focus:true});
  exit.addEventListener('click', () => {
    if (inside === 'forest') show('#tech',{push:true,focus:true});
    else close();
  });
  bench.querySelector('button').addEventListener('click',close);
  function backToScroll() {
    if (paperClosing) return;
    const finish = () => show('#tech',{push:true,focus:true});
    if (paper.hidden || !paperOrigin || reduced.matches) { finish(); return; }
    paperClosing = true;
    const token = paperToken;
    const style = getComputedStyle(paper);
    const start = {transform:style.transform,opacity:style.opacity};
    paperMotion?.cancel();
    paperMotion = paper.animate([start,{transform:paperOrigin,opacity:0}],{
      duration:240,easing:'cubic-bezier(.45,0,.75,.35)',fill:'forwards',
    });
    paperMotion.finished.then(() => { if (token === paperToken) finish(); }, () => {});
  }
  document.getElementById('bench-paper-close').addEventListener('click',backToScroll);
  paper.addEventListener('click',event => event.stopPropagation());
  contact.querySelector('[data-stop-close]').addEventListener('click',close);
  document.addEventListener('keydown',event => {
    if (event.key==='Escape' && route) (paperChapter(route) ? backToScroll : close)();
  });
  document.addEventListener('click',event => {
    if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = event.target.closest('a[href]');
    const target = link && routeFor(link.href);
    if (!target) return;
    event.preventDefault();
    if (!inside && !pending) returnFocus = link;
    show(target.hash,{push:true,focus:true,fragment:target.fragment});
    if (!target.hash && link.closest('.paper-colophon')) {
      hero.querySelector('h1').focus({preventScroll:true});
      scrollTo({top:0,behavior:reduced.matches?'instant':'smooth'});
    }
  });
  document.querySelectorAll('.hero-actions a').forEach(a => {
    const target = routeFor(a.href);
    if (target?.hash) a.href = target.hash;
  });
  for (const [id,sign] of Object.entries(signs)) sign.addEventListener('click',event => {
    event.preventDefault();
    if (pending?.id === id) return;
    returnFocus = sign;
    if (id === 'post' && route === '#contact') close();
    else show(id === 'post' ? '#contact' : buildings[id][0],{push:true,focus:true});
  });
  function restore() { show(location.hash,{fragment:history.state?.harborFragment}); }
  window.addEventListener('popstate',restore);
  window.addEventListener('hashchange',restore);
  const syncMood = () => { if (ready) send('night',{night:dark()}); syncContentMood(); };
  new MutationObserver(syncMood).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
  function sceneFailed() {
    clearTimeout(loadTimer);
    ready = false;
    benchLinks.inert = false;
    stage.dataset.scene = 'fallback';
    delete stage.dataset.ready;
    delete stage.dataset.handoff;
    poster.src = 'harbor-overview.webp';
    delete poster.dataset.folded;
    frame.removeAttribute('src');
    if (pending) showRoom(pending.id,pending.fragment);
    if (paperChapter(route)) revealPaper(paperToken);
    placeSigns();
  }
  window.addEventListener('message',event => {
    if (!event.data) return;
    const {type,id} = event.data;
    if (event.source === content.contentWindow) {
      if (type === 'harbor:battle-home' && route === '#game') close();
      else if (type === 'harbor:open' && inside && typeof event.data.href === 'string') {
        const target = routeFor(event.data.href);
        if (target) show(target.hash,{push:true,focus:true,fragment:target.fragment});
      }
      return;
    }
    if (event.source !== frame.contentWindow) return;
    if (type === 'foldcape:ready') {
      clearTimeout(loadTimer);
      ready = true;
      syncMood();
      if (!inside) send('focus',{id:route==='#contact'?'post':''});
      syncCoast();
      if (inside) send('visibility',{visible:!document.hidden});
      stage.dataset.ready = '';
      const blend = !reduced.matches && !inside && poster.naturalWidth && frame.animate?.([{opacity:0},{opacity:1}],{duration:180,easing:'ease-out'});
      Promise.resolve(blend?.finished).catch(()=>{}).then(()=>{
        if (!ready) return;
        stage.dataset.handoff = '';
        send('reveal');
        if (paperChapter(route)) {
          if (paper.hidden) openPaper();
          else send('bench-detail',{token:paperToken,chapter:paperChapter(route)});
        } else if (entries[route]?.[0] === 'forest') openBench();
        else if (inside) send('archive-room',{id:inside,inside:true});
      });
    } else if (type === 'foldcape:error') sceneFailed();
    else if (type === 'foldcape:bench-ready' && ready) benchLinks.inert = false;
    else if (type === 'foldcape:bench-paper' && ready) revealPaper(event.data.token,event.data.corners);
    else if (ready && type === 'foldcape:archive-door-open' && pending?.id === id && pending.phase === 'door') enterRoom(pending);
    else if (ready && type === 'foldcape:archive-view' && event.data.inside && pending?.id === id && pending.phase === 'inside') showRoom(id,pending.fragment);
    else if (ready && type === 'foldcape:archive-view' && !event.data.inside && outdoorTimer !== undefined) revealCoast();
    else if (ready && type === 'foldcape:stop-click' && !inside && !pending) {
      if (route === '#tech' && /^forest-(visual|interaction|data)$/.test(id)) show(`#tech-${id.slice(7)}`,{push:true,focus:true});
      else if (id === 'post') show('#contact',{push:true,focus:true});
      else if (Object.hasOwn(buildings,id)) { returnFocus=routes.find(link=>link.dataset.harborStop===id); show(buildings[id][0],{push:true}); }
    } else if (ready && type === 'foldcape:markers') { markers=event.data.markers; placeSigns(); }
  });
  document.addEventListener('visibilitychange',()=>{if (ready && inside) send('visibility',{visible:!document.hidden});});
  window.addEventListener('resize',placeSigns);
  const shape = frame.clientWidth/frame.clientHeight < .93 ? 'narrow' : 'wide';
  poster.src = `harbor-folded-${shape}-${dark()?'night':'day'}.webp`;
  restore();
  const deadline = new Promise(resolve=>setTimeout(resolve,500));
  Promise.race([poster.decode?.().catch(()=>{}),deadline]).then(()=>{
    requestAnimationFrame(()=>requestAnimationFrame(()=>{
      loadTimer = setTimeout(sceneFailed,20000);
      frame.src = `${frame.dataset.src}&room=home&res=.72${dark()?'#night':''}`;
    }));
  });
})();
