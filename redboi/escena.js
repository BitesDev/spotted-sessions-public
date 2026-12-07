// The artist series shares one compiled renderer. Each portrait supplies its own relief, texture and framing.
const settings = {
  depth: new URL('./assets/relieve-redboi.bin', import.meta.url).href,
  columns: 192, rows: 261,
  surface: { width: 3 * 810 / 1100, height: 3, relief: .86 },
  quality: { mobilePixelRatio: 1.25, desktopPixelRatio: 1.5, mobileTexture: 1100, desktopTexture: 1100 },
  mesh: { desktop: [191, 260], mobile: [95, 130], wire: [46, 62] },
  camera: { height: 3.12, z: 5 },
  layout: { desktop: { x: 0, y: 0, scale: 1 }, mobile: { x: 0, y: 0, scale: 1 } },
  introductoryScan: 0, maxTilt: .085,
  timeline: { scanEnd: .94, scatterStart: .79, scatterEnd: 1.14 }
};

let rendererPromise;
function loadRenderer() {
  if (!rendererPromise) rendererPromise = Promise.all([
    import('/yell0w-yei/assets/bd904a5c.3f694bb7f2776078.js'),
    import('/yell0w-yei/assets/b536a0f1.f7dace469d34b160.js'),
    import('/yell0w-yei/assets/145.2bde7b9f916121d0.js')
  ]).then(() => {
    const factories = Object.assign({}, ...globalThis.webpackChunk_N_E.map(chunk => chunk[1]));
    const modules = new Map([[3110, { E: settings }]]);
    function requireModule(id) {
      if (!modules.has(id)) {
        const exports = {};
        modules.set(id, exports);
        factories[id]({ exports }, exports, requireModule);
      }
      return modules.get(id);
    }
    requireModule.d = (exports, getters) => {
      for (const [name, get] of Object.entries(getters)) Object.defineProperty(exports, name, { enumerable: true, get });
    };
    requireModule.r = exports => Object.defineProperty(exports, '__esModule', { value: true });
    return requireModule(3145).PortraitScene;
  });
  return rendererPromise;
}

const hero = document.querySelector('.hero');
const stage = hero.querySelector('.stage');
const portrait = stage.querySelector('.portrait');
const holder = portrait.querySelector('#scene');
const poster = portrait.querySelector('#poster');
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const pointer = matchMedia('(pointer: fine) and (hover: hover)');
const connection = navigator.connection;
let stop = () => {};

function positionFraction(value, extent) {
  if (value.endsWith('%')) return parseFloat(value) / 100;
  if (value === 'left' || value === 'top') return 0;
  if (value === 'right' || value === 'bottom') return 1;
  if (value.endsWith('px') && extent) return parseFloat(value) / extent;
  return .5;
}

