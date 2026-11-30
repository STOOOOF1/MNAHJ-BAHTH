/* رحلة سالم — العالم ثلاثي الأبعاد (three.js): حرم جامعي نهاري بنهر وجسرين وتلة نخيل وسوق، وقاعات دراسية تُدخل.
   الرسوم كلها مولّدة برمجيًا (لا صور ولا نماذج خارجية). */
const UI = window.UI, CONTENT = window.CONTENT;
const loadingEl = document.getElementById('loading');
let THREE = null;
for (const url of ['https://cdnjs.cloudflare.com/ajax/libs/three.js/0.185.0/three.module.min.js', 'https://cdn.jsdelivr.net/npm/three@0.185.0/build/three.module.min.js']) {
  try { THREE = await import(url); break; } catch (e) { /* جرّب التالي */ }
}
function fallback(msg) {
  document.getElementById('fallback').hidden = false;
  ['minimap', 'compass', 'labels'].forEach(id => { const e = document.getElementById(id); if (e) e.hidden = true; });
  if (loadingEl) loadingEl.textContent = msg || 'العالم ثلاثي الأبعاد غير متاح؛ الرحلة كاملة من خريطة المنهج 🗺️';
}
if (!THREE) fallback('تعذّر تحميل محرك الرسوم؛ الرحلة كاملة متاحة من خريطة المنهج 🗺️');
else { try { main(); } catch (e) { console.error(e); fallback(); } }

