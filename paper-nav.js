(() => {
  const destinations = [
    ['index.html', '首页'], ['works.html', '作品'], ['tools.html', '工具'],
    ['about.html', '关于'], ['tech-overview.html', '技术揭秘'], ['index.html#contact', '联系'],
  ];
  const file = location.pathname.split('/').pop() || 'index.html';
  const group = {
    'parse.html': 'tools.html', 'Excel.html': 'tools.html', 'FortuneTeller.html': 'tools.html',
    'perler.html': 'tools.html', 'new3D.html': 'about.html',
  }[file] || file;
  let header = document.getElementById('navbar');
  const ownMenu = !header;
  if (ownMenu) {
    document.body.insertAdjacentHTML('afterbegin', `<header class="glass-nav" id="navbar">
      <div class="nav-inner">
        <a href="index.html" class="logo box-brand"><img src="box-mark.png" width="36" height="36" alt=""><span>纸盒人</span></a>
        <nav class="nav-links"></nav>
        <button type="button" class="nav-toggle" id="navToggle" aria-label="菜单"><span class="menu-bars" aria-hidden="true"></span></button>
      </div>
    </header>
    <div class="mobile-menu-overlay" id="mobileOverlay">
      <div class="mobile-menu-panel" id="mobilePanel">
        <button type="button" class="mobile-menu-close" id="mobileClose" aria-label="关闭菜单">×</button>
        <nav class="mobile-menu-links"></nav>
      </div>
    </div>`);
    header = document.getElementById('navbar');
  }
  const menu = document.getElementById('mobilePanel');
  const overlay = document.getElementById('mobileOverlay');
  const toggle = document.getElementById('navToggle');
  const close = document.getElementById('mobileClose');
  const lists = [header.querySelector('.nav-links'), menu.querySelector('.mobile-menu-links')];
  header.classList.add('paper-site-nav');
  menu.classList.add('paper-site-nav');
  toggle.setAttribute('aria-controls', menu.id);
  const brand = header.querySelector('.logo');
  if (!brand.querySelector('img')) {
    const mark = document.createElement('img');
    mark.src = 'box-mark.png';
    mark.alt = '';
    mark.width = mark.height = 36;
    brand.prepend(mark);
  }
  brand.classList.add('box-brand');

  for (const list of lists) {
    list.setAttribute('role', 'navigation');
    list.setAttribute('aria-label', '站点导航');
    list.replaceChildren(...destinations.map(([url, label]) => {
      const link = document.createElement('a');
      link.href = file === 'index.html' && url.endsWith('#contact') ? '#contact' : url;
      link.dataset.destination = url;
      link.textContent = label;
      return link;
    }));
  }
  function setCurrent() {
    const active = file === 'index.html' && location.hash === '#contact' ? 'index.html#contact' : group;
    for (const list of lists) for (const link of list.children) {
      if (link.dataset.destination === active) link.setAttribute('aria-current', active === file ? 'page' : 'location');
      else link.removeAttribute('aria-current');
    }
  }
  setCurrent();
  addEventListener('hashchange', setCurrent);
  addEventListener('popstate', setCurrent);

  if (ownMenu) {
    const showMenu = open => {
      overlay.classList.toggle('open', open);
      menu.classList.toggle('open', open);
      document.body.style.overflow = open ? 'hidden' : '';
    };
    toggle.addEventListener('click', () => showMenu(true));
    close.addEventListener('click', () => showMenu(false));
    overlay.addEventListener('click', event => { if (event.target === overlay) showMenu(false); });
  }
  lists[1].addEventListener('click', event => { if (event.target.closest('a')) close.click(); });
  addEventListener('keydown', event => {
    if (event.key === 'Escape' && menu.classList.contains('open')) close.click();
  });
  let expanded = false;
  function syncMenu() {
    const open = menu.classList.contains('open');
    toggle.setAttribute('aria-expanded', String(open));
    if (open !== expanded) (open ? close : toggle).focus({preventScroll:true});
    expanded = open;
  }
  new MutationObserver(syncMenu).observe(menu, {attributes:true, attributeFilter:['class']});
  syncMenu();
})();
