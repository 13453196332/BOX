(() => {
  const cabinet = document.querySelector('.career-cabinet');
  const dialog = cabinet?.querySelector('.archive-dialog');
  if (!dialog?.showModal) return;
  const drawers = [...cabinet.querySelectorAll('.career-drawer')];
  const spread = dialog.querySelector('.archive-spread');
  const pages = dialog.querySelector('.archive-pages');
  const close = dialog.querySelector('.archive-close');
  const flight = dialog.querySelector('.archive-flight');
  const cover = spread.querySelector('.archive-cover');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const handArt = new Image();
  handArt.src = 'archive-hand.svg';
  const handReady = handArt.decode?.().catch(() => {});
  let current, closedForPrint;

  function revealDrawer() {
    delete dialog.dataset.phase;
    close.focus({ preventScroll: true });
  }

  // Only the current opening can advance the sequence, even after a rapid close and reopen.
  async function playOpening(opening) {
    await handReady;
    if (current !== opening || !dialog.open || dialog.dataset.phase !== 'prepare') return;
    for (const [phase, target, name] of [
      ['extract', flight, 'archive-extract'],
      ['unfold', cover, 'archive-unfold'],
    ]) {
      dialog.dataset.phase = phase;
      const animation = target.getAnimations().find(item => item.animationName === name);
      await animation?.finished.catch(() => {});
      if (current !== opening || !dialog.open || dialog.dataset.phase !== phase) return;
    }
    revealDrawer();
  }

  drawers.forEach(drawer => drawer.firstElementChild.setAttribute('aria-haspopup', 'dialog'));

  function restore() {
    if (!current) return;
    const { drawer, folder, trigger } = current;
    drawer.append(folder);
    delete drawer.dataset.selected;
    delete dialog.dataset.phase;
    current = undefined;
    trigger.focus({ preventScroll: true });
  }

  function openDrawer(drawer, animate) {
    if (closedForPrint || (dialog.open && current?.drawer === drawer)) return;
    if (dialog.open) dialog.close();
    restore();
    const trigger = drawer.firstElementChild;
    const folder = drawer.querySelector('.drawer-folder');
    const title = folder.querySelector('h3');
    const opening = current = { drawer, folder, trigger };
    drawer.open = false;
    trigger.focus({ preventScroll: true });
    drawer.dataset.selected = '';
    dialog.setAttribute('aria-labelledby', title.id);
    dialog.style.setProperty('--tab', getComputedStyle(drawer).getPropertyValue('--tab'));
    dialog.querySelectorAll('.archive-cover span').forEach(label => { label.textContent = title.textContent; });
    pages.append(folder);
    pages.scrollTop = 0;
    const shouldAnimate = animate && !motion.matches && typeof flight.getAnimations === 'function';
    if (shouldAnimate) dialog.dataset.phase = 'prepare';
    dialog.showModal();
    if (shouldAnimate) {
      const grip = trigger.querySelector('.drawer-pull').getBoundingClientRect();
      const target = spread.getBoundingClientRect();
      const x = grip.left + grip.width / 2;
      const y = grip.top + grip.height / 2;
      dialog.style.setProperty('--grip-x', `${x}px`);
      dialog.style.setProperty('--grip-y', `${y}px`);
      dialog.style.setProperty('--travel-x', `${target.left + target.width / 2 - x}px`);
      dialog.style.setProperty('--travel-y', `${target.top + target.height / 2 - y}px`);
      dialog.style.setProperty('--cover-w', `${target.width}px`);
      dialog.style.setProperty('--cover-h', `${target.height}px`);
      void playOpening(opening);
    } else revealDrawer();
  }

  cabinet.addEventListener('click', event => {
    const summary = event.target.closest('summary');
    if (!summary) return;
    if (summary.parentElement.classList.contains('experience-file')) {
      summary.closest('.experience-files').dataset.interacted = '';
    } else if (summary.classList.contains('drawer-front')) {
      event.preventDefault();
      openDrawer(summary.parentElement, true);
    }
  });

  close.addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
  dialog.addEventListener('close', () => { if (!dialog.open) restore(); });
  motion.addEventListener('change', event => {
    if (event.matches && dialog.open && dialog.dataset.phase) revealDrawer();
  });

  function openLinkedDrawer() {
    const id = location.hash === '#work-records' ? 'experience' : location.hash.slice(1);
    const drawer = drawers.find(item => item.id === id);
    if (!drawer) return;
    drawer.scrollIntoView({ behavior: 'instant' });
    openDrawer(drawer, false);
  }
  addEventListener('hashchange', openLinkedDrawer);
  openLinkedDrawer();

  addEventListener('beforeprint', () => {
    if (closedForPrint) return;
    if (current) current.drawer.append(current.folder);
    delete dialog.dataset.phase;
    closedForPrint = [...cabinet.querySelectorAll('details:not([open])')];
    closedForPrint.forEach(item => { item.open = true; });
  });
  addEventListener('afterprint', () => {
    closedForPrint?.forEach(item => { item.open = false; });
    closedForPrint = undefined;
    if (dialog.open && current) {
      pages.append(current.folder);
      close.focus({ preventScroll: true });
    }
  });
})();
