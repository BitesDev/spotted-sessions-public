// Separate photographic planes reuse the original framing. The poster is also the no-JS view.
const cover = document.querySelector('.hero');
const camera = cover.querySelector('.portrait-camera');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const finePointer = matchMedia('(hover: hover) and (pointer: fine)');
const connection = navigator.connection;
let disposePortrait = () => {};

function startPortrait() {
  disposePortrait();
  if (reduced.matches || connection?.saveData || ['2g', 'slow-2g'].includes(connection?.effectiveType) || !('IntersectionObserver' in window)) return;

  const controller = new AbortController();
  const listen = { passive: true, signal: controller.signal };
  const axes = ['x', 'y', 'scroll'].map(() => ({ value: 0, target: 0, velocity: 0 }));
  const [x, y, scroll] = axes;
  let visible = false, ready = false, loading = false, frame = 0, last = 0;
  let layers = [];

  function stop() {
    cancelAnimationFrame(frame);
    frame = 0;
    last = 0;
  }

  function draw(time) {
    frame = 0;
    const dt = Math.min((time - (last || time - 16)) / 1000, .032);
    last = time;
    let moving = false;
    for (const axis of axes) {
      axis.velocity += ((axis.target - axis.value) * 135 - 23 * axis.velocity) * dt;
      axis.value += axis.velocity * dt;
      if (Math.abs(axis.target - axis.value) + Math.abs(axis.velocity) > .003) moving = true;
      else { axis.value = axis.target; axis.velocity = 0; }
    }
    const pixels = value => value.toFixed(2) + 'px';
    cover.style.setProperty('--back-x', pixels(-x.value * 6.5));
    cover.style.setProperty('--back-y', pixels(-y.value * 3 - scroll.value * 7));
    cover.style.setProperty('--front-x', pixels(x.value * 2.8));
    cover.style.setProperty('--front-y', pixels(y.value * 2 + scroll.value * 4));
    cover.style.setProperty('--type-angle', (-x.value * 2.4).toFixed(2) + 'deg');
    if (moving) schedule();
    else last = 0;
  }

  function schedule() {
    if (ready && visible && !document.hidden && !frame) frame = requestAnimationFrame(draw);
  }

  function readScroll() {
    if (!visible || document.hidden) return;
    const rect = cover.getBoundingClientRect();
    scroll.target = Math.max(0, Math.min(1, -rect.top / Math.max(1,rect.height * .72)));
    schedule();
  }

  async function load() {
    if (loading) return;
    loading = true;
    try {
      layers = await Promise.all([
        ['depth-back', 'fondo-cabina.webp'],
        ['depth-artist', 'redboi-primer-plano.webp']
      ].map(async ([className, file]) => {
        const image = new Image(810,1100);
        image.className = className;
        image.alt = '';
        image.setAttribute('aria-hidden','true');
        image.fetchPriority = 'low';
        image.src = new URL('./assets/' + file, import.meta.url).href;
        await image.decode();
        return image;
      }));
      if (controller.signal.aborted) return;
      camera.append(...layers);
      ready = true;
      readScroll();
    } catch { /* The original photograph remains visible when depth is unavailable. */ }
  }

  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) { void load(); readScroll(); }
    else stop();
  });
  observer.observe(cover);
  window.addEventListener('scroll', readScroll, listen);
  window.addEventListener('resize', readScroll, listen);
  document.addEventListener('visibilitychange', () => document.hidden ? stop() : readScroll(), listen);
  if (finePointer.matches) {
    cover.addEventListener('pointermove', event => {
      if (event.pointerType === 'touch') return;
      const bounds = cover.getBoundingClientRect();
      x.target = 2 * (event.clientX - bounds.left) / bounds.width - 1;
      y.target = 2 * (event.clientY - bounds.top) / bounds.height - 1;
      schedule();
    }, listen);
    cover.addEventListener('pointerleave', () => { x.target = y.target = 0; schedule(); }, listen);
  }
  disposePortrait = () => {
    controller.abort();
    observer.disconnect();
    stop();
    layers.forEach(layer => layer.remove());
    for (const prop of ['--back-x','--back-y','--front-x','--front-y','--type-angle']) cover.style.removeProperty(prop);
  };
}
startPortrait();
reduced.addEventListener('change', startPortrait);
finePointer.addEventListener('change', startPortrait);
connection?.addEventListener('change', startPortrait);

const photos = Array.from(document.querySelectorAll('[data-photo]'));
const dialog = document.querySelector('dialog');
const preview = dialog.querySelector('.viewer-photo');
const counter = dialog.querySelector('.photo-count');
const close = dialog.querySelector('.close');
let current = 0;
let opener;

function showPhoto(index) {
  current = (index + photos.length) % photos.length;
  preview.src = photos[current].href;
  preview.alt = photos[current].querySelector('img').alt;
  counter.textContent = 'Foto ' + (current + 1) + ' de ' + photos.length;
}

if (typeof dialog.showModal === 'function') {
  photos.forEach((photo, index) => {
    photo.addEventListener('click', event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      opener = photo;
      showPhoto(index);
      dialog.showModal();
      close.focus();
    });
  });
  close.addEventListener('click', () => dialog.close());
  dialog.querySelector('.previous').addEventListener('click', () => showPhoto(current - 1));
  dialog.querySelector('.next').addEventListener('click', () => showPhoto(current + 1));
  dialog.addEventListener('keydown', event => {
    if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
      event.preventDefault();
      showPhoto(current + (event.key === 'ArrowRight' ? 1 : -1));
    }
  });
  let swipeStart;
  preview.addEventListener('pointerdown', event => {
    if (event.pointerType !== 'touch') return;
    if (!event.isPrimary) { swipeStart = null; return; }
    swipeStart = { x: event.clientX, y: event.clientY };
  });
  preview.addEventListener('pointercancel', () => { swipeStart = null; });
  preview.addEventListener('pointerup', event => {
    if (!swipeStart || event.pointerType !== 'touch') return;
    const dx = event.clientX - swipeStart.x;
    const dy = event.clientY - swipeStart.y;
    swipeStart = null;
    if (Math.abs(dx) > 44 && Math.abs(dx) > Math.abs(dy) * 1.5) showPhoto(current + (dx < 0 ? 1 : -1));
  });
  dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
  dialog.addEventListener('close', () => opener?.focus({ preventScroll: true }));
}
