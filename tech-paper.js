(() => {
  const deck = document.querySelector('.tech-deck');
  const stage = document.getElementById('tech-deck-stage');
  const chapters = document.getElementById('techSections');
  const controls = deck.querySelector('.tech-deck-controls');
  const count = controls.querySelector('.tech-deck-count');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let cards = [];
  let current = 0;
  let finishExchange = () => {};
  let touchStart;

  function display() {
    cards.forEach((card, index) => { card.hidden = index !== current; });
    const title = cards[current].querySelector('h2').textContent;
    count.textContent = `${current + 1} / ${cards.length}`;
    count.setAttribute('aria-label', `第 ${current + 1} 张，共 ${cards.length} 张。${title}`);
  }

  function registerCards() {
    finishExchange();
    const active = cards[current];
    cards = [...stage.querySelectorAll('.tech-leaf')];
    const saved = cards.indexOf(active);
    current = saved < 0 ? Math.min(current, cards.length - 1) : saved;
    display();
    controls.hidden = cards.length < 2;
    deck.dataset.enhanced = '';
  }

  function switchCard(step) {
    if (cards.length < 2) return;
    finishExchange();
    const outgoing = cards[current];
    current = (current + step + cards.length) % cards.length;
    const incoming = cards[current];
    const moveFocus = outgoing.contains(document.activeElement);
    display();
    if (moveFocus) controls.querySelector(`[data-deck-step="${step}"]`).focus({ preventScroll: true });
    if (reducedMotion.matches || !incoming.animate) return;

    outgoing.hidden = false;
    outgoing.inert = true;
    outgoing.dataset.leaving = '';
    const slide = Math.min(145, stage.clientWidth * .34);
    const pull = outgoing.animate([
      { transform: 'none', zIndex: 3 },
      { transform: `translate3d(${-step * slide}px,-23px,24px) rotateY(${step * 25}deg) rotateZ(${-step * 11}deg)`, zIndex: 3, offset: .48 },
      { transform: `translate3d(${-step * slide * .74}px,6px,0) rotateY(${step * 18}deg) rotateZ(${-step * 8}deg)`, zIndex: 0, offset: .64 },
      { transform: `translate3d(${-step * 7}px,13px,0) rotateZ(${-step * 3}deg)`, zIndex: 0 },
    ], { duration: 480, easing: 'cubic-bezier(.3,.08,.24,1)', fill: 'both' });
    const lift = incoming.animate([
      { transform: `translate3d(${step * 14}px,15px,0) rotateY(${-step * 9}deg) rotateZ(${step * 4}deg)` },
      { transform: `translate3d(${-step * 4}px,-3px,0) rotateZ(${-step * 1}deg)`, offset: .78 },
      { transform: 'none' },
    ], { duration: 365, delay: 110, easing: 'cubic-bezier(.2,.6,.28,1)', fill: 'both' });

    const cleanup = () => {
      finishExchange = () => {};
      outgoing.hidden = true;
      outgoing.inert = false;
      delete outgoing.dataset.leaving;
      pull.cancel();
      lift.cancel();
    };
    finishExchange = cleanup;
    pull.onfinish = cleanup;
  }

  controls.querySelectorAll('[data-deck-step]').forEach(button => {
    button.addEventListener('click', () => switchCard(Number(button.dataset.deckStep)));
  });
  deck.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || event.target.closest('input, textarea, select, [contenteditable]')) return;
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      switchCard(event.key === 'ArrowLeft' ? -1 : 1);
    }
  });
  stage.addEventListener('pointerdown', event => {
    if (event.isPrimary && event.pointerType === 'touch' && !event.target.closest('a, button, input, select, textarea, pre, [contenteditable]')) {
      touchStart = { id: event.pointerId, x: event.clientX, y: event.clientY };
    }
  });
  stage.addEventListener('pointercancel', () => { touchStart = undefined; });
  stage.addEventListener('pointerup', event => {
    if (touchStart?.id !== event.pointerId) return;
    const x = event.clientX - touchStart.x;
    const y = event.clientY - touchStart.y;
    touchStart = undefined;
    if (Math.abs(x) > 45 && Math.abs(x) > Math.abs(y) * 1.4) switchCard(x < 0 ? 1 : -1);
  });
  function revealLinkedCard() {
    const index = cards.findIndex(card => card.id && `#${card.id}` === location.hash);
    if (index < 0) return;
    finishExchange();
    current = index;
    display();
    cards[current].scrollIntoView({ block: 'start', behavior: 'instant' });
  }

  reducedMotion.addEventListener('change', () => finishExchange());
  addEventListener('hashchange', revealLinkedCard);
  new MutationObserver(registerCards).observe(chapters, { childList: true });
  registerCards();
  revealLinkedCard();
})();
