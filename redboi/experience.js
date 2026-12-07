// The record is projected from a tilted plane. Each fragment intersects a camera
// ray with the disc, so the grooves and the label keep their circular geometry.
const vertex = `
  attribute vec2 corner;
  void main() { gl_Position = vec4(corner, 0., 1.); }
`;
const fragment = `
  precision highp float;
  uniform vec2 resolution;
  uniform vec2 tilt;
  uniform float angle;
  mat3 rotateX(float a) {
    float c = cos(a), s = sin(a);
    return mat3(1.,0.,0., 0.,c,s, 0.,-s,c);
  }
  mat3 rotateZ(float a) {
    float c = cos(a), s = sin(a);
    return mat3(c,s,0., -s,c,0., 0.,0.,1.);
  }
  void main() {
    vec2 screen = (2. * gl_FragCoord.xy - resolution) / resolution.y;
    float aspect = resolution.x / resolution.y;
    float fit = min(aspect * .94, 1.49);
    mat3 worldToDisc = rotateX(-.99 + tilt.y * .065) * rotateZ(.13 + tilt.x * .06);
    vec3 eye = worldToDisc * vec3(0., 0., 5.);
    vec3 ray = worldToDisc * normalize(vec3(screen / fit, -5.));
    if (abs(ray.z) < .001) discard;
    vec2 point = (eye + ray * (-eye.z / ray.z)).xy;
    float radius = length(point);
    float edge = 1. - smoothstep(.982, 1., radius);
    if (edge < .001) discard;
    float azimuth = atan(point.y, point.x);
    float streak = pow(max(0.,cos(2. * azimuth - .85)), 3.5);
    float fine = sin(radius * 540. + .3 * sin(azimuth + angle));
    float bands = .5 + .5 * sin(radius * 81.);
    vec3 vinyl = vec3(.073,.069,.066) + streak * vec3(.30,.23,.19);
    vinyl += (.025 + .041 * streak) * fine + .023 * bands;
    vinyl += .08 * smoothstep(.969,.975,radius);
    vec2 printPoint = mat2(cos(angle),-sin(angle),sin(angle),cos(angle)) * point;
    vec3 label = mix(vec3(.85,.32,.13),vec3(.98,.65,.40),smoothstep(-.12,.14,printPoint.y));
    float bar = step(abs(printPoint.y+.049),.013) * (1.-step(.15,abs(printPoint.x)));
    float bar2 = step(abs(printPoint.y+.093),.006) * (1.-step(.10,abs(printPoint.x)));
    label = mix(label,vec3(.18,.12,.09),max(bar,bar2));
    vec3 color = mix(label,vinyl,smoothstep(.28,.292,radius));
    color = mix(vec3(.075),color,smoothstep(.012,.020,radius));
    gl_FragColor = vec4(color,edge);
  }
`;
const hero = document.querySelector('.hero');
const stage = document.querySelector('[data-turntable]');
const canvas = stage.querySelector('canvas');
const control = document.querySelector('.motion');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
let engine = null;
let visible = true;
let paused = false;
let frame = 0;
let previous = 0;
let phase = 0;
let x = 0, y = 0, targetX = 0, targetY = 0;

function prepareScene() {
  const gl = canvas.getContext('webgl', {alpha:true, antialias:false, depth:false, premultipliedAlpha:false, powerPreference:'low-power'});
  if (!gl) return null;
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) { gl.deleteShader(shader); gl.deleteProgram(program); return null; }
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) { gl.deleteProgram(program); return null; }
  gl.useProgram(program);
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
  const corner = gl.getAttribLocation(program,'corner');
  gl.enableVertexAttribArray(corner);
  gl.vertexAttribPointer(corner,2,gl.FLOAT,false,0,0);
  return {gl, resolution:gl.getUniformLocation(program,'resolution'), tilt:gl.getUniformLocation(program,'tilt'), angle:gl.getUniformLocation(program,'angle')};
}
function paint() {
  if (!engine) return;
  const {gl,resolution,tilt,angle} = engine;
  const density = Math.min(devicePixelRatio || 1,1.5);
  const width = Math.max(1,Math.round(stage.clientWidth*density));
  const height = Math.max(1,Math.round(stage.clientHeight*density));
  if (canvas.width !== width || canvas.height !== height) { canvas.width=width; canvas.height=height; }
  gl.viewport(0,0,width,height);
  gl.clear(gl.COLOR_BUFFER_BIT);
  gl.uniform2f(resolution,width,height);
  gl.uniform2f(tilt,x,y);
  gl.uniform1f(angle,phase);
  gl.drawArrays(gl.TRIANGLES,0,3);
}
function animate(now) {
  const dt = Math.min((now-(previous || now))/1000,.08);
  previous = now;
  phase += .36*dt;
  const response = 1-Math.exp(-5*dt);
  x += (targetX-x)*response; y += (targetY-y)*response;
  paint();
  frame = requestAnimationFrame(animate);
}
function sync() {
  cancelAnimationFrame(frame); previous=0;
  if (reduced.matches || document.hidden || !visible) { control.hidden = reduced.matches || !engine; return; }
  if (!engine) {
    engine = prepareScene();
    if (!engine) { stage.removeAttribute('data-gl'); control.hidden=true; return; }
    stage.dataset.gl='ready';
  }
  control.hidden=false; paint();
  if (!paused) frame=requestAnimationFrame(animate);
}
control.addEventListener('click',()=>{
  paused=!paused;
  control.setAttribute('aria-pressed',String(paused));
  control.textContent=paused?'Reanudar movimiento':'Pausar movimiento';
  sync();
});
hero.addEventListener('pointermove',event=>{
  if (!engine || paused || reduced.matches || event.pointerType==='touch') return;
  const box = hero.getBoundingClientRect();
  targetX=2*(event.clientX-box.left)/box.width-1; targetY=2*(event.clientY-box.top)/box.height-1;
});
hero.addEventListener('pointerleave',()=>{targetX=0;targetY=0;});
canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();cancelAnimationFrame(frame);engine=null;stage.removeAttribute('data-gl');control.hidden=true;});
canvas.addEventListener('webglcontextrestored',sync);
reduced.addEventListener('change',sync);
document.addEventListener('visibilitychange',sync);
if ('ResizeObserver' in window) new ResizeObserver(()=>{if(visible && !reduced.matches) paint();}).observe(stage);
if ('IntersectionObserver' in window) {
  new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;sync();}).observe(hero);
} else { sync(); }
