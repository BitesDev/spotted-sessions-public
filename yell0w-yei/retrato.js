/* Load the same compiled portrait renderer used by SPOTTED's scan presentations.
   Its photograph, relief map, color palette and stage framing are local to this portrait. */
const portraitConfig = {
  depth: new URL('assets/relieve.bin', import.meta.url).href,
  columns: 192, rows: 288,
  surface: { width: 2, height: 3, relief: 0.8 },
  quality: { mobilePixelRatio: 1.25, desktopPixelRatio: 1.5, mobileTexture: 1152, desktopTexture: 1536 },
  mesh: { desktop: [191, 287], mobile: [95, 143], wire: [46, 69] },
  camera: { height: 3.12, z: 5 },
  layout: { desktop: { x: 0, y: 0, scale: 1 }, mobile: { x: 0, y: 0, scale: 1 } },
  introductoryScan: 0.07, maxTilt: 0.06,
  timeline: { scanEnd: 1, scatterStart: 0.75, scatterEnd: 1.1 }
};

async function loadPortraitRenderer() {
  const chunks = self.webpackChunk_N_E ??= [];
  await Promise.all([
    import('./assets/bd904a5c.3f694bb7f2776078.js'),
    import('./assets/b536a0f1.f7dace469d34b160.js'),
    import('./assets/145.2bde7b9f916121d0.js')
  ]);
  const factories = Object.assign({}, ...chunks.map(chunk => chunk[1]));
  const modules = new Map([[3110, { E: portraitConfig }]]);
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
}

const holder = document.getElementById('scene');
const hero = document.querySelector('.hero');
const stage = document.querySelector('.stage');
const portrait = document.querySelector('.portrait');
const poster = document.getElementById('poster');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const connection = navigator.connection;
let dispose = () => {};

function start() {
  dispose();
  if (reduced.matches || connection?.saveData || ['slow-2g','2g'].includes(connection?.effectiveType) || !('IntersectionObserver' in window)) return;
  const controller = new AbortController();
  const listen = { passive: true, signal: controller.signal };
  const compact = matchMedia('(max-width: 700px)').matches;
  let scene, visible = false, loading = false, frame = 0, lastTime = 0;
  const progress = { value: 0, speed: 0, target: 0 };
  const pointerX = { ...progress }, pointerY = { ...progress }, brush = { ...progress };
  const springs = [progress, pointerX, pointerY, brush];
  const stopFrame = () => { cancelAnimationFrame(frame); frame = 0; lastTime = 0; };
  function draw(time) {
    frame = 0;
    if (!scene || !visible || document.hidden || controller.signal.aborted) { lastTime = 0; return; }
    if (compact && lastTime && time - lastTime < 30) { frame = requestAnimationFrame(draw); return; }
    const dt = lastTime ? Math.min(0.033, (time - lastTime) / 1000) : 0.016;
    lastTime = time;
    let moving = false;
    springs.forEach(s => {
      s.speed += ((s.target - s.value) * 110 - s.speed * 22) * dt;
      s.value += s.speed * dt;
      if (Math.abs(s.target - s.value) < 0.0005 && Math.abs(s.speed) < 0.004) { s.value = s.target; s.speed = 0; }
      else moving = true;
    });
    scene.update(progress.value, 1, pointerX.value, pointerY.value, brush.value);
    scene.render();
    if (moving) frame = requestAnimationFrame(draw);
    else lastTime = 0;
  }
  function schedule() {
    if (scene && !frame && visible && !document.hidden) frame = requestAnimationFrame(draw);
  }
  function scroll() {
    progress.target = Math.min(1, Math.max(0, -hero.getBoundingClientRect().top / Math.max(1, hero.offsetHeight - stage.offsetHeight)));
    schedule();
  }
  function resize() {
    if (!scene) return;
    scene.resize();
    const { width, height } = holder.getBoundingClientRect();
    if (!width || !height) return;
    const scale = Math.min(3.12 / 3, (3.12 * width / height) / 2);
    scene.group.scale.setScalar(scale);
    scene.group.position.set(0, (3 * scale - 3.12) / 2, 0);
    scroll();
  }
  async function load() {
    if (loading || controller.signal.aborted) return;
    loading = true;
    try {
      const [Renderer] = await Promise.all([loadPortraitRenderer(), poster.decode()]);
      if (controller.signal.aborted) return;
      scene = new Renderer(holder, compact);
      scene.renderer.domElement.addEventListener('webglcontextlost', event => { event.preventDefault(); dispose(); }, { signal: controller.signal });
      await scene.load(poster, controller.signal);
      if (controller.signal.aborted) return;
      resize();
      scene.render();
      portrait.classList.add('active');
      holder.dataset.mode = 'scan';
      schedule();
    } catch { if (!controller.signal.aborted) dispose(); }
  }
  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) { void load(); scroll(); } else stopFrame();
  });
  observer.observe(hero);
  const sizeObserver = new ResizeObserver(resize);
  sizeObserver.observe(holder);
  window.addEventListener('scroll', scroll, listen);
  document.addEventListener('visibilitychange', () => { if (document.hidden) stopFrame(); else scroll(); }, listen);
  if (!compact) {
    stage.addEventListener('pointermove', event => {
      const box = holder.getBoundingClientRect();
      pointerX.target = Math.min(1, Math.max(-1, (event.clientX - box.left) / box.width * 2 - 1));
      pointerY.target = Math.min(1, Math.max(-1, (event.clientY - box.top) / box.height * 2 - 1));
      brush.target = event.clientX > box.left && event.clientX < box.right ? 1 : 0;
      schedule();
    }, listen);
    stage.addEventListener('pointerleave', () => { pointerX.target = pointerY.target = brush.target = 0; schedule(); }, listen);
  }
  dispose = () => {
    controller.abort();
    stopFrame();
    observer.disconnect();
    sizeObserver.disconnect();
    portrait.classList.remove('active');
    holder.dataset.mode = 'poster';
    scene?.dispose();
    scene = null;
  };
}
start();
reduced.addEventListener('change', start);
window.addEventListener('pagehide', () => dispose());
window.addEventListener('pageshow', event => { if (event.persisted) start(); });
