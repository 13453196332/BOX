
// Keep the original words available to assistive technology and use the HUD glyphs on screen.
function pixelDialogText(element, text, lines = [text]) {
  element.classList.add('pixel-dialog-text');
  const readable = document.createElement('span');
  readable.className = 'pixel-dialog-readable';
  readable.textContent = text;
  const color = getComputedStyle(element).color;
  const fragments = lines.map(line => {
    const canvas = document.createElement('canvas');
    canvas.className = 'pixel-dialog-glyphs';
    canvas.setAttribute('aria-hidden', 'true');
    const scale = 2, width = PX.measure(line);
    canvas.width = width * scale;
    canvas.height = PX.LINE * scale;
    canvas.style.width = `${width / PX.LINE}em`;
    PX.text(canvas.getContext('2d'), line, 0, 0, scale, color);
    return canvas;
  });
  element.replaceChildren(readable, ...fragments);
}

function pixelDialogLabels(dialog) {
  for (const element of dialog.querySelectorAll('[data-pixel-label]')) {
    if (element.classList.contains('pixel-dialog-text')) continue;
    const words = element.textContent.trim();
    const lines = Array.from(element.children, part => part.textContent.trim());
    pixelDialogText(element, words, lines.length ? lines : [words]);
  }
}