function main() {
  /* ═════════ أدوات ═════════ */
  const V3 = THREE.Vector3, Col = THREE.Color;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const sstep = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
  const gauss = (x, z, cx, cz, r) => Math.exp(-((x - cx) ** 2 + (z - cz) ** 2) / (r * r));
  let seed = 7; const rnd = () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const isMobile = matchMedia('(pointer:coarse)').matches || innerWidth < 700;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ═════════ المُصيِّر ═════════ */
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ antialias: !isMobile, powerPreference: 'high-performance' }); }
  catch (e) { fallback(); return; }
  if (!renderer.getContext()) { fallback(); return; }
  let low = isMobile;
  renderer.setPixelRatio(Math.min(devicePixelRatio, isMobile ? 1.25 : 1.75));
  renderer.setSize(innerWidth, innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = !low; renderer.shadowMap.type = THREE.PCFShadowMap;
  document.getElementById('scene').appendChild(renderer.domElement);
  const camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.3, 900);
  addEventListener('resize', () => { renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); });

  /* ═════════ دمج الأشكال بألوان الرؤوس (رسمة واحدة لكل كائن) ═════════ */
  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new V3(), _p = new V3(), _e = new THREE.Euler();
  function part(geo, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), _s.set(sx, sy, sz)); g.applyMatrix4(_m);
    const c = new Col(color); const n = g.attributes.position.count; const arr = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(arr, 3)); g.deleteAttribute('uv'); return g;
  }
  function merge(parts) {
    let n = 0; parts.forEach(g => n += g.attributes.position.count);
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3); let o = 0;
    parts.forEach(g => { pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); col.set(g.attributes.color.array, o * 3); o += g.attributes.position.count; g.dispose(); });
    const m = new THREE.BufferGeometry(); m.setAttribute('position', new THREE.BufferAttribute(pos, 3)); m.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); m.setAttribute('color', new THREE.BufferAttribute(col, 3));
    m.computeBoundingSphere(); return m;
  }
  const vmat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  const vmatSmooth = new THREE.MeshLambertMaterial({ vertexColors: true });
  const G = {
    box: new THREE.BoxGeometry(1, 1, 1), cyl: new THREE.CylinderGeometry(0.5, 0.5, 1, 10), cyl6: new THREE.CylinderGeometry(0.5, 0.5, 1, 6),
    cone: new THREE.ConeGeometry(0.5, 1, 7), sph: new THREE.SphereGeometry(0.5, 10, 8), ico: new THREE.IcosahedronGeometry(0.5, 0),
    dome: new THREE.SphereGeometry(0.5, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), halfCyl: new THREE.CylinderGeometry(0.5, 0.5, 1, 12, 1, false, -Math.PI / 2, Math.PI),
    torus: new THREE.TorusGeometry(0.5, 0.08, 6, 20)
  };
  const mesh = (geo, mat, shadow = true) => { const m = new THREE.Mesh(geo, mat); m.castShadow = shadow && !low; m.receiveShadow = !low; return m; };

  /* ═════════ النهر والممرات ═════════ */
  const riverCurve = new THREE.CatmullRomCurve3([[-190, 66], [-130, 58], [-80, 70], [-30, 54], [20, 46], [70, 60], [110, 44], [150, 50], [200, 62]].map(([x, z]) => new V3(x, 0, z)));
  const RIV = riverCurve.getSpacedPoints(260).map(p => [p.x, p.z]);
  const RW = 5.2, WATER_Y = -0.55;
  function segDist(px, pz, ax, az, bx, bz) { const dx = bx - ax, dz = bz - az; const t = clamp(((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz || 1), 0, 1); const x = ax + dx * t - px, z = az + dz * t - pz; return Math.sqrt(x * x + z * z); }
  function polyDist(px, pz, P) { let d = 1e9; for (let i = 0; i < P.length - 1; i++) { const a = P[i], b = P[i + 1]; if (Math.abs(a[0] - px) > 60 && Math.abs(b[0] - px) > 60) continue; d = Math.min(d, segDist(px, pz, a[0], a[1], b[0], b[1])); } return d; }
  const riverDist = (x, z) => polyDist(x, z, RIV);
  function riverPointNear(x) { let best = null; RIV.forEach((p, i) => { if (!best || Math.abs(p[0] - x) < Math.abs(best.p[0] - x)) best = { p, i }; }); const a = RIV[Math.max(0, best.i - 2)], b = RIV[Math.min(RIV.length - 1, best.i + 2)]; const tx = b[0] - a[0], tz = b[1] - a[1], l = Math.hypot(tx, tz); return { x: best.p[0], z: best.p[1], tx: tx / l, tz: tz / l }; }

  /* ═════════ المحطات (مواقع الفصول) ═════════ */
  const ACC = { office: '#0f766e', fountain: '#2563eb', library: '#7c3aed', methods: '#be185d', plan: '#0891b2', bridge: '#9a3412', palms: '#15803d', market: '#c2410c', well: '#a16207', lab: '#1d4ed8', defense: '#b7791f' };
  const B1 = riverPointNear(-14), B2 = riverPointNear(128);
  const bridges = [B1, B2].map(b => { let ax = -b.tz, az = b.tx; if (az < 0) { ax = -ax; az = -az; } return { x: b.x, z: b.z, ax, az, tx: b.tx, tz: b.tz, L: 24, W: 4.6 }; });
  const START = [0, 6];
  const P = {
    office: { c: [0, -36], w: 16, d: 12, h: 7, dome: '#0f766e' },
    fountain: { c: [-56, -14], w: 12, d: 10, h: 6, trig: [-38, -8], dome: '#2563eb' },
    library: { c: [-66, -66], w: 22, d: 14, h: 9, cols: true },
    methods: { c: [44, -64], w: 18, d: 12, h: 7, dome: '#be185d', minor: true },
    plan: { c: [62, 18], w: 14, d: 10, h: 5, glass: true },
    bridge: { c: [B1.x, B1.z + 30], w: 10, d: 8, h: 5, trig: [B1.x, B1.z], dome: '#9a3412' },
    palms: { c: [-78, 112], w: 10, d: 10, h: 5, dome: '#15803d', pavilion: true },
    market: { c: [36, 126], w: 16, d: 10, h: 6, trig: [34, 104], dome: '#c2410c' },
    well: { c: [100, 108], w: 12, d: 10, h: 6, trig: [88, 92] },
    lab: { c: [126, -16], w: 14, d: 14, h: 7, dome: '#1d4ed8', big: true },
    defense: { c: [0, -124], w: 26, d: 16, h: 10, dome: '#d69e2e', cols: true, big: true }
  };
  const ORDER = CONTENT.chapters.map(c => c.place);
  // المسار: يبدأ من نقطة البداية ويمرّ بالمحطات بالتتابع (مع الجسرين)
  // احسب اتجاه كل مبنى ليواجه القادم من المسار، ثم موضع الباب ونقطة المعلم
  let prev = START;
  ORDER.forEach(k => {
    const p = P[k]; p.key = k; p.acc = ACC[k];
    const ref = p.trig || prev; p.rot = Math.atan2(ref[0] - p.c[0], ref[1] - p.c[1]);
    p.nx = Math.sin(p.rot); p.nz = Math.cos(p.rot);
    p.door = [p.c[0] + p.nx * (p.d / 2 + 0.2), p.c[1] + p.nz * (p.d / 2 + 0.2)];
    if (!p.trig) p.trig = [p.c[0] + p.nx * (p.d / 2 + 7), p.c[1] + p.nz * (p.d / 2 + 7)];
    prev = p.trig;
  });
  const PATH = [START]; ORDER.forEach(k => { if (k === 'lab') PATH.push([B2.x, B2.z + 18], [B2.x, B2.z], [B2.x, B2.z - 18]); if (k === 'bridge') PATH.push([B1.x, B1.z - 18]); PATH.push(P[k].trig); if (k === 'bridge') PATH.push([B1.x, B1.z + 18]); });
  const SPURS = ORDER.map(k => [P[k].trig, P[k].door]);
  const pathDist = (x, z) => { let d = polyDist(x, z, PATH); SPURS.forEach(s => d = Math.min(d, segDist(x, z, s[0][0], s[0][1], s[1][0], s[1][1]))); return d; };

  /* ═════════ التضاريس ═════════ */
  const X0 = -190, X1 = 190, Z0 = -175, Z1 = 195;
  function baseH(x, z) {
    let h = 1.3 + 0.8 * Math.sin(x * 0.045 + 1.3) * Math.cos(z * 0.038) + 0.45 * Math.sin(x * 0.11 + z * 0.07) + 0.25 * Math.cos(x * 0.19 - z * 0.13);
    h += 9 * gauss(x, z, -80, 112, 26) + 6 * gauss(x, z, 0, -122, 30) + 2.5 * gauss(x, z, 126, -16, 22);
    const e = Math.max(0, Math.abs(x) - 150, -z - 140, z - 160); h += e * e * 0.035 + e * 0.35 * (1 + 0.4 * Math.sin(x * 0.2 + z * 0.17));
    return h;
  }
  const flatH = (x, z) => 1.3 + 9 * gauss(x, z, -80, 112, 26) + 6 * gauss(x, z, 0, -122, 30) + 2.5 * gauss(x, z, 126, -16, 22);
  const placeFlat = (x, z) => { let f = 0; ORDER.forEach(k => { const p = P[k]; const d = Math.hypot(x - p.c[0], z - p.c[1]); f = Math.max(f, 1 - sstep((d - p.w * 0.9) / 12)); }); f = Math.max(f, 1 - sstep((Math.hypot(x - START[0], z - START[1]) - 8) / 10)); return f; };
  function terrainH(x, z) {
    let h = baseH(x, z); const f = Math.max(placeFlat(x, z), 1 - sstep((pathDist(x, z) - 2.5) / 7));
    h = lerp(h, flatH(x, z), f * 0.85);
    const dr = riverDist(x, z); if (dr < RW + 8) h = lerp(-1.9, h, sstep((dr - RW * 0.75) / 8));
    return h;
  }
  const SX = low ? 110 : 150, SZ = low ? 106 : 146;
  const tg = new THREE.PlaneGeometry(X1 - X0, Z1 - Z0, SX, SZ); tg.rotateX(-Math.PI / 2); tg.translate((X0 + X1) / 2, 0, (Z0 + Z1) / 2);
  const tpos = tg.attributes.position, tcol = new Float32Array(tpos.count * 3);
  const cG1 = new Col('#7fb85a'), cG2 = new Col('#5e9e48'), cG3 = new Col('#a9c46a'), cSand = new Col('#e0c993'), cMud = new Col('#b49a6a'), cRock = new Col('#8d9a6e'), cSnow = new Col('#d8c9a0'), cPlaza = new Col('#e9dcc0'), tmpC = new Col();
  const HGRID = [];
  for (let i = 0; i < tpos.count; i++) {
    const x = tpos.getX(i), z = tpos.getZ(i); const h = terrainH(x, z); tpos.setY(i, h);
    const n = 0.5 + 0.5 * Math.sin(x * 0.09 + Math.cos(z * 0.07) * 2) * Math.cos(z * 0.05 - x * 0.03);
    tmpC.copy(cG1).lerp(cG2, n * 0.8).lerp(cG3, clamp(Math.sin(x * 0.021 + z * 0.017) * 0.6, 0, 0.5));
    const dr = riverDist(x, z); if (dr < RW + 6) tmpC.lerp(dr < RW + 2 ? cMud : cSand, 1 - sstep((dr - RW) / 6));
    const dp = pathDist(x, z); if (dp < 4) tmpC.lerp(cSand, (1 - sstep((dp - 1.6) / 2.4)) * 0.95);
    const pf = placeFlat(x, z); if (pf > 0.6) tmpC.lerp(cPlaza, (pf - 0.6) * 1.6);
    if (h > 6 && Math.max(Math.abs(x) - 150, -z - 140, z - 160) > 0) tmpC.lerp(cRock, clamp((h - 6) / 10, 0, 1)).lerp(cSnow, clamp((h - 26) / 12, 0, 0.7));
    tcol[i * 3] = tmpC.r; tcol[i * 3 + 1] = tmpC.g; tcol[i * 3 + 2] = tmpC.b;
  }
  tg.setAttribute('color', new THREE.BufferAttribute(tcol, 3)); tg.computeVertexNormals();
  const DX = (X1 - X0) / SX, DZ = (Z1 - Z0) / SZ;
  function groundRaw(x, z) { // استيفاء ثنائي على الشبكة نفسها
    const gx = clamp((x - X0) / DX, 0, SX - 0.001), gz = clamp((z - Z0) / DZ, 0, SZ - 0.001); const ix = Math.floor(gx), iz = Math.floor(gz), fx = gx - ix, fz = gz - iz;
    const at = (a, b) => tpos.getY(b * (SX + 1) + a); return lerp(lerp(at(ix, iz), at(ix + 1, iz), fx), lerp(at(ix, iz + 1), at(ix + 1, iz + 1), fx), fz);
  }
  function onBridge(x, z) { for (const b of bridges) { const dx = x - b.x, dz = z - b.z; const s = dx * b.ax + dz * b.az, w = dx * b.tx + dz * b.tz; if (Math.abs(s) < b.L / 2 && Math.abs(w) < b.W / 2) return { b, s }; } return null; }
  const deckY = s => 1.25 + 1.5 * (1 - (2 * s / 24) ** 2);
  function groundY(x, z) { const ob = onBridge(x, z); if (ob) return Math.max(deckY(ob.s), groundRaw(x, z)); return groundRaw(x, z); }

  /* ═════════ المشهد الخارجي ═════════ */
  const world = new THREE.Scene();
  const HORIZON = new Col('#c4e3f4');
  world.fog = new THREE.Fog(HORIZON, 90, low ? 260 : 380);
  const sky = new THREE.Mesh(new THREE.SphereGeometry(700, 24, 12), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new Col('#2b7fd8') }, hor: { value: HORIZON }, sun: { value: new V3(0.45, 0.62, -0.64).normalize() } },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: 'uniform vec3 top; uniform vec3 hor; uniform vec3 sun; varying vec3 vP; void main(){ float h = max(vP.y,0.0); vec3 c = mix(hor, top, pow(h,0.38)); float s = max(dot(vP, sun),0.0); c += vec3(1.0,0.93,0.75)*pow(s,280.0)*1.6 + vec3(1.0,0.9,0.7)*pow(s,8.0)*0.18; gl_FragColor = vec4(c,1.0);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' }));
  world.add(sky);
  world.add(new THREE.HemisphereLight('#dff1ff', '#7a9a55', 1.55));
  const sunL = new THREE.DirectionalLight('#fff3dc', 2.6); sunL.position.set(45, 62, -64); world.add(sunL); world.add(sunL.target);
  sunL.castShadow = !low; sunL.shadow.mapSize.set(2048, 2048); const sc = sunL.shadow.camera; sc.left = -70; sc.right = 70; sc.top = 70; sc.bottom = -70; sc.near = 1; sc.far = 220; sunL.shadow.bias = -0.0006; sunL.shadow.normalBias = 0.6;
  const terrain = new THREE.Mesh(tg, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true })); terrain.receiveShadow = !low; world.add(terrain);

  // ماء النهر بنسيج متحرك
  function waterTex() { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.fillStyle = '#3fa9c9'; x.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 70; i++) { x.strokeStyle = 'rgba(255,255,255,' + (0.08 + Math.random() * 0.22) + ')'; x.lineWidth = 1 + Math.random() * 2; const y = Math.random() * 128, X = Math.random() * 128; x.beginPath(); x.moveTo(X, y); x.quadraticCurveTo(X + 10, y - 3, X + 22 + Math.random() * 14, y); x.stroke(); }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t; }
  const wtex = waterTex();
  const waterMat = new THREE.MeshPhongMaterial({ map: wtex, color: '#bfe9f5', transparent: true, opacity: 0.88, shininess: 90, specular: new Col('#ffffff') });
  { const pts = riverCurve.getSpacedPoints(300); const pos = [], uv = [], idx = []; let L = 0; const HW = RW + 2.4;
    pts.forEach((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)]; const tx = b.x - a.x, tz = b.z - a.z, l = Math.hypot(tx, tz); const nx = -tz / l, nz = tx / l; if (i) L += p.distanceTo(pts[i - 1]);
      pos.push(p.x + nx * HW, WATER_Y, p.z + nz * HW, p.x - nx * HW, WATER_Y, p.z - nz * HW); uv.push(L / 14, 0, L / 14, 1); if (i) { const k = i * 2; idx.push(k - 2, k - 1, k, k - 1, k + 1, k); } });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    const river = new THREE.Mesh(g, waterMat); river.receiveShadow = !low; world.add(river); }

  /* ═════════ المباني ═════════ */
  const colliders = []; // صناديق موجهة {x,z,c,s,hx,hz}
  const addBox = (x, z, rot, hx, hz) => colliders.push({ x, z, c: Math.cos(rot), s: Math.sin(rot), hx, hz });
  const circles = []; const addCircle = (x, z, r) => circles.push({ x, z, r });
  function building(p) {
    const parts = []; const { w, d, h } = p; const wall = p.glass ? '#d9eef6' : p.key === 'bridge' ? '#d8c7a5' : '#f1e6d0', trim = '#e2d2b0', dark = '#5b4636', acc = p.acc;
    parts.push(part(G.box, wall, 0, h / 2, 0, 0, 0, 0, w, h, d)); parts.push(part(G.box, '#d9c7a3', 0, -0.9, 0, 0, 0, 0, w + 0.6, 2, d + 0.6));
    parts.push(part(G.box, trim, 0, 0.25, 0, 0, 0, 0, w + 0.6, 0.5, d + 0.6));
    parts.push(part(G.box, acc, 0, h + 0.25, 0, 0, 0, 0, w + 0.5, 0.5, d + 0.5));
    for (let i = -w / 2 + 0.6; i <= w / 2 - 0.4; i += 1.4) { parts.push(part(G.box, trim, i, h + 0.75, d / 2 + 0.1, 0, 0, 0, 0.7, 0.5, 0.3)); parts.push(part(G.box, trim, i, h + 0.75, -d / 2 - 0.1, 0, 0, 0, 0.7, 0.5, 0.3)); }
    // الباب بقوس
    const dw = p.big ? 3.4 : 2.6, dh = p.big ? 4.6 : 3.6;
    parts.push(part(G.box, acc, 0, dh / 2 + 0.2, d / 2 + 0.25, 0, 0, 0, dw + 0.8, dh + 0.6, 0.4));
    parts.push(part(G.box, dark, 0, dh / 2, d / 2 + 0.47, 0, 0, 0, dw, dh - 0.2, 0.1));
    parts.push(part(G.halfCyl, dark, 0, dh - 0.1, d / 2 + 0.47, -Math.PI / 2, 0, 0, dw, 0.1, dw));
    // نوافذ مقوسة
    const win = p.glass ? '#7cc4dc' : '#3b5363'; const wy = h * 0.58;
    for (let i = -w / 2 + 2; i <= w / 2 - 1.6; i += 3) { if (Math.abs(i) < dw) continue; [1, -1].forEach(sd => { parts.push(part(G.box, win, i, wy, sd * (d / 2 + 0.05), 0, 0, 0, 1.2, 1.8, 0.12)); parts.push(part(G.halfCyl, win, i, wy + 0.9, sd * (d / 2 + 0.05), -Math.PI / 2, 0, 0, 1.2, 0.12, 1.2)); }); }
    for (let i = -d / 2 + 2; i <= d / 2 - 1.6; i += 3) [1, -1].forEach(sd => { parts.push(part(G.box, win, sd * (w / 2 + 0.05), wy, i, 0, 0, 0, 0.12, 1.8, 1.2)); });
    if (p.glass) { for (let i = -w / 2; i <= w / 2; i += 2) parts.push(part(G.box, '#f8fafc', i, h / 2, d / 2 + 0.06, 0, 0, 0, 0.18, h, 0.14)); }
    if (p.cols) for (let i = -w / 2 + 1.5; i <= w / 2 - 1.4; i += 2.6) { if (Math.abs(i) < dw * 0.8) continue; parts.push(part(G.cyl, '#fbf7ee', i, h / 2, d / 2 + 1.4, 0, 0, 0, 0.8, h, 0.8)); }
    if (p.cols) parts.push(part(G.box, trim, 0, h - 0.2, d / 2 + 1.4, 0, 0, 0, w, 0.5, 1.4));
    if (p.dome) { const r = p.big ? Math.min(w, d) * 0.55 : Math.min(w, d) * 0.42; parts.push(part(G.cyl, wall, 0, h + 1, 0, 0, 0, 0, r * 1.1, 1.2, r * 1.1)); parts.push(part(G.dome, p.dome, 0, h + 1.6, 0, 0, 0, 0, r * 2, r * 1.7, r * 2)); parts.push(part(G.cyl6, '#d6b26a', 0, h + 1.6 + r * 0.85 + 0.6, 0, 0, 0, 0, 0.18, 1.2, 0.18)); parts.push(part(G.sph, '#d6b26a', 0, h + 1.6 + r * 0.85 + 1.3, 0, 0, 0, 0, 0.45, 0.45, 0.45));
      if (p.minor) [-1, 1].forEach(sd => { parts.push(part(G.dome, p.dome, sd * w * 0.33, h + 0.4, 0, 0, 0, 0, 2.6, 2.2, 2.6)); }); }
    // لافتة ملونة فوق الباب
    parts.push(part(G.box, '#fffaf0', 0, dh + 1.15, d / 2 + 0.5, 0, 0, 0, dw + 2.2, 0.9, 0.12));
    const m = mesh(merge(parts), vmat); m.position.set(p.c[0], flatH(p.c[0], p.c[1]) - 0.1, p.c[1]); m.rotation.y = p.rot; world.add(m);
    addBox(p.c[0], p.c[1], p.rot, w / 2 + 0.4, d / 2 + 0.4 + (p.cols ? 1.4 : 0));
    p.baseY = m.position.y; p.top = m.position.y + h + (p.dome ? 4 : 1.5);
  }
  ORDER.forEach(k => building(P[k]));

  // الجسران
  bridges.forEach(b => {
    const parts = []; const N = 12;
    for (let i = 0; i < N; i++) { const s = -b.L / 2 + (i + 0.5) * b.L / N; const y = deckY(s); parts.push(part(G.box, '#cdb894', 0, y - 0.35, s, 0, 0, 0, b.W, 0.7, b.L / N + 0.05)); [1, -1].forEach(sd => parts.push(part(G.box, '#b9a37d', sd * (b.W / 2 + 0.15), y + 0.35, s, 0, 0, 0, 0.35, 0.8, b.L / N + 0.05))); }
    [-6, 0, 6].forEach(s => parts.push(part(G.cyl, '#a8916b', 0, (deckY(s) - 2.5) / 2 - 0.3, s, 0, 0, 0, 2.2, deckY(s) + 2.2, 2.2)));
    const m = mesh(merge(parts), vmat); m.position.set(b.x, 0, b.z); m.rotation.y = Math.atan2(b.ax, b.az); world.add(m);
  });

  // زينة المحطات: النافورة، السوق، البئر، الأعمدة، المقاعد
  const decor = []; const addDecor = (g, x, z, ry = 0) => { _m.compose(_p.set(x, groundRaw(x, z), z), _q.setFromEuler(_e.set(0, ry, 0)), _s.set(1, 1, 1)); g.applyMatrix4(_m); decor.push(g); };
  const FOUNT = [-30, -21];
  { const parts = [part(G.cyl, '#e8dcc2', 0, 0.45, 0, 0, 0, 0, 7, 0.9, 7), part(G.cyl, '#5fb6cf', 0, 0.8, 0, 0, 0, 0, 6.2, 0.1, 6.2), part(G.cyl, '#e8dcc2', 0, 1.4, 0, 0, 0, 0, 0.9, 2.2, 0.9), part(G.cyl, '#e8dcc2', 0, 2.5, 0, 0, 0, 0, 2.6, 0.3, 2.6), part(G.cyl, '#6cc3da', 0, 2.68, 0, 0, 0, 0, 2.2, 0.08, 2.2)];
    addDecor(merge(parts), FOUNT[0], FOUNT[1]); addCircle(FOUNT[0], FOUNT[1], 3.8);
    [[-6, 0], [6, 0], [0, 6], [0, -6]].forEach(([a, b]) => { const g = merge([part(G.box, '#8b5e3c', 0, 0.45, 0, 0, 0, 0, 2.2, 0.15, 0.6), part(G.box, '#6b4a2f', -0.9, 0.22, 0, 0, 0, 0, 0.15, 0.45, 0.5), part(G.box, '#6b4a2f', 0.9, 0.22, 0, 0, 0, 0, 0.15, 0.45, 0.5)]); addDecor(g, FOUNT[0] + a * 1.1, FOUNT[1] + b * 1.1, a ? Math.PI / 2 : 0); }); }
  const fountainSpray = (() => { const n = low ? 80 : 180; const g = new THREE.BufferGeometry(); const pos = new Float32Array(n * 3); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); const pts = new THREE.Points(g, new THREE.PointsMaterial({ color: '#e8f8ff', size: 0.22, transparent: true, opacity: 0.85 })); pts.position.set(FOUNT[0], groundRaw(...FOUNT), FOUNT[1]); world.add(pts); const ph = Array.from({ length: n }, () => Math.random()); const ang = ph.map(() => Math.random() * Math.PI * 2); return t => { for (let i = 0; i < n; i++) { const k = (ph[i] + t * 0.6) % 1; const r = k * 2.6; pos[i * 3] = Math.cos(ang[i]) * r; pos[i * 3 + 2] = Math.sin(ang[i]) * r; pos[i * 3 + 1] = 2.8 + 3.2 * k - 6 * k * k; } g.attributes.position.needsUpdate = true; }; })();
  // السوق
  const MK = P.market.trig;
  const awn = ['#e11d48', '#f59e0b', '#16a34a', '#2563eb', '#9333ea', '#ea580c'];
  [[-10, -6], [-10, 4], [10, -6], [10, 4], [-3, 12], [5, 12]].forEach(([a, b], i) => { const x = MK[0] + a, z = MK[1] + b; const ry = Math.atan2(-a, -b) ;
    const parts = [part(G.box, '#a47148', 0, 0.55, 0, 0, 0, 0, 3.6, 1.1, 1.6)];
    [[-1.7, -0.7], [1.7, -0.7], [-1.7, 0.9], [1.7, 0.9]].forEach(([u, v]) => parts.push(part(G.box, '#6b4a2f', u, 1.3, v, 0, 0, 0, 0.12, 2.6, 0.12)));
    parts.push(part(G.box, awn[i], 0, 2.7, 0.1, -0.25, 0, 0, 4.2, 0.12, 2.6)); for (let s = -1.5; s <= 1.5; s += 0.75) parts.push(part(G.sph, ['#f97316', '#eab308', '#84cc16', '#dc2626'][(i + s * 4 + 8) % 4 | 0], s, 1.25, -0.2, 0, 0, 0, 0.5, 0.4, 0.5));
    addDecor(merge(parts), x, z, ry); addCircle(x, z, 2); });
  // البئر
  const WL = [P.well.trig[0] - 5, P.well.trig[1] + 4];
  { const parts = [part(G.cyl, '#9f8f78', 0, 0.6, 0, 0, 0, 0, 2.6, 1.2, 2.6), part(G.cyl, '#2b4a5a', 0, 1.15, 0, 0, 0, 0, 2.0, 0.05, 2.0), part(G.box, '#6b4a2f', -1.2, 1.7, 0, 0, 0, 0, 0.18, 2.2, 0.18), part(G.box, '#6b4a2f', 1.2, 1.7, 0, 0, 0, 0, 0.18, 2.2, 0.18), part(G.box, '#7c2d12', 0, 2.9, 0, 0, 0, 0.0, 3.2, 0.2, 1.6), part(G.cyl, '#8b5e3c', 0, 2.3, 0, 0, 0, Math.PI / 2, 0.2, 2.3, 0.2)];
    addDecor(merge(parts), WL[0], WL[1]); addCircle(WL[0], WL[1], 1.6); }
  // جناح تلة النخيل وأعمدة الإنارة الحجرية على جانبي البداية
  if (decor.length) { const m = mesh(merge(decor), vmat); world.add(m); }

  /* ═════════ الأشجار والنخيل والعشب والصخور ═════════ */
  const occupied = (x, z, pad) => { if (pathDist(x, z) < 4 + pad) return true; if (riverDist(x, z) < RW + 3) return true; for (const k of ORDER) { const p = P[k]; if (Math.hypot(x - p.c[0], z - p.c[1]) < Math.max(p.w, p.d) * 0.75 + 6 + pad) return true; if (Math.hypot(x - p.trig[0], z - p.trig[1]) < 9) return true; } if (Math.hypot(x - START[0], z - START[1]) < 10) return true; if (Math.hypot(x - MK[0], z - MK[1]) < 16) return true; if (Math.hypot(x - FOUNT[0], z - FOUNT[1]) < 11) return true; return Math.abs(x) > 168 || z < -160 || z > 180; };
  function scatter(n, pad, bias) { const out = []; let tries = 0; while (out.length < n && tries < n * 30) { tries++; let x = X0 + 10 + rnd() * (X1 - X0 - 20), z = Z0 + 10 + rnd() * (Z1 - Z0 - 20); if (bias) { const b = bias(); if (b) { x = b[0]; z = b[1]; } } if (!occupied(x, z, pad)) out.push([x, z]); } return out; }
  const treeGeo = merge([part(G.cyl6, '#7a5232', 0, 1.3, 0, 0, 0, 0, 0.55, 2.6, 0.55), part(G.ico, '#ffffff', 0, 3.6, 0, 0, 0, 0, 3.6, 3.2, 3.6), part(G.ico, '#ffffff', 0.9, 4.6, 0.3, 0.4, 0.3, 0, 2.4, 2.2, 2.4), part(G.ico, '#ffffff', -0.8, 4.2, -0.5, 0.2, 0.9, 0, 2.2, 2, 2.2)]);
  // يُلوَّن الجذع بلونه، والتاج بلون النسخة: نُعيد تلوين الجذع بقيم أعلى من ١ لا تتأثر كثيرًا
  const treeMat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  const trees = scatter(low ? 220 : 380, 1.5); const tim = new THREE.InstancedMesh(treeGeo, treeMat, trees.length); tim.castShadow = !low; tim.receiveShadow = !low;
  const tc = new Col(); trees.forEach(([x, z], i) => { const s = 0.75 + rnd() * 0.6; _m.compose(_p.set(x, groundRaw(x, z) - 0.2, z), _q.setFromEuler(_e.set(0, rnd() * 6, 0)), _s.set(s, s * (0.9 + rnd() * 0.3), s)); tim.setMatrixAt(i, _m); tc.setHSL(0.26 + rnd() * 0.08, 0.45 + rnd() * 0.2, 0.36 + rnd() * 0.12); tim.setColorAt(i, tc); addCircle(x, z, 0.7 * s); });
  world.add(tim);
  const palmParts = [part(G.cyl6, '#9b7a52', 0, 3, 0, 0, 0, 0.06, 0.45, 6, 0.45), part(G.cyl6, '#8a6a45', 0, 1.2, 0, 0, 0, 0, 0.6, 0.6, 0.6), part(G.sph, '#7a5a35', 0, 6, 0, 0, 0, 0, 0.8, 0.6, 0.8)];
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; palmParts.push(part(G.box, '#3f8f3a', Math.cos(a) * 1.5, 5.75, Math.sin(a) * 1.5, Math.sin(a) * 0.45, -a, -Math.cos(a) * 0.45, 3.4, 0.08, 0.7)); }
  palmParts.forEach((g, i) => { if (i > 2) { const c = g.attributes.color; for (let k = 0; k < c.count; k++) c.setXYZ(k, 0.25 + (i % 2) * 0.05, 0.55 + (i % 3) * 0.04, 0.22); } });
  const palmGeo = merge(palmParts);
  const palmSpots = scatter(low ? 90 : 150, 0.8, () => { const r = rnd(); if (r < 0.35) return [-80 + (rnd() - 0.5) * 60, 112 + (rnd() - 0.5) * 50]; if (r < 0.6) { const p = RIV[Math.floor(rnd() * RIV.length)]; const s = rnd() < 0.5 ? 1 : -1; return [p[0] + s * (RW + 4 + rnd() * 6), p[1] + s * (RW + 4 + rnd() * 6) * 0.3]; } if (r < 0.8) { const k = ORDER[Math.floor(rnd() * ORDER.length)]; const p = P[k]; const a = rnd() * 6.28; const d = Math.max(p.w, p.d) * 0.75 + 7 + rnd() * 6; return [p.c[0] + Math.cos(a) * d, p.c[1] + Math.sin(a) * d]; } return null; });
  const pim = new THREE.InstancedMesh(palmGeo, vmat, palmSpots.length); pim.castShadow = !low;
  palmSpots.forEach(([x, z], i) => { const s = 0.8 + rnd() * 0.45; _m.compose(_p.set(x, groundRaw(x, z) - 0.2, z), _q.setFromEuler(_e.set(0, rnd() * 6, (rnd() - 0.5) * 0.12)), _s.set(s, s, s)); pim.setMatrixAt(i, _m); addCircle(x, z, 0.5); });
  world.add(pim);
  // صخور
  const rocks = scatter(70, 0.5); const rim = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), new THREE.MeshLambertMaterial({ color: '#a39b8b', flatShading: true }), rocks.length); rim.castShadow = !low;
  rocks.forEach(([x, z], i) => { const s = 0.4 + rnd() * 1.2; _m.compose(_p.set(x, groundRaw(x, z) + s * 0.2, z), _q.setFromEuler(_e.set(rnd(), rnd() * 6, rnd())), _s.set(s, s * 0.7, s * 1.1)); rim.setMatrixAt(i, _m); if (s > 0.9) addCircle(x, z, s * 0.8); }); world.add(rim);
  // عشب وزهور (لا تُعيق الحركة)
  const grassN = low ? 500 : 1600; const gim = new THREE.InstancedMesh(new THREE.ConeGeometry(0.18, 0.8, 4), new THREE.MeshLambertMaterial({ color: '#5e9b3e' }), grassN);
  for (let i = 0; i < grassN; i++) { let x, z, t = 0; do { x = X0 + 15 + rnd() * (X1 - X0 - 30); z = Z0 + 15 + rnd() * (Z1 - Z0 - 30); t++; } while ((pathDist(x, z) < 3 || riverDist(x, z) < RW + 1) && t < 10); const s = 0.6 + rnd() * 0.9; _m.compose(_p.set(x, groundRaw(x, z) + 0.25 * s, z), _q.setFromEuler(_e.set((rnd() - 0.5) * 0.4, rnd() * 6, (rnd() - 0.5) * 0.4)), _s.set(s, s, s)); gim.setMatrixAt(i, _m); }
  world.add(gim);
  const flN = low ? 150 : 420; const fim = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.16, 0), new THREE.MeshLambertMaterial({ color: '#ffffff' }), flN); const fcols = ['#f43f5e', '#facc15', '#ffffff', '#a78bfa', '#fb923c'];
  for (let i = 0; i < flN; i++) { let x, z; do { x = X0 + 15 + rnd() * (X1 - X0 - 30); z = Z0 + 15 + rnd() * (Z1 - Z0 - 30); } while (pathDist(x, z) < 3 || riverDist(x, z) < RW + 2); _m.compose(_p.set(x, groundRaw(x, z) + 0.28, z), _q.identity(), _s.set(1, 1, 1)); fim.setMatrixAt(i, _m); fim.setColorAt(i, tc.set(fcols[i % 5])); }
  world.add(fim);

  /* ═════════ السحب والطيور ═════════ */
  const cloudGeo = merge([part(G.ico, '#ffffff', 0, 0, 0, 0, 0, 0, 14, 7, 10), part(G.ico, '#ffffff', 8, -1, 2, 0.4, 0, 0, 10, 6, 8), part(G.ico, '#ffffff', -8, -1, -1, 0, 0.5, 0, 11, 5.5, 8), part(G.ico, '#f4f8fb', 3, 3, -2, 0.2, 0.2, 0, 9, 6, 7)]);
  const CL = 16; const cim = new THREE.InstancedMesh(cloudGeo, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, emissive: '#ffffff', emissiveIntensity: 0.45, fog: false }), CL);
  const clouds = Array.from({ length: CL }, () => ({ x: (rnd() - 0.5) * 700, z: (rnd() - 0.5) * 700, y: 95 + rnd() * 60, s: 0.8 + rnd() * 1.4, v: 1.5 + rnd() * 2 })); world.add(cim);
  const BN = 7; const wingGeo = new THREE.BufferGeometry(); wingGeo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -0.25, 0, 0, 0.25, 1.4, 0, 0], 3)); wingGeo.computeVertexNormals();
  const bim = new THREE.InstancedMesh(wingGeo, new THREE.MeshBasicMaterial({ color: '#334155', side: THREE.DoubleSide }), BN * 2);
  const birds = Array.from({ length: BN }, (_, i) => ({ cx: (rnd() - 0.5) * 200, cz: (rnd() - 0.5) * 200, r: 25 + rnd() * 40, y: 22 + rnd() * 18, w: (0.12 + rnd() * 0.1) * (rnd() < 0.5 ? 1 : -1), ph: rnd() * 6 })); world.add(bim);

  /* ═════════ الشخصيات ═════════ */
  function person(o) {
    const parts = []; const robe = o.robe || '#f8fafc', skin = '#c99a6b';
    parts.push(part(G.cyl, robe, 0, 0.85, 0, 0, 0, 0, 0.8, 1.7, 0.7)); parts.push(part(G.cone, robe, 0, 0.35, 0, 0, 0, 0, 1.0, 0.7, 0.9));
    if (o.bisht) { parts.push(part(G.cyl, o.bisht, 0, 1.0, -0.04, 0, 0, 0, 0.9, 1.5, 0.76)); parts.push(part(G.box, '#d6b26a', 0.18, 1.45, 0.34, 0, 0, 0, 0.04, 0.9, 0.04)); parts.push(part(G.box, '#d6b26a', -0.18, 1.45, 0.34, 0, 0, 0, 0.04, 0.9, 0.04)); }
    [-1, 1].forEach(s => parts.push(part(G.cyl, o.bisht || robe, s * 0.5, 1.25, 0, 0, 0, s * 0.18, 0.22, 0.95, 0.22)));
    [-1, 1].forEach(s => parts.push(part(G.sph, skin, s * 0.6, 0.78, 0.02, 0, 0, 0, 0.18, 0.18, 0.18)));
    parts.push(part(G.sph, skin, 0, 1.98, 0, 0, 0, 0, 0.58, 0.64, 0.58));
    if (o.female) { parts.push(part(G.sph, o.head || '#111827', 0, 2.02, -0.02, 0, 0, 0, 0.66, 0.72, 0.66)); parts.push(part(G.cone, o.head || '#111827', 0, 1.62, -0.05, 0, 0, 0, 0.95, 0.7, 0.85)); parts.push(part(G.box, skin, 0, 2.02, 0.27, 0, 0, 0, 0.32, 0.2, 0.08)); }
    else {
      parts.push(part(G.sph, o.head || '#ffffff', 0, 2.12, -0.03, 0, 0, 0, 0.7, 0.5, 0.7)); parts.push(part(G.box, o.head || '#ffffff', 0, 1.72, -0.22, 0.12, 0, 0, 0.74, 0.8, 0.22));
      [-1, 1].forEach(sd => parts.push(part(G.box, o.head || '#ffffff', sd * 0.33, 1.75, 0.02, 0, 0, sd * 0.08, 0.1, 0.75, 0.42)));
      parts.push(part(G.torus, '#111827', 0, 2.22, -0.02, Math.PI / 2, 0, 0, 0.6, 0.6, 0.45)); parts.push(part(G.box, '#3b2a20', 0, 1.82, 0.27, 0, 0, 0, 0.3, 0.12, 0.05));
      if (o.beard) parts.push(part(G.box, o.beard, 0, 1.74, 0.25, 0, 0, 0, 0.36, 0.22, 0.12));
    }
    parts.push(part(G.box, '#1f2937', -0.13, 2.0, 0.28, 0, 0, 0, 0.08, 0.08, 0.04)); parts.push(part(G.box, '#1f2937', 0.13, 2.0, 0.28, 0, 0, 0, 0.08, 0.08, 0.04));
    const m = mesh(merge(parts), vmat); m.scale.setScalar(o.scale || 0.95); return m;
  }
  const LOOK = { salem: { robe: '#f8fafc', head: '#e8e8e8', beard: '#2b1d14' }, asim: { robe: '#f1f5f9', bisht: '#7c4a1e', head: '#ffffff', beard: '#9ca3af' }, hamid: { robe: '#e5e7eb', bisht: '#374151', head: '#ffffff', beard: '#e5e7eb' }, noura: { female: true, robe: '#1f2937', head: '#111827' }, fahd: { robe: '#d6c3a5', head: '#dc2626', beard: '#3b2a20' }, huda: { female: true, robe: '#312e81', head: '#1e1b4b' } };
  const player = person(LOOK.salem); player.name = 'player';
  const ppos = new V3(START[0], 0, START[1]); let pyaw = Math.PI; // يواجه الشمال (−z)
  const npcs = [];
  CONTENT.chapters.forEach(c => { const p = P[c.place]; const m = person(LOOK[c.teacher]); const x = p.trig[0], z = p.trig[1]; m.position.set(x, groundY(x, z), z); world.add(m); npcs.push({ m, c, p, base: m.position.y, ph: rnd() * 6 }); addCircle(x, z, 0.6); });
  world.add(player);

  /* ═════════ العلامة الذهبية للهدف ═════════ */
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 60, 16, 1, true), new THREE.MeshBasicMaterial({ color: '#ffd36b', transparent: true, opacity: 0.28, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.6, 0.12, 8, 32), new THREE.MeshBasicMaterial({ color: '#f59e0b' })); ring.rotation.x = Math.PI / 2;
  world.add(beam); world.add(ring);

  /* ═════════ القاعة الدراسية (مشهد داخلي واحد يتلوّن لكل فصل) ═════════ */
  const hall = new THREE.Scene(); hall.background = new Col('#efe6d3'); hall.fog = new THREE.Fog('#efe6d3', 30, 60);
  hall.add(new THREE.HemisphereLight('#fff8ec', '#8a7a62', 1.7));
  const hl = new THREE.DirectionalLight('#fff2d6', 1.8); hl.position.set(-12, 10, 4); hall.add(hl);
  const HW2 = 11, HD2 = 11;
  function woodTex() { const c = document.createElement('canvas'); c.width = 256; c.height = 256; const x = c.getContext('2d'); for (let i = 0; i < 8; i++) { x.fillStyle = ['#b98552', '#a8743f', '#c39062', '#b07a47'][i % 4]; x.fillRect(0, i * 32, 256, 32); x.fillStyle = 'rgba(0,0,0,.12)'; x.fillRect(0, i * 32, 256, 2); for (let k = 0; k < 6; k++) { x.fillStyle = 'rgba(80,40,10,.12)'; x.fillRect(Math.random() * 256, i * 32 + Math.random() * 30, 40 + Math.random() * 60, 1); } }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(4, 3); t.colorSpace = THREE.SRGBColorSpace; return t; }
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(HW2 * 2, HD2 * 2), new THREE.MeshLambertMaterial({ map: woodTex() })); floor.rotation.x = -Math.PI / 2; hall.add(floor);
  const accentMat = new THREE.MeshLambertMaterial({ color: '#0f766e' });
  { const parts = [];
    parts.push(part(G.box, '#f5ecdb', 0, 3.5, -HD2, 0, 0, 0, HW2 * 2, 7, 0.3), part(G.box, '#f5ecdb', 0, 3.5, HD2, 0, 0, 0, HW2 * 2, 7, 0.3), part(G.box, '#f5ecdb', -HW2, 3.5, 0, 0, 0, 0, 0.3, 7, HD2 * 2), part(G.box, '#f5ecdb', HW2, 3.5, 0, 0, 0, 0, 0.3, 7, HD2 * 2));
    parts.push(part(G.box, '#fffaf2', 0, 7, 0, 0, 0, 0, HW2 * 2, 0.2, HD2 * 2));
    parts.push(part(G.box, '#7a5232', 0, 2.9, -HD2 + 0.2, 0, 0, 0, 9.4, 3.6, 0.15), part(G.box, '#1f4d3a', 0, 2.9, -HD2 + 0.3, 0, 0, 0, 9, 3.2, 0.1), part(G.box, '#c8b08a', 0, 1.2, -HD2 + 0.45, 0, 0, 0, 9, 0.12, 0.3));
    parts.push(part(G.box, '#8b5e3c', 3.6, 0.55, -HD2 + 2.4, 0, 0, 0, 2.6, 1.1, 1.1));
    for (let z = -HD2 + 2.5; z < HD2 - 1; z += 3.2) parts.push(part(G.box, '#bfe6ff', -HW2 + 0.2, 3.9, z, 0, 0, 0, 0.1, 3.2, 1.8));
    parts.push(part(G.box, '#5b4636', 0, 1.6, HD2 - 0.2, 0, 0, 0, 2.4, 3.2, 0.1), part(G.box, '#16a34a', 0, 3.6, HD2 - 0.25, 0, 0, 0, 1.4, 0.4, 0.05));
    parts.push(part(G.box, '#a47148', HW2 - 2.2, 0.5, 6, 0, 0, 0, 2.4, 1, 1.4), part(G.sph, '#f59e0b', HW2 - 2.2, 1.25, 6, 0, 0, 0, 0.5, 0.5, 0.5));
    for (let i = 0; i < 6; i++) parts.push(part(G.cyl, '#fbf7ee', -HW2 + 0.4, 3.5, -HD2 + 0.4 + i * 3.1, 0, 0, 0, 0.4, 7, 0.4));
    const room = new THREE.Mesh(merge(parts), vmat); hall.add(room);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(HW2 * 2 - 0.4, 0.35, 0.05), accentMat); stripe.position.set(0, 6.2, -HD2 + 0.2); hall.add(stripe);
    const stripe2 = stripe.clone(); stripe2.position.z = HD2 - 0.2; hall.add(stripe2);
    const deskG = merge([part(G.box, '#c39062', 0, 0.78, 0, 0, 0, 0, 1.6, 0.08, 0.8), part(G.box, '#6b4a2f', -0.7, 0.39, 0, 0, 0, 0, 0.08, 0.78, 0.7), part(G.box, '#6b4a2f', 0.7, 0.39, 0, 0, 0, 0, 0.08, 0.78, 0.7), part(G.box, '#4b5563', 0, 0.48, 0.75, 0, 0, 0, 0.6, 0.06, 0.5), part(G.box, '#4b5563', 0, 0.8, 1.0, 0, 0, 0, 0.6, 0.6, 0.06)]);
    const desks = []; for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) desks.push([[-6.6, -3.6, 3.6, 6.6][c], -4 + r * 2.8]);
    const dim = new THREE.InstancedMesh(deskG, vmat, desks.length); desks.forEach(([x, z], i) => { _m.compose(_p.set(x, 0, z), _q.identity(), _s.set(1, 1, 1)); dim.setMatrixAt(i, _m); }); hall.add(dim);
    hall.userData.desks = desks;
  }
  const hallTeacher = { m: null };
  const HALL = { board: [0, -HD2 + 1.6], teacher: [-5.6, -HD2 + 2.4], desk: [HW2 - 2.2, 6], exit: [0, HD2 - 1.2] };
  let hallCh = null;

  /* ═════════ الإدخال ═════════ */
  const keys = {}; let joy = { x: 0, y: 0 };
  addEventListener('keydown', e => { if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return; keys[e.code] = true; if ((e.code === 'KeyE' || e.code === 'Enter') && !UI.isBusy() && promptTarget) { e.preventDefault(); doInteract(); } if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code) && !UI.isBusy()) e.preventDefault(); });
  addEventListener('keyup', e => { keys[e.code] = false; });
  addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
  let camYaw = 0, camPitch = 0.32, camDist = 9; let drag = null;
  const cv = renderer.domElement;
  cv.addEventListener('pointerdown', e => { drag = { id: e.pointerId, x: e.clientX, y: e.clientY }; cv.setPointerCapture(e.pointerId); try { window.Sfx.init(); } catch (er) {} });
  cv.addEventListener('pointermove', e => { if (!drag || drag.id !== e.pointerId) return; camYaw -= (e.clientX - drag.x) * 0.006; camPitch = clamp(camPitch + (e.clientY - drag.y) * 0.004, 0.05, 1.2); drag.x = e.clientX; drag.y = e.clientY; });
  cv.addEventListener('pointerup', () => drag = null); cv.addEventListener('pointercancel', () => drag = null);
  cv.addEventListener('wheel', e => { camDist = clamp(camDist + e.deltaY * 0.01, 4, 18); }, { passive: true });
  // عصا اللمس
  const touchUI = document.getElementById('touch'); if (matchMedia('(pointer:coarse)').matches) touchUI.hidden = false;
  const joyEl = document.getElementById('joy'), joyK = joyEl.querySelector('i'); let jid = null;
  const joyMove = e => { const r = joyEl.getBoundingClientRect(); let dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2); const l = Math.hypot(dx, dy), mx = r.width / 2; if (l > mx) { dx *= mx / l; dy *= mx / l; } joy.x = dx / mx; joy.y = dy / mx; joyK.style.transform = `translate(${dx}px,${dy}px)`; };
  joyEl.addEventListener('pointerdown', e => { jid = e.pointerId; joyEl.setPointerCapture(jid); joyMove(e); try { window.Sfx.init(); } catch (er) {} });
  joyEl.addEventListener('pointermove', e => { if (e.pointerId === jid) joyMove(e); });
  const joyEnd = () => { jid = null; joy.x = joy.y = 0; joyK.style.transform = ''; }; joyEl.addEventListener('pointerup', joyEnd); joyEl.addEventListener('pointercancel', joyEnd);
  document.getElementById('act').onclick = () => { if (!UI.isBusy() && promptTarget) doInteract(); };
  const promptEl = document.getElementById('prompt'); promptEl.onclick = () => { if (!UI.isBusy() && promptTarget) doInteract(); };

  /* ═════════ التسميات فوق المحطات ═════════ */
  const labelsEl = document.getElementById('labels'); const LBL = [];
  CONTENT.chapters.forEach(c => { const p = P[c.place]; const d = document.createElement('div'); d.className = 'lbl3d'; labelsEl.appendChild(d); LBL.push({ d, c, p, pos: new V3(p.c[0], p.top + 1, p.c[1]) }); });
  npcs.forEach(n => { const d = document.createElement('div'); d.className = 'lbl3d npc'; d.textContent = CONTENT.chars[n.c.teacher].name.split(' —')[0]; labelsEl.appendChild(d); LBL.push({ d, npc: n, pos: new V3() }); });
  const HLBL = ['board', 'teacher', 'desk', 'exit'].map(k => { const d = document.createElement('div'); d.className = 'lbl3d'; d.style.display = 'none'; labelsEl.appendChild(d); return { k, d, pos: new V3() }; });
  function refreshLabels() {
    const cur = UI.current();
    LBL.forEach(L => { if (L.npc) return; const open = UI.isOpen(L.c); const passed = (UI.state().ch[L.c.id] || {}).passed; L.d.textContent = UI.ar(L.c.num) + ' · ' + L.c.placeName + (passed ? ' ✔' : open ? '' : ' 🔒'); L.d.classList.toggle('cur', CONTENT.chapters[cur] === L.c); L.d.classList.toggle('lock', !open); });
  }
  const _v = new V3();
  function placeLabel(d, pos, maxD) { _v.copy(pos).project(camera); const dist = camera.position.distanceTo(pos); if (_v.z > 1 || dist > maxD || Math.abs(_v.x) > 1.1 || Math.abs(_v.y) > 1.1) { d.style.display = 'none'; return; } d.style.display = ''; d.style.left = ((_v.x + 1) / 2 * innerWidth) + 'px'; d.style.top = ((1 - _v.y) / 2 * innerHeight) + 'px'; d.style.opacity = clamp(1.4 - dist / maxD, 0.25, 1); }

  /* ═════════ الخريطة المصغّرة ═════════ */
  const mm = document.getElementById('minimap'), mx = mm.getContext('2d'); const MMS = 300;
  const mmBg = document.createElement('canvas'); mmBg.width = mmBg.height = 760; { const x = mmBg.getContext('2d'); const sc = 760 / (X1 - X0);
    x.fillStyle = '#9fcf7f'; x.fillRect(0, 0, 760, 760); x.lineCap = 'round'; x.lineJoin = 'round';
    x.strokeStyle = '#e3cf9e'; x.lineWidth = 5; x.beginPath(); PATH.forEach(([a, b], i) => { const X = (a - X0) * sc, Y = (b - Z0) * sc; i ? x.lineTo(X, Y) : x.moveTo(X, Y); }); x.stroke();
    x.strokeStyle = '#4fb3d4'; x.lineWidth = RW * 2 * sc; x.beginPath(); RIV.forEach(([a, b], i) => { const X = (a - X0) * sc, Y = (b - Z0) * sc; i ? x.lineTo(X, Y) : x.moveTo(X, Y); }); x.stroke();
    ORDER.forEach(k => { const p = P[k]; x.save(); x.translate((p.c[0] - X0) * sc, (p.c[1] - Z0) * sc); x.rotate(-p.rot); x.fillStyle = '#f4ead6'; x.fillRect(-p.w * sc / 2, -p.d * sc / 2, p.w * sc, p.d * sc); x.restore(); }); }
  function drawMinimap(tgt) {
    const x = mx; const R = 85; const sc = MMS / (R * 2); const bs = 760 / (X1 - X0);
    x.save(); x.clearRect(0, 0, MMS, MMS); x.beginPath(); x.arc(150, 150, 150, 0, 7); x.clip();
    x.translate(150, 150); x.rotate(camYaw); x.scale(sc / bs, sc / bs); x.translate(-(ppos.x - X0) * bs, -(ppos.z - Z0) * bs); x.drawImage(mmBg, 0, 0);
    x.setTransform(1, 0, 0, 1, 0, 0);
    const toMM = (wx, wz) => { const dx = wx - ppos.x, dz = wz - ppos.z; const c = Math.cos(camYaw), s = Math.sin(camYaw); return [150 + (dx * c - dz * s) * sc, 150 + (dx * s + dz * c) * sc]; };
    const cur = UI.current();
    ORDER.forEach((k, i) => { const [X, Y] = toMM(P[k].trig[0], P[k].trig[1]); const d = Math.hypot(X - 150, Y - 150); const f = d > 138 ? 138 / d : 1; x.fillStyle = i === cur ? '#f59e0b' : (UI.state().ch[CONTENT.chapters[i].id] || {}).passed ? '#15803d' : '#64748b'; x.beginPath(); x.arc(150 + (X - 150) * f, 150 + (Y - 150) * f, i === cur ? 9 : 6, 0, 7); x.fill(); x.fillStyle = '#fff'; x.font = 'bold 10px sans-serif'; x.textAlign = 'center'; x.fillText(i + 1, 150 + (X - 150) * f, 150 + (Y - 150) * f + 3.5); });
    x.save(); x.translate(150, 150); x.rotate(Math.PI - (pyaw - camYaw)); x.fillStyle = '#0f766e'; x.strokeStyle = '#fff'; x.lineWidth = 2; x.beginPath(); x.moveTo(0, -11); x.lineTo(8, 8); x.lineTo(0, 4); x.lineTo(-8, 8); x.closePath(); x.fill(); x.stroke(); x.restore();
    x.restore();
  }

  /* ═════════ التفاعل ═════════ */
  let promptTarget = null; const autoIntroDone = new Set();
  function interactables() {
    const list = [];
    if (hallCh) { const c = hallCh; list.push({ k: 'board', x: HALL.board[0], z: HALL.board[1], r: 3.2, t: 'اقرأ دروس السبورة', ch: c }, { k: 'teacher', x: HALL.teacher[0], z: HALL.teacher[1], r: 2.6, t: 'تحدّث إلى ' + CONTENT.chars[c.teacher].name.split(' —')[0], ch: c }, { k: 'desk', x: HALL.desk[0], z: HALL.desk[1], r: 2.6, t: 'طاولة التحدي: ' + c.mission.title, ch: c }, { k: 'exit', x: HALL.exit[0], z: HALL.exit[1], r: 2.4, t: 'اخرج إلى العالم', ch: c }); return list; }
    CONTENT.chapters.forEach(c => { const p = P[c.place]; list.push({ k: 'station', x: p.trig[0], z: p.trig[1], r: 3.4, t: 'تحدّث إلى ' + CONTENT.chars[c.teacher].name.split(' —')[0] + ' — ' + c.title, ch: c }, { k: 'door', x: p.door[0] + p.nx * 1.2, z: p.door[1] + p.nz * 1.2, r: 3.2, t: 'ادخل ' + c.hall.split(' — ')[0], ch: c }); });
    return list;
  }
  function doInteract() { const t = promptTarget; if (!t) return; promptTarget = null; promptEl.hidden = true; UI.interact(t.k, t.ch.place); }
  function enterHall(c) {
    hallCh = c; accentMat.color.set(P[c.place].acc); world.remove(player); hall.add(player);
    if (hallTeacher.m) hall.remove(hallTeacher.m); hallTeacher.m = person(LOOK[c.teacher]); hallTeacher.m.position.set(HALL.teacher[0], 0, HALL.teacher[1]); hallTeacher.m.rotation.y = 0.5; hall.add(hallTeacher.m);
    ppos.set(0, 0, HD2 - 4.2); pyaw = Math.PI; camYaw = 0; camPitch = 0.2; camDist = 6.5;
    HLBL[0].d.textContent = '📚 السبورة · ' + c.hall.split(' — ')[1]; HLBL[1].d.textContent = '🗣️ ' + CONTENT.chars[c.teacher].name.split(' —')[0] + ' · التحدي والاختبار'; HLBL[2].d.textContent = '🎯 ' + c.mission.title; HLBL[3].d.textContent = '🚪 الخروج';
    LBL.forEach(L => L.d.style.display = 'none'); try { window.Sfx.setIndoor(true); } catch (e) {}
  }
  function exitHall(c) {
    hall.remove(player); world.add(player); const p = P[c.place]; hallCh = null;
    ppos.set(p.door[0] + p.nx * 3.5, 0, p.door[1] + p.nz * 3.5); pyaw = p.rot; camYaw = p.rot + Math.PI; camDist = 9; camPitch = 0.32;
    HLBL.forEach(h => h.d.style.display = 'none'); try { window.Sfx.setIndoor(false); } catch (e) {} refreshLabels();
  }
  function teleport(key) {
    if (hallCh) { UI.interact('exit', hallCh.place); }
    const p = P[key]; const fx = p.trig[0] + p.nx * 4, fz = p.trig[1] + p.nz * 4; ppos.set(fx, 0, fz); pyaw = p.rot + Math.PI; camYaw = p.rot;
  }
  Object.assign(UI.api, { teleport, enterHall, exitHall, onProgress: refreshLabels, onStart: () => { refreshLabels(); } });
  refreshLabels();

  /* ═════════ التصادم ═════════ */
  function collide(pos, r) {
    if (hallCh) { pos.x = clamp(pos.x, -HW2 + 0.8, HW2 - 0.8); pos.z = clamp(pos.z, -HD2 + 1.6, HD2 - 0.8);
      hall.userData.desks.forEach(([x, z]) => pushBox(pos, r, { x, z: z + 0.3, c: 1, s: 0, hx: 0.85, hz: 0.75 })); pushCircle(pos, r, { x: HALL.teacher[0], z: HALL.teacher[1], r: 0.5 }); pushBox(pos, r, { x: HALL.desk[0], z: HALL.desk[1], c: 1, s: 0, hx: 1.2, hz: 0.7 }); pushBox(pos, r, { x: 3.6, z: -HD2 + 2.4, c: 1, s: 0, hx: 1.3, hz: 0.55 }); return; }
    pos.x = clamp(pos.x, -165, 165); pos.z = clamp(pos.z, -155, 175);
    colliders.forEach(b => { if (Math.abs(pos.x - b.x) < 30 && Math.abs(pos.z - b.z) < 30) pushBox(pos, r, b); });
    circles.forEach(c => { if (Math.abs(pos.x - c.x) < 4 && Math.abs(pos.z - c.z) < 4) pushCircle(pos, r, c); });
  }
  function pushCircle(pos, r, c) { const dx = pos.x - c.x, dz = pos.z - c.z, d = Math.hypot(dx, dz), m = r + c.r; if (d < m && d > 1e-4) { pos.x = c.x + dx / d * m; pos.z = c.z + dz / d * m; } }
  function pushBox(pos, r, b) { const dx = pos.x - b.x, dz = pos.z - b.z; let lx = dx * b.c - dz * b.s, lz = dx * b.s + dz * b.c; const cx = clamp(lx, -b.hx, b.hx), cz = clamp(lz, -b.hz, b.hz); let ox = lx - cx, oz = lz - cz; const d = Math.hypot(ox, oz);
    if (d < r) { if (d < 1e-4) { const px = b.hx - Math.abs(lx), pz = b.hz - Math.abs(lz); if (px < pz) { lx = Math.sign(lx || 1) * (b.hx + r); } else { lz = Math.sign(lz || 1) * (b.hz + r); } } else { lx = cx + ox / d * r; lz = cz + oz / d * r; }
      pos.x = b.x + lx * b.c + lz * b.s; pos.z = b.z - lx * b.s + lz * b.c; } }

  /* ═════════ الحلقة ═════════ */
  let lastT = performance.now(); let t = 0, stepT = 0, fpsAcc = 0, fpsN = 0, fpsChecked = false, mmT = 0, labelT = 0;
  const compass = document.querySelector('#compass div'); const compassBox = document.getElementById('compass');
  const camTarget = new V3(), camPos = new V3(); let started = false;
  UI.api.onStart = () => { started = true; refreshLabels(); };
  if (document.getElementById('start').hidden) started = true;
  if (loadingEl) loadingEl.textContent = 'العالم جاهز ✔';

  function frame() {
    requestAnimationFrame(frame);
    const now = performance.now(); const dt = Math.min((now - lastT) / 1000, 0.05); lastT = now; t += dt;
    if (!fpsChecked && started && t > 3) { fpsAcc += dt; fpsN++; if (fpsAcc > 4) { fpsChecked = true; const fps = fpsN / fpsAcc; if (fps < 34 && !low) { low = true; renderer.shadowMap.enabled = false; sunL.castShadow = false; gim.visible = false; renderer.setPixelRatio(1); world.fog.far = 260; } } }
    const busy = UI.isBusy();
    // الحركة
    let ix = 0, iz = 0;
    if (!busy && started) { if (keys.KeyW || keys.ArrowUp) iz -= 1; if (keys.KeyS || keys.ArrowDown) iz += 1; if (keys.KeyA || keys.ArrowLeft) ix -= 1; if (keys.KeyD || keys.ArrowRight) ix += 1; ix += joy.x; iz += joy.y; }
    const il = Math.hypot(ix, iz); let speed = 0;
    const inWater = !hallCh && riverDist(ppos.x, ppos.z) < RW + 0.8 && !onBridge(ppos.x, ppos.z);
    if (il > 0.08) {
      const nx = ix / Math.max(1, il), nz = iz / Math.max(1, il);
      const fwdX = -Math.sin(camYaw), fwdZ = -Math.cos(camYaw), rgtX = Math.cos(camYaw), rgtZ = -Math.sin(camYaw);
      const mvx = rgtX * nx - fwdX * nz, mvz = rgtZ * nx - fwdZ * nz;
      speed = (keys.ShiftLeft || keys.ShiftRight || il > 0.95 && joy.x * joy.x + joy.y * joy.y > 0.9 ? 10.5 : 6) * (inWater ? 0.5 : 1) * (hallCh ? 0.6 : 1) * Math.min(1, il);
      ppos.x += mvx * speed * dt; ppos.z += mvz * speed * dt;
      const ty = Math.atan2(mvx, mvz); let d = ty - pyaw; d = Math.atan2(Math.sin(d), Math.cos(d)); pyaw += d * Math.min(1, dt * 12);
      if (!hallCh && Math.abs(camYaw - pyaw) > 0.01 && !drag && il > 0.5 && iz < 0.5) { let dc = (pyaw + Math.PI) - camYaw; dc = Math.atan2(Math.sin(dc), Math.cos(dc)); camYaw += dc * dt * 0.8 * (Math.abs(ix) > 0.3 ? 1 : 0.3); }
    }
    collide(ppos, 0.55);
    const gy = hallCh ? 0 : (inWater ? Math.max(groundRaw(ppos.x, ppos.z), -1.5) : groundY(ppos.x, ppos.z));
    ppos.y = lerp(ppos.y || gy, gy, Math.min(1, dt * 14));
    const bob = speed > 0 && !reduced ? Math.abs(Math.sin(t * speed * 1.4)) * 0.12 : 0;
    player.position.set(ppos.x, ppos.y + bob, ppos.z); player.rotation.y = pyaw; player.rotation.z = speed > 0 && !reduced ? Math.sin(t * speed * 1.4) * 0.04 : 0;
    if (speed > 0) { stepT += dt * speed * 0.33; if (stepT > 1) { stepT = 0; try { window.Sfx.step(hallCh ? 'stone' : inWater ? 'water' : onBridge(ppos.x, ppos.z) ? 'stone' : 'grass'); } catch (e) {} } }
    // الكاميرا
    camTarget.set(ppos.x, ppos.y + 1.7, ppos.z); if (hallCh) { camTarget.x -= Math.sin(camYaw) * 3; camTarget.z -= Math.cos(camYaw) * 3; camTarget.y = 2.2; }
    const cd = hallCh ? Math.min(camDist, 7.5) : camDist;
    camPos.set(ppos.x + Math.sin(camYaw) * Math.cos(camPitch) * cd, ppos.y + 1.7 + Math.sin(camPitch) * cd, ppos.z + Math.cos(camYaw) * Math.cos(camPitch) * cd);
    if (hallCh) { camPos.x = clamp(camPos.x, -HW2 + 0.6, HW2 - 0.6); camPos.z = clamp(camPos.z, -HD2 + 0.6, HD2 - 0.6); camPos.y = Math.min(camPos.y, 6.5); }
    else { const gh = groundY(camPos.x, camPos.z) + 0.8; if (camPos.y < gh) camPos.y = gh; }
    camera.position.lerp(camPos, Math.min(1, dt * 10)); camera.lookAt(camTarget);
    // الطبيعة الحية
    if (!hallCh) {
      wtex.offset.x -= dt * 0.09; wtex.offset.y = Math.sin(t * 0.3) * 0.02;
      if (Math.hypot(ppos.x - FOUNT[0], ppos.z - FOUNT[1]) < 90) fountainSpray(t);
      clouds.forEach((c, i) => { c.x += c.v * dt; if (c.x > 380) c.x = -380; _m.compose(_p.set(c.x, c.y, c.z), _q.identity(), _s.set(c.s, c.s, c.s)); cim.setMatrixAt(i, _m); }); cim.instanceMatrix.needsUpdate = true;
      birds.forEach((b, i) => { const a = b.ph + t * b.w * 3; const x = b.cx + Math.cos(a) * b.r, z = b.cz + Math.sin(a) * b.r, y = b.y + Math.sin(t * 0.7 + i) * 2; const hd = a + (b.w > 0 ? Math.PI / 2 : -Math.PI / 2); const fl = Math.sin(t * 9 + i * 2) * 0.6;
        [1, -1].forEach((s, k) => { _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(0, -hd, s * fl, 'YXZ')), _s.set(s, 1, 1)); bim.setMatrixAt(i * 2 + k, _m); }); }); bim.instanceMatrix.needsUpdate = true;
      npcs.forEach(n => { n.m.position.y = n.base + (reduced ? 0 : Math.sin(t * 2 + n.ph) * 0.03); const d = Math.hypot(ppos.x - n.m.position.x, ppos.z - n.m.position.z); if (d < 14) { const ty = Math.atan2(ppos.x - n.m.position.x, ppos.z - n.m.position.z); let dd = ty - n.m.rotation.y; dd = Math.atan2(Math.sin(dd), Math.cos(dd)); n.m.rotation.y += dd * Math.min(1, dt * 4); } });
      sunL.position.set(ppos.x + 45, 62, ppos.z - 64); sunL.target.position.set(ppos.x, 0, ppos.z);
      // الأصوات بحسب القرب
      try { const S = window.Sfx; if (S && S.on) { S.setRiver(clamp(1 - (riverDist(ppos.x, ppos.z) - RW) / 45, 0, 1)); S.setFountain(clamp(1 - Math.hypot(ppos.x - FOUNT[0], ppos.z - FOUNT[1]) / 30, 0, 1)); S.setMarket(clamp(1 - Math.hypot(ppos.x - MK[0], ppos.z - MK[1]) / 40, 0, 1)); } } catch (e) {}
    } else if (hallTeacher.m) { const ty = Math.atan2(ppos.x - hallTeacher.m.position.x, ppos.z - hallTeacher.m.position.z); hallTeacher.m.rotation.y += (Math.atan2(Math.sin(ty - hallTeacher.m.rotation.y), Math.cos(ty - hallTeacher.m.rotation.y))) * Math.min(1, dt * 4); }
    // الهدف: العمود والبوصلة
    const ob = UI.objective(); let tgt = null;
    if (ob && ob.place) { const p = P[ob.place]; const cst = UI.state().ch[ob.ch.id] || {};
      if (hallCh) { if (ob.inHall) { const allRead = ob.ch.lessons.every(l => cst.les && cst.les[l.id]); tgt = allRead ? (cst.mission ? HALL.teacher : HALL.desk) : HALL.board; } else tgt = HALL.exit; }
      else tgt = ob.door ? [p.door[0] + p.nx * 1.2, p.door[1] + p.nz * 1.2] : p.trig; }
    if (tgt && !hallCh) { const y = groundY(tgt[0], tgt[1]); beam.visible = ring.visible = true; beam.position.set(tgt[0], y + 30, tgt[1]); ring.position.set(tgt[0], y + 0.15, tgt[1]); ring.scale.setScalar(1 + Math.sin(t * 3) * 0.12); beam.material.opacity = 0.18 + Math.sin(t * 2) * 0.06; }
    else { beam.visible = ring.visible = false; }
    if (tgt && started) { compassBox.hidden = false; const ang = Math.atan2(tgt[0] - ppos.x, tgt[1] - ppos.z); const rel = ang - camYaw + Math.PI; compass.style.transform = `rotate(${-rel}rad)`; const d = Math.hypot(tgt[0] - ppos.x, tgt[1] - ppos.z); compassBox.style.opacity = d < 4 ? 0.25 : 1; } else compassBox.hidden = true;
    // التفاعل القريب
    promptTarget = null;
    if (!busy && started) { let best = null, bd = 1e9; interactables().forEach(it => { const d = Math.hypot(ppos.x - it.x, ppos.z - it.z); if (d < it.r && d < bd) { bd = d; best = it; } }); promptTarget = best;
      // تشغيل قصة الفصل الحالي تلقائيًا عند الاقتراب أول مرة
      if (best && best.k === 'station' && ob && ob.ch === best.ch && !(UI.state().ch[best.ch.id] || {}).intro && !autoIntroDone.has(best.ch.id) && UI.isOpen(best.ch)) { autoIntroDone.add(best.ch.id); doInteract(); }
    }
    if (promptTarget) { promptEl.hidden = false; promptEl.innerHTML = '<kbd>' + (matchMedia('(pointer:coarse)').matches ? '✋' : 'E') + '</kbd>' + promptTarget.t; } else promptEl.hidden = true;
    // التسميات والخريطة
    labelT += dt; if (labelT > 0.033) { labelT = 0;
      if (!hallCh) { LBL.forEach(L => { if (L.npc) { L.pos.set(L.npc.m.position.x, L.npc.m.position.y + 2.6, L.npc.m.position.z); placeLabel(L.d, L.pos, 28); } else placeLabel(L.d, L.pos, L.d.classList.contains('cur') ? 400 : 95); }); }
      else HLBL.forEach(h => { const p = HALL[h.k]; h.pos.set(p[0], h.k === 'board' ? 5.2 : h.k === 'exit' ? 4.1 : 2.9, p[1]); placeLabel(h.d, h.pos, 40); }); }
    mmT += dt; if (mmT > 0.1 && !hallCh) { mmT = 0; mm.hidden = false; drawMinimap(tgt); } else if (hallCh) mm.hidden = true;
    UI.tick(dt);
    renderer.render(hallCh ? hall : world, camera);
  }
  camera.position.set(ppos.x, 6, ppos.z + 10);
  frame();
}
