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