function startPortrait() {
  stop();
  if (motion.matches || connection?.saveData || ['slow-2g', '2g'].includes(connection?.effectiveType) ||
      !window.WebGL2RenderingContext || !window.IntersectionObserver || !window.ResizeObserver) return;

  const controller = new AbortController();
  const listen = { passive: true, signal: controller.signal };
  const compact = !pointer.matches || matchMedia('(max-width: 720px)').matches;
  let scene, visible = false, loading = false, ready = false, frame = 0, lastTime = 0;
  const spring = () => ({ value: 0, target: 0, velocity: 0 });
  const travel = spring(), x = spring(), y = spring(), brush = spring();
  const springs = [travel, x, y, brush];

  function haltFrames() { cancelAnimationFrame(frame); frame = 0; lastTime = 0; }

  function schedule() {
    if (ready && visible && !document.hidden && !frame) frame = requestAnimationFrame(draw);
  }

  function paint() {
    scene.update(travel.value, 1, x.value, y.value, brush.value);
    scene.render();
  }

  function draw(now) {
    frame = 0;
    if (!visible || document.hidden || !ready) { lastTime = 0; return; }
    if (compact && lastTime && now - lastTime < 30) { schedule(); return; }
    const dt = Math.min(.033, lastTime ? (now - lastTime) / 1000 : .016);
    lastTime = now;
    let moving = false;
    for (const axis of springs) {
      axis.velocity += ((axis.target - axis.value) * 124 - 23 * axis.velocity) * dt;
      axis.value += axis.velocity * dt;
      if (Math.abs(axis.target - axis.value) < .0005 && Math.abs(axis.velocity) < .004) {
        axis.value = axis.target;
        axis.velocity = 0;
      } else moving = true;
    }
    paint();
    if (moving) schedule();
    else lastTime = 0;
  }

  function readScroll() {
    if (!visible) return;
    const distance = Math.max(1, hero.offsetHeight - stage.offsetHeight);
    travel.target = Math.max(0, Math.min(1, -hero.getBoundingClientRect().top / distance));
    schedule();
  }

  // Match the actual CSS object-fit and focal point. The flat photograph and neutral mesh share pixels.
  function fitPortrait() {
    if (!scene) return;
    const bounds = holder.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return;
    scene.resize();
    const style = getComputedStyle(poster);
    const fit = style.objectFit === 'cover' ? Math.max : Math.min;
    const pxPerUnit = fit(bounds.width / settings.surface.width, bounds.height / settings.surface.height);
    const camPerPx = settings.camera.height / bounds.height;
    const spaceX = bounds.width - settings.surface.width * pxPerUnit;
    const spaceY = bounds.height - settings.surface.height * pxPerUnit;
    const [left, top = '50%'] = style.objectPosition.split(/\s+/);
    scene.group.scale.setScalar(pxPerUnit * camPerPx);
    scene.group.position.set(
      (positionFraction(left, spaceX) - .5) * spaceX * camPerPx,
      (.5 - positionFraction(top, spaceY)) * spaceY * camPerPx,
      0
    );
    readScroll();
    schedule();
  }

  async function load() {
    if (loading || controller.signal.aborted) return;
    loading = true;
    try {
      const [Renderer] = await Promise.all([loadRenderer(), poster.decode()]);
      if (controller.signal.aborted) return;
      scene = new Renderer(holder, compact);
      scene.renderer.domElement.addEventListener('webglcontextlost', event => {
        event.preventDefault();
        stop();
      }, { signal: controller.signal });
      await scene.load(poster, controller.signal);
      if (controller.signal.aborted) return;
      fitPortrait();
      travel.value = travel.target;
      paint();
      ready = true;
      holder.dataset.mode = 'scan';
      portrait.classList.add('active');
      schedule();
    } catch {
      if (!controller.signal.aborted) stop();
    }
  }

  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible && !document.hidden) { void load(); readScroll(); }
    else haltFrames();
  });
  observer.observe(hero);
  const resize = new ResizeObserver(fitPortrait);
  resize.observe(holder);
  window.addEventListener('scroll', readScroll, listen);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) haltFrames();
    else if (visible) { void load(); readScroll(); }
  }, listen);
  if (pointer.matches) {
    stage.addEventListener('pointermove', event => {
      if (event.pointerType === 'touch' || !visible) return;
      const rect = holder.getBoundingClientRect();
      x.target = Math.max(-1, Math.min(1, 2 * (event.clientX - rect.left) / rect.width - 1));
      y.target = Math.max(-1, Math.min(1, 2 * (event.clientY - rect.top) / rect.height - 1));
      brush.target = Number(event.clientX >= rect.left && event.clientX <= rect.right &&
                            event.clientY >= rect.top && event.clientY <= rect.bottom);
      schedule();
    }, listen);
    stage.addEventListener('pointerleave', () => {
      x.target = y.target = brush.target = 0;
      schedule();
    }, listen);
  }
  stop = () => {
    controller.abort();
    haltFrames();
    observer.disconnect();
    resize.disconnect();
    ready = false;
    portrait.classList.remove('active');
    holder.dataset.mode = 'poster';
    scene?.dispose();
    scene = undefined;
  };
}

startPortrait();
motion.addEventListener('change', startPortrait);
pointer.addEventListener('change', startPortrait);
connection?.addEventListener('change', startPortrait);
window.addEventListener('pagehide', () => stop());
window.addEventListener('pageshow', event => { if (event.persisted) startPortrait(); });
