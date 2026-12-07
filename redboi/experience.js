// The cover stays still until someone moves a precision pointer across it.
const cover = document.querySelector('.hero');
const motion = matchMedia('(prefers-reduced-motion: no-preference) and (hover: hover) and (pointer: fine) and (min-width: 721px)');
const axes = {
  x: { value: 0, target: 0, velocity: 0 },
  y: { value: 0, target: 0, velocity: 0 }
};
let frame = 0;
let previousTime = 0;

function animateCover(time) {
  const dt = Math.min((time - (previousTime || time - 16)) / 1000, 0.032);
  previousTime = time;
  let moving = false;
  for (const axis of Object.values(axes)) {
    axis.velocity += ((axis.target - axis.value) * 150 - 24 * axis.velocity) * dt;
    axis.value += axis.velocity * dt;
    if (Math.abs(axis.target - axis.value) + Math.abs(axis.velocity) > .003) {
      moving = true;
    } else {
      axis.value = axis.target;
      axis.velocity = 0;
    }
  }
  cover.style.setProperty('--shift-x', (axes.x.value * 4).toFixed(2) + 'px');
  cover.style.setProperty('--shift-y', (axes.y.value * 3).toFixed(2) + 'px');
  cover.style.setProperty('--type-angle', (axes.x.value * -2.4).toFixed(2) + 'deg');
  frame = moving ? requestAnimationFrame(animateCover) : 0;
}

function aim(x, y) {
  axes.x.target = x;
  axes.y.target = y;
  if (!frame) {
    previousTime = 0;
    frame = requestAnimationFrame(animateCover);
  }
}

cover.addEventListener('pointermove', event => {
  if (!motion.matches || event.pointerType === 'touch') return;
  const bounds = cover.getBoundingClientRect();
  aim(2 * (event.clientX - bounds.left) / bounds.width - 1, 2 * (event.clientY - bounds.top) / bounds.height - 1);
});
cover.addEventListener('pointerleave', () => { if (motion.matches) aim(0, 0); });
motion.addEventListener('change', () => aim(0, 0));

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
  dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
  dialog.addEventListener('close', () => opener?.focus({ preventScroll: true }));
}
