// The protagonist: one telltale lamp (smoked acrylic housing, glass window, the engine symbol) on a drafting mat.
// The director writes target state into `state`; this module eases toward it and renders.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { SVGLoader } from 'three/examples/jsm/loaders/SVGLoader.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export const ENGINE_D = 'M6 14V28M6 21H12M12 16H17V11H25V7H35V11H43L47 15H52V12H57V30H52V26H47L42 33H21L17 28H12Z';
const AMBER = new THREE.Color('#ff9418');
const OFF = new THREE.Color('#3c2e36');
const INK = '#140d12';
const MAT = '#3b3137';


function roundedRect(w, h, r) {
  const s = new THREE.Shape(), x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

function matTexture(aniso) {
  const W = 2400, H = 1600, c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d');
  g.fillStyle = MAT; g.fillRect(0, 0, W, H);
  // faint mottling so the mat isn't flat plastic
  for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(${Math.random() < .5 ? '255,240,250' : '10,5,8'},${Math.random() * .025})`; const r = 2 + Math.random() * 14; g.beginPath(); g.arc(Math.random() * W, Math.random() * H, r, 0, 7); g.fill(); }
  const m = 120, step = (W - m * 2) / 60; // 60 minor cells across
  const line = (x1, y1, x2, y2, a, w) => { g.strokeStyle = `rgba(226,214,232,${a})`; g.lineWidth = w; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); };
  for (let i = 0; i <= 60; i++) { const x = m + i * step; line(x, m, x, H - m, i % 5 ? .1 : .24, i % 5 ? 1.4 : 2.4); }
  const rows = Math.floor((H - m * 2) / step);
  for (let j = 0; j <= rows; j++) { const y = H - m - j * step; line(m, y, W - m, y, j % 5 ? .1 : .24, j % 5 ? 1.4 : 2.4); }
  // rulers
  g.fillStyle = 'rgba(226,214,232,.5)'; g.font = '500 26px "DM Mono", ui-monospace, monospace'; g.textAlign = 'center';
  for (let i = 0; i <= 60; i += 5) { const x = m + i * step; line(x, H - m, x, H - m + 26, .45, 2); g.fillText(String(i * 2), x, H - m + 62); }
  g.textAlign = 'right';
  for (let j = 0; j <= rows; j += 5) { const y = H - m - j * step; line(m - 26, y, m, y, .45, 2); g.fillText(String(j * 2), m - 36, y + 9); }
  // angle guides
  g.setLineDash([10, 12]); line(m, H - m, m + (H - m * 2), m, .16, 2); line(W - m, H - m, W - m - (H - m * 2), m, .16, 2); g.setLineDash([]);
  g.strokeStyle = 'rgba(226,214,232,.14)'; g.lineWidth = 2; g.beginPath(); g.arc(W / 2, H / 2, 300, 0, Math.PI * 2); g.stroke();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso;
  return t;
}

function radial(inner, outer = 'rgba(0,0,0,0)') {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d'), gr = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  gr.addColorStop(0, inner); gr.addColorStop(1, outer);
  g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

function glowTexture() {
  // The symbol, blurred, as light: canvas covers path units -16..80 x -18..58 at 8 px per unit.
  const S = 8, c = document.createElement('canvas'); c.width = 96 * S; c.height = 76 * S;
  const g = c.getContext('2d'); g.translate(16 * S, 18 * S); g.scale(S, S);
  const p = new Path2D(ENGINE_D);
  g.lineJoin = g.lineCap = 'round';
  for (const [blur, width, a] of [[20, 8, .32], [8, 5, .5], [2, 3.4, .75]]) {
    g.filter = `blur(${blur}px)`; g.strokeStyle = `rgba(255,150,30,${a})`; g.lineWidth = width; g.stroke(p);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function createLamp(canvas, state) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(INK);
  scene.fog = new THREE.Fog(INK, 10.5, 17);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.5;

  const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 100);
  camera.position.set(0, 0, 10);

  const key = new THREE.DirectionalLight('#fff4f8', 1.6); key.position.set(-4, 5, 6); scene.add(key);
  const rim = new THREE.DirectionalLight('#c9c2ff', .7); rim.position.set(5, -2, -3); scene.add(rim);
  scene.add(new THREE.AmbientLight('#ffffff', .08));

  const world = new THREE.Group(); scene.add(world);

  // Drafting mat + contact shadow (hero only)
  const matMat = new THREE.MeshStandardMaterial({ map: matTexture(renderer.capabilities.getMaxAnisotropy()), color: '#b9b2b8', roughness: .95, metalness: 0, transparent: true, envMapIntensity: .35 });
  const mat = new THREE.Mesh(new THREE.PlaneGeometry(12, 8), matMat);
  mat.position.set(.6, 1.2, -.27); world.add(mat);
  const shadowMat = new THREE.MeshBasicMaterial({ map: radial('rgba(8,3,6,.85)'), transparent: true, depthWrite: false });
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 3.6), shadowMat);
  shadow.position.set(.12, -.16, -.265); world.add(shadow);

  // The lamp
  const lamp = new THREE.Group(); world.add(lamp);
  const housingMat = new THREE.MeshPhysicalMaterial({ color: '#241b21', roughness: .34, metalness: 0, clearcoat: 1, clearcoatRoughness: .12, sheen: .4, sheenColor: new THREE.Color('#6d5866') });
  const housing = new THREE.Mesh(new RoundedBoxGeometry(2.6, 1.8, .44, 10, .24), housingMat);
  lamp.add(housing);
  const windowMat = new THREE.MeshPhysicalMaterial({ color: '#0a0609', roughness: .05, metalness: 0, clearcoat: 1, clearcoatRoughness: .02, emissive: AMBER, emissiveIntensity: 0 });
  const win = new THREE.Mesh(new THREE.ExtrudeGeometry(roundedRect(2.08, 1.3, .24), { depth: .015, bevelEnabled: true, bevelThickness: .02, bevelSize: .025, bevelSegments: 4, curveSegments: 12 }), windowMat);
  win.position.z = .205; lamp.add(win);
  const FRONT = .205 + .015 + .02;
  // thin satin bezel between housing and glass
  const bezel = new THREE.Mesh(new THREE.ExtrudeGeometry((() => { const o = roundedRect(2.22, 1.44, .3); o.holes.push(roundedRect(2.1, 1.32, .25)); return o; })(), { depth: .03, bevelEnabled: false, curveSegments: 16 }), new THREE.MeshPhysicalMaterial({ color: '#8d7f89', metalness: .9, roughness: .32 }));
  bezel.position.z = .2; lamp.add(bezel);

  // Engine symbol as a stroked mesh (same path as the page's SVG)
  const svg = new SVGLoader().parse(`<svg xmlns="http://www.w3.org/2000/svg"><path d="${ENGINE_D}" fill="none" stroke="#fff" stroke-width="2.9" stroke-linejoin="round" stroke-linecap="round"/></svg>`);
  const style = SVGLoader.getStrokeStyle(2.9, '#fff', 'round', 'round');
  const strokes = svg.paths[0].subPaths.map((sp) => SVGLoader.pointsToStroke(sp.getPoints(24), style)).filter(Boolean);
  const symGeo = mergeGeometries(strokes);
  const SCALE = 1.42 / 54;
  symGeo.translate(-31.5, -20, 0); symGeo.scale(SCALE, -SCALE, 1);
  const symMat = new THREE.MeshBasicMaterial({ color: OFF.clone(), toneMapped: false, side: THREE.DoubleSide });
  const sym = new THREE.Mesh(symGeo, symMat); sym.position.z = FRONT + .002; lamp.add(sym);
  const glowMat = new THREE.MeshBasicMaterial({ map: glowTexture(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0, toneMapped: false });
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(96 * SCALE, 76 * SCALE), glowMat);
  glow.position.set((32 - 31.5) * SCALE, -(20 - 20) * SCALE, FRONT + .006); lamp.add(glow);
  const haloMat = new THREE.MeshBasicMaterial({ map: radial('rgba(255,140,30,.55)'), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0, toneMapped: false });
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 3.6), haloMat); halo.position.z = FRONT + .01; lamp.add(halo);
  const amber = new THREE.PointLight('#ffa21a', 0, 7, 1.6); amber.position.set(0, 0, .12); // behind the glass: no hot spot on the window lamp.add(amber);

  // eased copy of state
  const cur = { ...state };
  const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
  addEventListener('pointermove', (e) => { pointer.tx = e.clientX / innerWidth - .5; pointer.ty = e.clientY / innerHeight - .5; }, { passive: true });

  let W = 0, H = 0, halfH = 1, halfW = 1;
  function resize() {
    const w = innerWidth, h = innerHeight;
    if (Math.abs(w - W) < 1 && Math.abs(h - H) < 120 && W) return; // ignore mobile toolbar jiggle
    W = w; H = h;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    halfH = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.position.z;
    halfW = halfH * camera.aspect;
  }
  resize();
  addEventListener('resize', resize);

  const tmp = new THREE.Color();
  let running = true;
  function frame(dt = 1 / 60) {
    const k = 1 - Math.pow(.0009, dt); // frame-rate independent easing
    for (const key of Object.keys(state)) cur[key] += (state[key] - cur[key]) * (key === 'lit' ? Math.min(1, k * 1.6) : k);
    pointer.x += (pointer.tx - pointer.x) * k * .6; pointer.y += (pointer.ty - pointer.y) * k * .6;
    const phone = W < 760;
    world.position.set(cur.x * halfW, cur.y * halfH, cur.z);
    const sc = cur.s * (phone ? .62 : 1);
    world.scale.setScalar(sc);
    world.rotation.x = cur.tilt;
    lamp.rotation.set(cur.rx + pointer.y * .14, cur.ry + pointer.x * .22, cur.rz);
    matMat.opacity = cur.mat; mat.visible = cur.mat > .01;
    shadowMat.opacity = cur.mat * .95; shadow.visible = mat.visible;
    const lit = Math.max(0, Math.min(1, cur.lit));
    symMat.color.copy(tmp.copy(OFF).lerp(AMBER, lit)).multiplyScalar(1 + lit * .25);
    glowMat.opacity = lit * .9; haloMat.opacity = lit * .16;
    amber.intensity = lit * 4;
    windowMat.emissiveIntensity = lit * .025;
    canvas.style.opacity = cur.vis.toFixed(3);
    if (cur.vis > .005 && running) renderer.render(scene, camera);
  }
  document.addEventListener('visibilitychange', () => { running = !document.hidden; });
  const ready = (renderer.compileAsync ? renderer.compileAsync(scene, camera) : Promise.resolve()).then(() => { renderer.render(scene, camera); });
  return { frame, resize, renderer, ready };
}
