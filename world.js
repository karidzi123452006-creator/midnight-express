// world.js — процедурний світ «Опівнічного експреса»: вагони, пейзаж за вікнами, дощ, моделі персонажів.
import * as THREE from 'three';

// ---------------------------------------------------------------- константи світу
export const CAR_LEN = 20, GAP = 2, TRAIN_SPEED = 14;
export const zS = (i) => -i * (CAR_LEN + GAP);      // задня стінка вагона i
export const zE = (i) => zS(i) - CAR_LEN;           // передня стінка вагона i
export const SIGN = { period: 18, z0: -5.5, speed: 9, x: -4.8 };
export const CHASM = { z1: -55, z2: -51 };
export const STATIONS = ['Туманне', 'Вербова Балка', 'Совиний Яр', 'Тиха Пристань'];
export const FREQS = [88.5, 91.2, 94.7, 97.3, 100.8, 103.4, 106.1];
export const TABLE_Y = 0.78;
export const MAIN_Y = 0.81;
export const ITEM_DEFS = {
  watch:  { name: 'Кишеньковий годинник', pos: [-1.45, -34.3], ok: true },
  cup:    { name: 'Порцелянова чашка',    pos: [ 1.45, -38.2], ok: true },
  ticket: { name: 'Квиток машиніста',     pos: [ 1.45, -30.75], ok: true },
  spoon:  { name: 'Срібна ложка',         pos: [-1.45, -31.0], ok: false },
  candle: { name: 'Недогарок свічки',     pos: [ 1.45, -34.6], ok: false },
  glove:  { name: 'Мереживна рукавичка',  pos: [-1.45, -38.0], ok: false },
};
// [x, z, y] — ліхтарі тепла
export const LANTERNS = [[-1.55, -1.0, 0], [-1.65, -22.9, 1.3], [1.7, -27.0, 0], [-1.6, -45.0, 0], [1.6, -62.9, 0], [1.55, -67.8, 0]];
export const MAIN_SPOTS = [[-1.7, -40.75], [-1.35, -40.75], [-1.0, -40.75]];
export const SPHERE_HOME = [1.4, 1.02, -47.5];
export const FUSE_POS = [-1.7, 1.2, -62.2];
export const KEY_POS = [1.65, 1.02, -40.9];
export const DIARY_POS = [[-1.3, 0.48, -12.4], [1.5, TABLE_Y, -31.3], [1.7, 0.92, -59.5]];
export const COND_WAYPOINTS = [[0, -29.6], [0, -35], [0, -40.4], [0, -35]];

// ---------------------------------------------------------------- текстури
function canvasTex(w, h, draw, nearest = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  if (nearest) { t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; }
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function speckle(g, w, h, n, cols) {
  for (let i = 0; i < n; i++) {
    g.fillStyle = cols[i % cols.length];
    g.fillRect((Math.random() * w) | 0, (Math.random() * h) | 0, 1 + ((Math.random() * 2) | 0), 1 + ((Math.random() * 2) | 0));
  }
}
let _glow = null;
export function glowTexture() {
  if (_glow) return _glow;
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,0.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  _glow = new THREE.CanvasTexture(c);
  return _glow;
}
export function makeGlow(color, size, opacity = 0.8) {
  const m = new THREE.SpriteMaterial({ map: glowTexture(), color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false });
  const s = new THREE.Sprite(m); s.scale.set(size, size, 1);
  return s;
}
export function textSprite(text, { size = 0.32, color = '#fff6dc', bg = 'rgba(10,14,28,0.65)', font = 'bold 34px Georgia' } = {}) {
  const c = document.createElement('canvas');
  const g = c.getContext('2d'); g.font = font;
  const w = Math.ceil(g.measureText(text).width) + 28; c.width = w; c.height = 52;
  g.font = font; g.fillStyle = bg;
  g.beginPath(); g.roundRect ? g.roundRect(0, 0, w, 52, 14) : g.rect(0, 0, w, 52); g.fill();
  g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, w / 2, 28);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, fog: false }));
  s.scale.set(size * w / 52, size, 1);
  return s;
}
export function drawClock(g, S, hour) {
  const c = S / 2;
  g.fillStyle = '#3a2a18'; g.beginPath(); g.arc(c, c, c - 1, 0, 7); g.fill();
  g.fillStyle = '#e9dfc4'; g.beginPath(); g.arc(c, c, c * 0.9, 0, 7); g.fill();
  g.fillStyle = '#2a1d10'; g.font = `bold ${Math.round(S * 0.11)}px Georgia`; g.textAlign = 'center'; g.textBaseline = 'middle';
  for (let i = 1; i <= 12; i++) {
    const a = i / 12 * Math.PI * 2;
    g.fillText(String(i), c + Math.sin(a) * c * 0.68, c - Math.cos(a) * c * 0.68 + S * 0.005);
  }
  for (let i = 0; i < 60; i++) {
    const a = i / 60 * Math.PI * 2, r1 = c * (i % 5 ? 0.84 : 0.8), r2 = c * 0.88;
    g.strokeStyle = '#2a1d10'; g.lineWidth = i % 5 ? 1 : 3;
    g.beginPath(); g.moveTo(c + Math.sin(a) * r1, c - Math.cos(a) * r1); g.lineTo(c + Math.sin(a) * r2, c - Math.cos(a) * r2); g.stroke();
  }
  const hand = (a, len, wd, col) => {
    g.strokeStyle = col; g.lineWidth = wd; g.lineCap = 'round';
    g.beginPath(); g.moveTo(c, c); g.lineTo(c + Math.sin(a) * len, c - Math.cos(a) * len); g.stroke();
  };
  hand(0, c * 0.7, S * 0.022, '#1a120a');
  hand(hour / 12 * Math.PI * 2, c * 0.46, S * 0.045, '#7a1010');
  g.fillStyle = '#1a120a'; g.beginPath(); g.arc(c, c, S * 0.03, 0, 7); g.fill();
  g.strokeStyle = 'rgba(60,40,20,0.6)'; g.lineWidth = 1.5;   // тріщина на склі
  g.beginPath(); g.moveTo(c * 0.4, c * 0.3); g.lineTo(c * 0.8, c * 0.7); g.lineTo(c * 0.75, c * 1.1); g.lineTo(c * 1.2, c * 1.5); g.stroke();
}

function makeMats() {
  const L = (o) => new THREE.MeshLambertMaterial({ flatShading: true, ...o });
  const wood = canvasTex(32, 32, (g, w, h) => {
    g.fillStyle = '#6b4026'; g.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 8) { g.fillStyle = '#4a2a16'; g.fillRect(x, 0, 1, h); }
    speckle(g, w, h, 90, ['#7a4a2c', '#5a3420', '#83532f']);
  });
  const panel = canvasTex(32, 32, (g, w, h) => {
    g.fillStyle = '#2f4a3e'; g.fillRect(0, 0, w, h); speckle(g, w, h, 70, ['#36564a', '#28403a']);
    g.fillStyle = '#8a7340'; g.fillRect(0, 0, w, 1);
  });
  const cream = canvasTex(32, 32, (g, w, h) => {
    g.fillStyle = '#b9a986'; g.fillRect(0, 0, w, h); speckle(g, w, h, 70, ['#c7b894', '#a89875']);
    g.fillStyle = '#8f7c55'; for (let x = 0; x < w; x += 16) g.fillRect(x, 0, 1, h);
  });
  const carpet = canvasTex(32, 32, (g, w, h) => {
    g.fillStyle = '#4e1619'; g.fillRect(0, 0, w, h); g.fillStyle = '#6c2522';
    for (let y = 0; y < h; y += 8) for (let x = ((y / 8) % 2) * 4; x < w; x += 8) g.fillRect(x, y, 4, 4);
    g.fillStyle = '#a07c34'; g.fillRect(0, 0, w, 1); speckle(g, w, h, 40, ['#3c1012']);
  });
  const tiles = canvasTex(32, 32, (g, w, h) => {
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { g.fillStyle = (x + y) % 2 ? '#2b2a2e' : '#cfc6ae'; g.fillRect(x * 8, y * 8, 8, 8); }
    speckle(g, w, h, 50, ['rgba(0,0,0,0.25)']);
  });
  const metal = canvasTex(32, 32, (g, w, h) => {
    g.fillStyle = '#3b4047'; g.fillRect(0, 0, w, h); speckle(g, w, h, 80, ['#454b53', '#30343a', '#5a4030']);
    g.fillStyle = '#20242a'; g.fillRect(0, 0, w, 1); g.fillRect(0, 0, 1, h);
    g.fillStyle = '#6b7079'; [[4, 4], [28, 4], [4, 28], [28, 28]].forEach(([x, y]) => g.fillRect(x, y, 2, 2));
  });
  const planks = canvasTex(32, 32, (g, w, h) => {
    g.fillStyle = '#3d2b1d'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 6) { g.fillStyle = '#2a1d12'; g.fillRect(0, y, w, 1); }
    speckle(g, w, h, 70, ['#4a3524', '#2f2116', '#3f5a3a']);
  });
  const ground = canvasTex(64, 64, (g, w, h) => {
    g.fillStyle = '#0d1614'; g.fillRect(0, 0, w, h); speckle(g, w, h, 500, ['#122019', '#0a100f', '#16241c', '#1b2a22']);
  });
  const gravel = canvasTex(32, 32, (g, w, h) => {
    g.fillStyle = '#26262a'; g.fillRect(0, 0, w, h); speckle(g, w, h, 300, ['#3a3a40', '#1a1a1d', '#4a4a50']);
  });
  const rainGlass = canvasTex(64, 128, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    for (let i = 0; i < 70; i++) {
      const x = Math.random() * w, y = Math.random() * h, l = 3 + Math.random() * 14;
      g.fillStyle = `rgba(200,220,255,${0.25 + Math.random() * 0.4})`; g.fillRect(x, y, 1, l);
      g.fillRect(x - 1, y + l, 2, 2);
    }
  }, false);
  return {
    wood: L({ map: wood }), panel: L({ map: panel }), cream: L({ map: cream, side: THREE.DoubleSide }), carpet: L({ map: carpet }),
    tiles: L({ map: tiles }), metal: L({ map: metal }), planks: L({ map: planks }), metalDS: L({ map: metal, side: THREE.DoubleSide }),
    ground: L({ map: ground }), gravel: L({ map: gravel }), groundTex: ground, gravelTex: gravel,
    dark: L({ color: 0x18181d }), brass: L({ color: 0xb8893a }), cloth: L({ color: 0x6d2f3a }), white: L({ color: 0xe8e2d0 }),
    linen: L({ color: 0xd9d2bf }), bellows: L({ color: 0x1d1d22 }), rail: L({ color: 0x5a5d63 }), red: L({ color: 0xa01818 }),
    copper: L({ color: 0xa0562e }), green: L({ color: 0x2c4a32 }),
    glass: new THREE.MeshBasicMaterial({ color: 0x7f9fc8, transparent: true, opacity: 0.1, depthWrite: false, side: THREE.DoubleSide }),
    rainGlass: new THREE.MeshBasicMaterial({ map: rainGlass, transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide }),
    rainGlassTex: rainGlass,
    black: new THREE.MeshBasicMaterial({ color: 0x030306 }),
  };
}

// box з UV у світових одиницях, щоб текстури не розтягувались
function boxGeo(w, h, d, s = 1) {
  const g = new THREE.BoxGeometry(w, h, d);
  const uv = g.attributes.uv;
  const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) {
    const i = f * 4 + k;
    uv.setXY(i, uv.getX(i) * dims[f][0] / s, uv.getY(i) * dims[f][1] / s);
  }
  return g;
}

// ---------------------------------------------------------------- моделі
export function makeCharacter(color, name) {
  const g = new THREE.Group();
  const mats = [];
  const M = (c) => { const m = new THREE.MeshLambertMaterial({ color: c, flatShading: true, transparent: true, opacity: 1 }); mats.push(m); return m; };
  const coat = M(color), dark = M(0x2a2a33), skin = M(0xf3d6bd), white = M(0xffffff), black = M(0x111111), blush = M(0xff8f8f);
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.32, 0.78, 8), coat); body.position.y = 0.66; g.add(body);
  for (const s of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.3, 6), dark); leg.position.set(s * 0.11, 0.15, 0); g.add(leg);
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.08, 0.2), dark); boot.position.set(s * 0.11, 0.04, -0.03); g.add(boot);
  }
  const headPivot = new THREE.Group(); headPivot.position.y = 1.05; g.add(headPivot);
  const head = new THREE.Mesh(new THREE.IcosahedronGeometry(0.3, 1), skin); head.position.y = 0.22; headPivot.add(head);
  const hood = new THREE.Mesh(new THREE.SphereGeometry(0.335, 9, 6, 0, Math.PI * 2, 0, Math.PI * 0.56), coat);
  hood.position.y = 0.24; hood.rotation.x = 0.62; headPivot.add(hood);
  const pupils = [];
  for (const s of [-1, 1]) {
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.088, 8, 6), white); e.position.set(s * 0.115, 0.22, -0.245); e.scale.z = 0.6; headPivot.add(e);
    const p = new THREE.Mesh(new THREE.SphereGeometry(0.048, 6, 5), black); p.position.set(s * 0.115, 0.215, -0.3); headPivot.add(p); pupils.push(p);
    const shine = new THREE.Mesh(new THREE.SphereGeometry(0.016, 4, 3), white); shine.position.set(s * 0.115 + 0.02, 0.24, -0.335); headPivot.add(shine);
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.045, 5, 4), blush); b.position.set(s * 0.19, 0.11, -0.22); b.scale.z = 0.4; headPivot.add(b);
  }
  const aim = new THREE.Group(); aim.position.set(0.24, 0.86, -0.1); g.add(aim);
  const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.06, 0.32, 6), coat); arm.rotation.x = Math.PI / 2; arm.position.z = -0.12; aim.add(arm);
  const torch = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.2, 8), dark); torch.rotation.x = Math.PI / 2; torch.position.z = -0.3; aim.add(torch);
  const lens = makeGlow(0xfff2c0, 0.25, 0.9); lens.position.z = -0.42; aim.add(lens);
  const light = new THREE.SpotLight(0xfff0d0, 9, 16, 0.42, 0.5, 1.5);
  light.position.set(0, 0, -0.4); aim.add(light); light.target.position.set(0, 0, -4); aim.add(light.target);
  const label = textSprite(name || '???', { size: 0.17 }); label.position.y = 1.78; g.add(label);
  const bubble = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false, fog: false })); bubble.visible = false; bubble.position.y = 2.08; g.add(bubble);
  const ch = {
    group: g, headPivot, aim, light, lens, pupils, mats, label, bubble, body,
    setPhantom(on) {
      for (const m of mats) { m.opacity = on ? 0.32 : 1; m.depthWrite = !on; }
      coat.emissive.setHex(on ? 0x2244aa : 0x000000);
    },
    setName(n) {
      g.remove(ch.label); ch.label = textSprite(n || '???', { size: 0.17 }); ch.label.position.y = 1.78; g.add(ch.label);
    },
    showBubble(text) {
      const c = document.createElement('canvas'); const x = c.getContext('2d'); x.font = 'bold 36px Georgia';
      const w = Math.ceil(x.measureText(text).width) + 40; c.width = w; c.height = 70;
      x.fillStyle = '#fff6dc'; x.beginPath(); x.roundRect ? x.roundRect(0, 0, w, 56, 18) : x.rect(0, 0, w, 56); x.fill();
      x.beginPath(); x.moveTo(w / 2 - 10, 55); x.lineTo(w / 2, 70); x.lineTo(w / 2 + 10, 55); x.fill();
      x.font = 'bold 36px Georgia'; x.fillStyle = '#2a1a10'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, w / 2, 30);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
      if (bubble.material.map) bubble.material.map.dispose();
      bubble.material.map = t; bubble.material.needsUpdate = true; bubble.scale.set(0.3 * w / 70, 0.3, 1); bubble.visible = true;
    },
  };
  return ch;
}

export function makeConductor() {
  const g = new THREE.Group();
  const L = (c) => new THREE.MeshLambertMaterial({ color: c, flatShading: true, transparent: true });
  const coat = L(0x1a2233), pale = L(0xb9bcc6), white = L(0xe9e4d6), gold = L(0xc79a3a), dark = L(0x0e1016);
  const mats = [coat, pale, white, gold, dark];
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.44, 1.5, 7), coat); body.position.y = 0.78; g.add(body);
  const sh = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.14, 0.3), coat); sh.position.y = 1.5; g.add(sh);
  for (let i = 0; i < 3; i++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.025, 4, 3), gold); b.position.set(0, 1.35 - i * 0.2, -0.2 - i * 0.025); g.add(b); }
  const headPivot = new THREE.Group(); headPivot.position.y = 1.6; g.add(headPivot);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.14, 6), pale); neck.position.y = 0.04; headPivot.add(neck);
  const head = new THREE.Mesh(new THREE.IcosahedronGeometry(0.19, 1), pale); head.scale.y = 1.25; head.position.y = 0.26; headPivot.add(head);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.08, 10), white); band.position.y = 0.3; headPivot.add(band);
  const cap = new THREE.Group(); cap.position.y = 0.44; headPivot.add(cap);
  const capTop = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.2, 0.13, 10), dark); cap.add(capTop);
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.025, 0.16), dark); visor.position.set(0, -0.06, -0.2); cap.add(visor);
  const badge = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.05, 0.02), gold); badge.position.set(0, 0.01, -0.22); cap.add(badge);
  const armL = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.8, 6), coat); armL.position.set(-0.32, 1.12, 0); armL.rotation.z = 0.12; g.add(armL);
  const handL = new THREE.Mesh(new THREE.SphereGeometry(0.06, 5, 4), pale); handL.position.set(-0.37, 0.7, 0); g.add(handL);
  const armR = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.6, 6), coat); armR.position.set(0.3, 1.25, -0.22); armR.rotation.x = 1.0; g.add(armR);
  const lantern = new THREE.Group(); lantern.position.set(0.3, 1.0, -0.48); g.add(lantern);
  const lt = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.04, 0.16), dark); lt.position.y = 0.14; lantern.add(lt);
  const lb = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.04, 0.16), dark); lb.position.y = -0.12; lantern.add(lb);
  const lg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.22, 0.12), new THREE.MeshBasicMaterial({ color: 0xffa64a })); lantern.add(lg);
  const lglow = makeGlow(0xff9a40, 1.0, 0.85); lantern.add(lglow);
  const light = new THREE.PointLight(0xff9a40, 4, 7, 1.6); lantern.add(light);
  return { group: g, headPivot, cap, lantern, light, mats, lglow };
}

export function makeMannequin() {
  const g = new THREE.Group();
  const m = new THREE.MeshLambertMaterial({ color: 0xcdb79a, flatShading: true });
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.5, 0.22), m); torso.position.y = 0.72; g.add(torso);
  const head = new THREE.Group(); head.position.y = 1.08; g.add(head);
  const hm = new THREE.Mesh(new THREE.IcosahedronGeometry(0.13, 0), m); hm.scale.y = 1.2; hm.position.y = 0.06; head.add(hm);
  const hat = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.16, 0.08, 7), new THREE.MeshLambertMaterial({ color: 0x2c2430, flatShading: true }));
  hat.position.y = 0.2; if (Math.random() < 0.5) head.add(hat);
  for (const s of [-1, 1]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.38), m); arm.position.set(s * 0.2, 0.82, -0.18); arm.rotation.x = 0.4; g.add(arm);
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.4), m); leg.position.set(s * 0.09, 0.47, -0.18); g.add(leg);
    const shin = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.42, 0.09), m); shin.position.set(s * 0.09, 0.23, -0.36); g.add(shin);
  }
  return { group: g, head };
}

export function makeItemMesh(id) {
  const g = new THREE.Group();
  const L = (c) => new THREE.MeshLambertMaterial({ color: c, flatShading: true });
  const add = (geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); g.add(m); return m; };
  switch (id) {
    case 'watch': {
      add(new THREE.CylinderGeometry(0.06, 0.06, 0.022, 12), L(0xd2a040), 0, 0.011, 0);
      add(new THREE.CylinderGeometry(0.048, 0.048, 0.004, 12), L(0xf4ecd6), 0, 0.024, 0);
      const ch = add(new THREE.TorusGeometry(0.05, 0.006, 4, 10), L(0xd2a040), 0.09, 0.005, 0.02); ch.rotation.x = Math.PI / 2;
      break;
    }
    case 'cup': {
      add(new THREE.CylinderGeometry(0.085, 0.085, 0.012, 12), L(0xf0f0f0), 0, 0.006, 0);
      add(new THREE.CylinderGeometry(0.055, 0.042, 0.085, 10), L(0xf4f4f4), 0, 0.055, 0);
      add(new THREE.CylinderGeometry(0.045, 0.045, 0.004, 10), L(0x5a3015), 0, 0.093, 0);
      add(new THREE.TorusGeometry(0.028, 0.008, 4, 8), L(0xf4f4f4), 0.06, 0.06, 0);
      break;
    }
    case 'ticket': {
      add(new THREE.BoxGeometry(0.15, 0.006, 0.075), L(0xe8d9a8), 0, 0.003, 0);
      add(new THREE.BoxGeometry(0.15, 0.008, 0.015), L(0xa02020), 0, 0.004, 0.02);
      break;
    }
    case 'spoon': {
      add(new THREE.BoxGeometry(0.018, 0.008, 0.13), L(0xc8ccd4), 0, 0.004, 0);
      const b = add(new THREE.SphereGeometry(0.025, 6, 4), L(0xc8ccd4), 0, 0.008, -0.075); b.scale.y = 0.3;
      break;
    }
    case 'candle': {
      add(new THREE.CylinderGeometry(0.03, 0.03, 0.1, 8), L(0xeee6cc), 0, 0.05, 0);
      add(new THREE.ConeGeometry(0.012, 0.035, 5), new THREE.MeshBasicMaterial({ color: 0xffd070 }), 0, 0.12, 0);
      const f = makeGlow(0xffb040, 0.22, 0.8); f.position.y = 0.12; g.add(f);
      break;
    }
    case 'glove': {
      add(new THREE.BoxGeometry(0.08, 0.02, 0.1), L(0xf6f0ea), 0, 0.01, 0);
      for (let i = 0; i < 4; i++) add(new THREE.BoxGeometry(0.016, 0.016, 0.06), L(0xf6f0ea), -0.03 + i * 0.02, 0.01, -0.075);
      break;
    }
    case 'key': {
      const r = add(new THREE.TorusGeometry(0.035, 0.01, 4, 10), L(0xe0b040), 0, 0.05, 0.07); r.rotation.y = Math.PI / 2;
      add(new THREE.BoxGeometry(0.014, 0.014, 0.14), L(0xe0b040), 0, 0.05, -0.02);
      add(new THREE.BoxGeometry(0.014, 0.04, 0.02), L(0xe0b040), 0, 0.035, -0.08);
      const gl = makeGlow(0xffd060, 0.4, 0.7); gl.position.y = 0.05; g.add(gl);
      break;
    }
    case 'diary': {
      add(new THREE.BoxGeometry(0.17, 0.04, 0.23), L(0x5a2a1a), 0, 0.02, 0);
      add(new THREE.BoxGeometry(0.155, 0.032, 0.005), L(0xeee2c0), 0, 0.02, 0.114);
      add(new THREE.BoxGeometry(0.02, 0.042, 0.23), L(0xc79a3a), -0.075, 0.02, 0);
      const gl = makeGlow(0xffe0a0, 0.45, 0.45); gl.position.y = 0.06; g.add(gl); g.userData.glow = gl;
      break;
    }
    case 'sphere': {
      const core = add(new THREE.IcosahedronGeometry(0.13, 1), new THREE.MeshBasicMaterial({ color: 0x7ff6ff }), 0, 0, 0);
      for (let i = 0; i < 3; i++) {
        const t = add(new THREE.TorusGeometry(0.17, 0.008, 4, 16), L(0xb8893a), 0, 0, 0);
        t.rotation.set(i * 1.05, i * 0.6, 0);
      }
      const gl = makeGlow(0x6ff0ff, 0.9, 0.85); g.add(gl);
      const light = new THREE.PointLight(0x6ff0ff, 2.5, 5, 1.6); g.add(light);
      g.userData = { core, glow: gl, light };
      break;
    }
  }
  if (id !== 'sphere' && id !== 'diary' && id !== 'key') {
    const gl = makeGlow(0xfff4d0, 0.3, 0.25); gl.position.y = 0.05; g.add(gl);
  }
  return g;
}

// ---------------------------------------------------------------- світ
export class World {
  constructor(scene, puzzle) {
    this.scene = scene; this.puzzle = puzzle;
    this.colliders = []; this.floors = []; this.lamps = []; this.rayMeshes = []; this.mannequins = [];
    this.doors = []; this.plants = []; this.levers = {}; this.gauges = [];
    this.speed = TRAIN_SPEED; this.dawn = false; this.powered = false;
    this.M = makeMats();
    this._lights();
    this._outside();
    this._car0(); this._car1(); this._car2(); this._car3();
    for (let i = 0; i < 3; i++) this._gangway(i);
    this._lanterns();
  }

  // ---------- примітиви
  box(w, h, d, mat, x, y, z, col = false, parent = this.scene) {
    const m = new THREE.Mesh(boxGeo(w, h, d), mat); m.position.set(x, y, z); parent.add(m);
    if (parent === this.scene) this.rayMeshes.push(m);
    if (col) this.addCol(x - w / 2, x + w / 2, z - d / 2, z + d / 2);
    return m;
  }
  addCol(minX, maxX, minZ, maxZ) { const c = { minX, maxX, minZ, maxZ, on: true }; this.colliders.push(c); return c; }
  addFloor(minX, maxX, minZ, maxZ, fn) { this.floors.push({ minX, maxX, minZ, maxZ, fn }); }
  floorAt(x, z) {
    let h = 0;
    for (const f of this.floors) if (x >= f.minX && x <= f.maxX && z >= f.minZ && z <= f.maxZ) h = Math.max(h, f.fn(x, z));
    return h;
  }
  collides(x, z, r = 0.28) {
    for (const c of this.colliders) {
      if (!c.on) continue;
      const cx = Math.max(c.minX, Math.min(x, c.maxX)), cz = Math.max(c.minZ, Math.min(z, c.maxZ));
      const dx = x - cx, dz = z - cz;
      if (dx * dx + dz * dz < r * r) return true;
    }
    return false;
  }
  plane(mat, w, h, x, y, z, ry = 0, parent = this.scene) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.position.set(x, y, z); m.rotation.y = ry; parent.add(m); return m;
  }
  lamp(x, y, z, color = 0xffc27a, intensity = 4, dist = 9, flicker = false, light = true) {
    const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.2, 0.14, 8), new THREE.MeshBasicMaterial({ color: 0xffe2a8 }));
    shade.position.set(x, y, z); this.scene.add(shade);
    const glow = makeGlow(color, 0.9, 0.65); glow.position.set(x, y - 0.08, z); this.scene.add(glow);
    let pl = null;
    if (light) { pl = new THREE.PointLight(color, intensity, dist, 1.4); pl.position.set(x, y - 0.25, z); this.scene.add(pl); }
    const L = { shade, glow, light: pl, base: intensity, flicker, x, z, k: 1 };
    this.lamps.push(L); return L;
  }
  paperTex(title, lines, w = 128, h = 160, bg = '#e9dfc0') {
    return canvasTex(w, h, (g) => {
      g.fillStyle = bg; g.fillRect(0, 0, w, h);
      g.fillStyle = '#3a2a1a'; g.font = 'bold 13px Georgia'; g.textAlign = 'center'; g.fillText(title, w / 2, 18);
      g.fillStyle = 'rgba(50,35,20,0.6)';
      for (let i = 0; i < lines; i++) g.fillRect(10 + Math.random() * 6, 30 + i * 11, w - 28 - Math.random() * 30, 2);
    }, false);
  }

  // ---------- стіни
  sideWall(x, z0, z1, wins, lower, upper) {
    const len = z0 - z1, zc = (z0 + z1) / 2, s = Math.sign(x);
    this.box(0.1, 0.95, len, lower, x, 0.475, zc);
    this.box(0.1, 0.5, len, upper, x, 2.3, zc);
    const ws = [...wins].sort((a, b) => b - a);
    let cur = z0;
    for (const wz of ws) {
      const a = wz + 0.55, b = wz - 0.55;
      if (cur - a > 0.01) this.box(0.1, 1.1, cur - a, upper, x, 1.5, (cur + a) / 2);
      this.plane(this.M.glass, 1.1, 1.1, x, 1.5, wz, Math.PI / 2);
      const rg = this.plane(this.M.rainGlass, 1.1, 1.1, x - s * 0.02, 1.5, wz, Math.PI / 2);
      rg.renderOrder = 2;
      this.box(0.14, 0.05, 1.15, this.M.brass, x - s * 0.02, 0.97, wz);
      cur = b;
    }
    if (cur - z1 > 0.01) this.box(0.1, 1.1, cur - z1, upper, x, 1.5, (cur + z1) / 2);
    this.addCol(s > 0 ? 1.97 : -2.4, s > 0 ? 2.4 : -1.97, z1, z0);
  }
  endWall(z, door, mat, windowed = false) {
    if (!door) {
      if (windowed) {
        this.box(1.45, 3.0, 0.1, mat, -1.325, 1.5, z); this.box(1.45, 3.0, 0.1, mat, 1.325, 1.5, z);
        this.box(1.2, 1.05, 0.1, mat, 0, 0.525, z); this.box(1.2, 1.05, 0.1, mat, 0, 2.475, z);
        this.plane(this.M.glass, 1.2, 0.9, 0, 1.5, z);
        const rg = this.plane(this.M.rainGlass, 1.2, 0.9, 0, 1.5, z + (z > -1 ? -0.02 : 0.02)); rg.renderOrder = 2;
      } else this.box(4.1, 3.0, 0.1, mat, 0, 1.5, z);
      this.addCol(-2.2, 2.2, z - 0.1, z + 0.1);
      return;
    }
    this.box(1.45, 3.0, 0.1, mat, -1.325, 1.5, z); this.box(1.45, 3.0, 0.1, mat, 1.325, 1.5, z);
    this.box(1.2, 0.9, 0.1, mat, 0, 2.55, z);
    this.addCol(-2.2, -0.6, z - 0.1, z + 0.1); this.addCol(0.6, 2.2, z - 0.1, z + 0.1);
  }
  roof(z0, z1, mat) {
    const len = z0 - z1;
    const g = new THREE.CylinderGeometry(2.05, 2.05, len, 12, 1, true, Math.PI / 2, Math.PI);
    g.rotateX(Math.PI / 2);
    const m = new THREE.Mesh(g, mat); m.scale.y = 0.35; m.position.set(0, 2.55, (z0 + z1) / 2); this.scene.add(m);
    return m;
  }
  partitionX(x, za, zb, doors, mat) {
    const ds = [...doors].sort((a, b) => b - a);
    let cur = za;
    const seg = (a, b) => { if (a - b < 0.01) return; this.box(0.08, 2.5, a - b, mat, x, 1.25, (a + b) / 2); this.addCol(x - 0.05, x + 0.05, b, a); };
    for (const d of ds) { seg(cur, d + 0.45); this.box(0.08, 0.45, 0.9, mat, x, 2.275, d); cur = d - 0.45; }
    seg(cur, zb);
  }
  shell(i, o) {
    const z0 = zS(i), z1 = zE(i), zc = (z0 + z1) / 2, M = this.M;
    const fparts = o.floorParts || [[z0, z1]];
    for (const [a, b] of fparts) {
      this.box(4.0, 0.1, a - b, o.floor, 0, -0.05, (a + b) / 2);
      this.box(4.3, 1.0, a - b, M.dark, 0, -0.6, (a + b) / 2);
    }
    this.sideWall(-2.02, z0, z1, o.winL || [], o.lower, o.upper);
    this.sideWall(2.02, z0, z1, o.winR || [], o.lower, o.upper);
    if (!o.noRoof) this.roof(z0, z1, o.roofMat || M.cream);
    this.endWall(z0, i > 0, o.endMat, i === 0);
    if (!o.noFront) this.endWall(z1, i < 3, o.endMat);
    // поручень під вікнами
    for (const s of [-1, 1]) {
      const r = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, CAR_LEN - 0.2, 5), M.brass);
      r.rotation.x = Math.PI / 2; r.position.set(s * 1.93, 0.92, zc); this.scene.add(r);
    }
    // двері в передній стінці
    if (i < 3) {
      const dz = z1 + 0.07;
      const door = new THREE.Group(); door.position.set(0, 0, dz); this.scene.add(door);
      this.box(1.2, 2.1, 0.06, M.wood, 0, 1.05, 0, false, door);
      this.box(0.5, 0.4, 0.07, M.dark, 0, 1.55, 0, false, door);
      this.plane(M.glass, 0.46, 0.36, 0, 1.55, 0.04, 0, door);
      const handle = this.box(0.05, 0.05, 0.12, M.brass, 0.45, 1.0, 0.05, false, door);
      const lampMat = new THREE.MeshBasicMaterial({ color: 0xff2a20 });
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.08, 0.05), lampMat); lamp.position.set(0, 2.25, z1 + 0.08); this.scene.add(lamp);
      const lglow = makeGlow(0xff3020, 0.5, 0.7); lglow.position.set(0, 2.25, z1 + 0.12); this.scene.add(lglow);
      const col = this.addCol(-0.6, 0.6, z1 - 0.12, z1 + 0.15);
      this.doors.push({ group: door, col, lampMat, lglow, open: 0, handle });
    }
  }

  // ---------- освітлення і пейзаж
  _lights() {
    const s = this.scene;
    this.amb = new THREE.AmbientLight(0x3a4666, 1.1); s.add(this.amb);
    this.hemi = new THREE.HemisphereLight(0x4a6aa0, 0x0a0a10, 0.55); s.add(this.hemi);
    this.moonLight = new THREE.DirectionalLight(0x8fa4d8, 0.5); this.moonLight.position.set(-30, 40, -20); s.add(this.moonLight);
  }
  _outside() {
    const s = this.scene, M = this.M;
    M.groundTex.repeat.set(60, 60);
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), M.ground);
    ground.rotation.x = -Math.PI / 2; ground.position.set(0, -1.3, -40); s.add(ground);
    M.gravelTex.repeat.set(2, 120);
    const ballast = new THREE.Mesh(new THREE.PlaneGeometry(5, 600), M.gravel);
    ballast.rotation.x = -Math.PI / 2; ballast.position.set(0, -1.27, -40); s.add(ballast);
    for (const x of [-0.75, 0.75]) { const r = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.1, 600), M.rail); r.position.set(x, -1.18, -40); s.add(r); }
    // шпали
    this.sleeperZ = [];
    this.sleepers = new THREE.InstancedMesh(new THREE.BoxGeometry(2.4, 0.08, 0.25), new THREE.MeshLambertMaterial({ color: 0x2a2018 }), 180);
    for (let i = 0; i < 180; i++) this.sleeperZ.push(-170 + i * 1.25);
    s.add(this.sleepers);
    // дерева
    this.trees = []; const treeGeo = new THREE.ConeGeometry(1, 1, 6);
    this.treeMesh = new THREE.InstancedMesh(treeGeo, new THREE.MeshLambertMaterial({ color: 0x0f2420, flatShading: true }), 170);
    for (let i = 0; i < 170; i++) {
      const side = Math.random() < 0.5 ? -1 : 1;
      this.trees.push({ x: side * (7 + Math.random() * 60), z: -220 + Math.random() * 300, h: 3 + Math.random() * 7, w: 0.9 + Math.random() * 1.4 });
    }
    s.add(this.treeMesh);
    // стовпи
    this.poles = []; this.poleMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.16, 7, 0.16), new THREE.MeshLambertMaterial({ color: 0x1c1712 }), 12);
    for (let i = 0; i < 12; i++) this.poles.push(-220 + i * 25);
    s.add(this.poleMesh);
    for (const y of [4.6, 4.9]) { const w = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.02, 600), new THREE.MeshBasicMaterial({ color: 0x0a0a0a })); w.position.set(5.2, y, -40); s.add(w); }
    // далекі вогники сіл
    const n = 70, pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { const side = Math.random() < 0.5 ? -1 : 1; pos[i * 3] = side * (70 + Math.random() * 110); pos[i * 3 + 1] = -1 + Math.random() * 2.5; pos[i * 3 + 2] = -300 + Math.random() * 400; }
    const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.farLights = new THREE.Points(lg, new THREE.PointsMaterial({ color: 0xffc070, size: 0.9, sizeAttenuation: true, map: glowTexture(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    s.add(this.farLights);
    // місяць
    this.moon = makeGlow(0xc8d8ff, 40, 0.5); this.moon.material.fog = false; this.moon.position.set(-160, 70, -220); s.add(this.moon);
    const moonCore = makeGlow(0xffffff, 10, 0.9); moonCore.material.fog = false; this.moon.add(moonCore); moonCore.scale.set(0.3, 0.3, 1);
    // дощ (лінії)
    this.rainN = 1800;
    const rp = new Float32Array(this.rainN * 6);
    this.rainGeo = new THREE.BufferGeometry(); this.rainGeo.setAttribute('position', new THREE.BufferAttribute(rp, 3));
    this.rainD = [];
    for (let i = 0; i < this.rainN; i++) { const d = {}; this._spawnRain(d, true); this.rainD.push(d); }
    this.rain = new THREE.LineSegments(this.rainGeo, new THREE.LineBasicMaterial({ color: 0x9fb6d8, transparent: true, opacity: 0.45 }));
    this.rain.frustumCulled = false; s.add(this.rain);
    // знаки станцій
    this.signs = STATIONS.map((name) => {
      const g = new THREE.Group();
      const tex = canvasTex(256, 80, (c) => {
        c.fillStyle = '#0f2a4a'; c.fillRect(0, 0, 256, 80);
        c.strokeStyle = '#e8e0c8'; c.lineWidth = 5; c.strokeRect(6, 6, 244, 68);
        c.fillStyle = '#f4efe0'; c.font = 'bold 34px Georgia'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(name, 128, 43);
      }, false);
      const board = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.82), new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide }));
      board.position.y = 1.6; board.rotation.y = Math.PI / 2; g.add(board);
      for (const dz of [-1.1, 1.1]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.1, 3.1, 0.1), new THREE.MeshLambertMaterial({ color: 0x222 })); p.position.set(0.05, 0.25, dz); g.add(p); }
      const lampG = makeGlow(0xffe0a0, 1.6, 0.8); lampG.position.set(0.4, 2.3, 0); g.add(lampG);
      const plat = new THREE.Mesh(new THREE.BoxGeometry(3, 0.3, 14), new THREE.MeshLambertMaterial({ color: 0x3a3a3e })); plat.position.set(-0.6, -1.15, 0); g.add(plat);
      g.position.x = SIGN.x; g.visible = false; s.add(g);
      return g;
    });
    this._m4 = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._v = new THREE.Vector3(); this._sc = new THREE.Vector3();
  }
  _spawnRain(d, init) {
    if (Math.random() < 0.14) { d.x = -1.9 + Math.random() * 3.8; d.z = -57 + Math.random() * 8; d.inside = true; }
    else {
      const side = Math.random() < 0.5 ? -1 : 1; d.x = side * (2.5 + Math.random() * 22); d.z = -110 + Math.random() * 140; d.inside = false;
    }
    d.y = init ? -1.2 + Math.random() * 14 : 10 + Math.random() * 4;
    d.v = 13 + Math.random() * 5;
  }

  // ---------- вагон 1: купе зв'язку
  _car0() {
    const M = this.M;
    this.shell(0, { floor: M.carpet, lower: M.wood, upper: M.panel, endMat: M.wood, winL: [-5.5, -10.5, -15.5], winR: [-4.5, -8.5, -12.5, -16.5] });
    this.partitionX(0.6, -3, -18, [-5.5, -10.5, -15.5], M.wood);
    for (const z of [-3, -8, -13, -18]) { this.box(2.6, 2.5, 0.08, M.wood, -0.7, 1.25, z); this.addCol(-2, 0.62, z - 0.05, z + 0.05); }
    // купе провідника
    this.box(0.7, 0.75, 1.2, M.wood, -1.62, 0.375, -5.5, true);
    this.box(0.45, 0.45, 0.45, M.cloth, -0.9, 0.225, -6.6, true);
    const sch = canvasTex(256, 180, (g) => {
      g.fillStyle = '#e6dcc0'; g.fillRect(0, 0, 256, 180);
      g.fillStyle = '#3a2a1a'; g.font = 'bold 18px Georgia'; g.textAlign = 'center'; g.fillText('СХЕМА МАРШРУТУ 187', 128, 24);
      g.strokeStyle = '#7a1a1a'; g.lineWidth = 4; g.beginPath(); g.moveTo(20, 120);
      const pts = [[20, 120], [80, 70], [140, 110], [200, 60], [236, 100]];
      pts.forEach(([x, y]) => g.lineTo(x, y)); g.stroke();
      g.fillStyle = '#1a1a1a'; pts.forEach(([x, y]) => { g.beginPath(); g.arc(x, y, 6, 0, 7); g.fill(); });
      g.font = '11px Georgia'; g.fillStyle = '#3a2a1a';
      for (let i = 0; i < 8; i++) g.fillRect(24, 140 + (i % 3) * 10, 100 + Math.random() * 100, 2);
      g.fillText('ТАБЛИЦЯ ЧАСТОТ ↓', 128, 172);
    }, false);
    this.plane(new THREE.MeshLambertMaterial({ map: sch }), 1.0, 0.7, -0.85, 1.55, -3.05, Math.PI);
    const clk = canvasTex(128, 128, (g) => drawClock(g, 128, this.puzzle.hour), false);
    const cm = new THREE.Mesh(new THREE.CircleGeometry(0.3, 20), new THREE.MeshLambertMaterial({ map: clk }));
    cm.position.set(-0.9, 1.75, -7.94); this.scene.add(cm);
    this.lamp(-1.6, 1.05, -5.1, 0xffbf6a, 2.5, 5, false);
    // купе зі спальними полицями
    for (const z of [-8.45, -12.55]) {
      this.box(1.9, 0.42, 0.75, M.cloth, -1.05, 0.21, z, true);
      this.box(1.9, 0.08, 0.75, M.cloth, -1.05, 1.45, z);
      this.box(1.8, 0.12, 0.6, M.linen, -1.05, 0.48, z);
    }
    this.box(0.4, 0.05, 0.6, M.wood, -1.78, 0.65, -10.5);
    // купе з багажем
    this.box(0.8, 0.7, 0.8, M.wood, -1.5, 0.35, -14.0, true);
    this.box(0.5, 0.5, 0.5, M.wood, -1.6, 0.25, -15.6, true);
    this.box(0.8, 0.6, 0.6, M.wood, -1.55, 0.3, -17.2, true);
    this.box(0.6, 0.4, 0.25, M.cloth, -1.5, 0.9, -14.0);
    const cas = new THREE.Group(); cas.position.set(-1.6, 0.5, -15.6); this.scene.add(cas);
    this.box(0.34, 0.14, 0.2, M.dark, 0, 0.07, 0, false, cas);
    this.box(0.16, 0.02, 0.1, M.brass, 0, 0.145, 0, false, cas);
    const casGlow = makeGlow(0xff6040, 0.15, 0.9); casGlow.position.set(0.12, 0.12, 0.1); cas.add(casGlow);
    // тамбур, пам'ятка
    const note = this.paperTex('ПАМ\'ЯТКА', 10);
    this.plane(new THREE.MeshLambertMaterial({ map: note }), 0.45, 0.55, 0.8, 1.5, -0.07, Math.PI);
    this.lamp(0, 2.75, -1.5, 0xffc27a, 4, 8, true);
    this.lamp(1.3, 2.75, -7, 0xffc27a, 3.5, 8, false);
    this.lamp(1.3, 2.75, -14, 0xffc27a, 3.5, 8, true);
    this.lamp(0, 2.75, -19, 0xffb060, 3.5, 7, true);
    // радіопередавач
    this.box(0.6, 0.8, 1.0, M.wood, -1.68, 0.4, -19.2, true);
    const radio = new THREE.Group(); radio.position.set(-1.62, 0.8, -19.2); this.scene.add(radio);
    this.box(0.4, 0.42, 0.9, M.green, 0, 0.21, 0, false, radio);
    this.box(0.02, 0.12, 0.5, new THREE.MeshBasicMaterial({ color: 0xffd890 }), 0.21, 0.3, 0, false, radio);
    const dialNeedle = this.box(0.025, 0.1, 0.012, M.red, 0.225, 0.3, 0, false, radio);
    const toggles = [];
    for (let k = 0; k < 3; k++) {
      const tp = new THREE.Group(); tp.position.set(0.21, 0.12, -0.25 + k * 0.17); radio.add(tp);
      this.box(0.05, 0.03, 0.06, M.dark, 0.01, 0, 0, false, tp);
      const lever = this.box(0.12, 0.02, 0.02, new THREE.MeshLambertMaterial({ color: 0xdddddd }), 0.06, 0, 0, false, tp);
      toggles.push(tp);
    }
    const hourKnob = new THREE.Group(); hourKnob.position.set(0.21, 0.12, 0.32); radio.add(hourKnob);
    const hk = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.04, 10), M.dark); hk.rotation.z = Math.PI / 2; hourKnob.add(hk);
    this.box(0.01, 0.06, 0.01, new THREE.MeshBasicMaterial({ color: 0xffffff }), 0.025, 0.02, 0, false, hourKnob);
    const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.6, 4), M.brass); ant.position.set(0, 0.7, -0.35); ant.rotation.z = 0.2; radio.add(ant);
    const rl = makeGlow(0xffd890, 0.5, 0.6); rl.position.set(0.25, 0.3, 0); radio.add(rl);
    this.radio = { group: radio, dialNeedle, toggles, hourKnob };
  }

  // ---------- вагон 2: ресторан
  _car1() {
    const M = this.M, z0 = zS(1);
    this.shell(1, { floor: M.tiles, lower: M.wood, upper: M.cream, endMat: M.wood, winL: [-31, -34.5, -38], winR: [-25, -31, -34.5, -38] });
    // балкон-ложа (оглядовий майданчик) і пандус
    this.box(1.3, 1.3, 3.7, M.wood, -1.35, 0.65, -24.15);
    this.box(1.32, 0.04, 3.72, M.carpet, -1.35, 1.31, -24.15);
    this.addFloor(-2.1, -0.7, -26, -22.2, () => 1.3);
    const ramp = this.box(1.3, 0.08, 3.28, M.carpet, -1.35, 0.63, -27.5); ramp.rotation.x = -Math.atan2(1.3, 3);
    this.box(0.05, 0.65, 3.0, M.wood, -0.72, 0.3, -27.6);
    this.addFloor(-2.1, -0.7, -29, -26, (x, z) => Math.max(0, 1.3 * (z + 29) / 3));
    for (let k = 0; k < 5; k++) this.box(0.04, 0.6, 0.04, M.brass, -0.72, 1.6, -22.6 - k * 0.8);
    this.box(0.04, 0.04, 3.6, M.brass, -0.72, 1.9, -24.2);
    const menuTex = canvasTex(160, 220, (g) => {
      g.fillStyle = '#1d1410'; g.fillRect(0, 0, 160, 220); g.strokeStyle = '#c9a45a'; g.lineWidth = 4; g.strokeRect(6, 6, 148, 208);
      g.fillStyle = '#e8d8a8'; g.font = 'bold 20px Georgia'; g.textAlign = 'center'; g.fillText('МЕНЮ', 80, 36);
      g.font = '12px Georgia'; g.fillText('вечора', 80, 54);
      g.fillStyle = 'rgba(232,216,168,0.7)'; for (let i = 0; i < 9; i++) g.fillRect(22, 74 + i * 15, 90 + Math.random() * 25, 2);
    }, false);
    this.plane(new THREE.MeshLambertMaterial({ map: menuTex }), 0.6, 0.82, -1.95, 2.0, -24.2, Math.PI / 2);
    // столики з манекенами
    for (const z of [-31, -34.5, -38]) for (const s of [-1, 1]) {
      const x = s * 1.45;
      this.box(0.8, 0.06, 1.0, M.linen, x, 0.75, z); this.box(0.1, 0.72, 0.1, M.dark, x, 0.36, z);
      this.addCol(x - 0.4, x + 0.4, z - 0.5, z + 0.5);
      for (const dz of [-0.88, 0.88]) {
        this.box(0.8, 0.45, 0.4, M.cloth, x, 0.225, z + dz, true);
        this.box(0.8, 0.7, 0.08, M.cloth, x, 0.8, z + dz * 1.2);
        if (Math.random() < 0.62) {
          const mq = makeMannequin(); mq.group.position.set(x, 0, z + dz * 1.0); mq.group.rotation.y = dz > 0 ? 0 : Math.PI;
          this.scene.add(mq.group); this.mannequins.push({ ...mq, baseRy: mq.group.rotation.y });
        }
      }
      const tl = makeGlow(0xffb050, 0.45, 0.7); tl.position.set(x + s * 0.25, 1.0, z); this.scene.add(tl);
      this.box(0.04, 0.2, 0.04, M.brass, x + s * 0.25, 0.88, z);
      const sh = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.1, 6), new THREE.MeshBasicMaterial({ color: 0xf6c070 })); sh.position.set(x + s * 0.25, 1.02, z); this.scene.add(sh);
    }
    // головний стіл
    this.box(1.1, 0.06, 0.9, M.linen, -1.35, 0.78, -40.75); this.box(0.12, 0.75, 0.12, M.dark, -1.35, 0.37, -40.75);
    this.addCol(-1.95, -0.8, -41.25, -40.3);
    for (const [x, z] of MAIN_SPOTS) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.12, 0.012, 14), M.white); p.position.set(x, 0.815, z); this.scene.add(p);
    }
    const cand = this.box(0.05, 0.3, 0.05, M.brass, -1.35, 0.96, -41.08);
    const cg = makeGlow(0xffb040, 0.5, 0.8); cg.position.set(-1.35, 1.15, -41.08); this.scene.add(cg);
    // буфет
    const bx = 1.65, bz = -40.9;
    this.box(0.05, 1.7, 1.0, M.wood, 1.98, 0.85, bz);
    for (const dz of [-0.5, 0.5]) this.box(0.7, 1.7, 0.05, M.wood, bx, 0.85, bz + dz);
    this.box(0.7, 0.05, 1.0, M.wood, bx, 1.7, bz); this.box(0.7, 0.05, 1.0, M.wood, bx, 0.92, bz); this.box(0.7, 0.05, 1.0, M.wood, bx, 0.03, bz);
    this.addCol(1.28, 2.1, bz - 0.55, bz + 0.55);
    this.buffetDoors = [];
    for (const s of [-1, 1]) {
      const piv = new THREE.Group(); piv.position.set(1.29, 0.95, bz + s * 0.5); this.scene.add(piv);
      this.box(0.04, 1.4, 0.5, M.wood, 0, 0, -s * 0.25, false, piv);
      this.box(0.05, 0.06, 0.06, M.brass, -0.03, 0, -s * 0.44, false, piv);
      piv.userData.s = s; this.buffetDoors.push(piv);
    }
    this.lamp(0, 2.75, -25, 0xffbe70, 3.5, 8, false);
    this.lamp(0, 2.75, -32.5, 0xffbe70, 3.5, 8, true);
    this.lamp(0, 2.75, -39.2, 0xffbe70, 3.5, 8, false);
  }

  // ---------- вагон 3: оранжерея
  _car2() {
    const M = this.M;
    const wins = [-45.5, -47.5, -49.5, -52, -54, -56.5, -58.5, -60.5, -62.5];
    this.shell(2, { floor: M.planks, floorParts: [[-44, -51], [-55, -64]], lower: M.green, upper: M.metal, endMat: M.metal, winL: wins, winR: wins, noRoof: true });
    // скляний дах з проломом
    const gl = new THREE.MeshBasicMaterial({ color: 0x9ab8d0, transparent: true, opacity: 0.08, side: THREE.DoubleSide, depthWrite: false });
    this.roof(-44, -49, gl); this.roof(-57, -64, gl);
    for (let z = -44.5; z > -64; z -= 1.5) {
      const rib = new THREE.Mesh(new THREE.TorusGeometry(2.05, 0.035, 4, 12, Math.PI), M.metalDS);
      rib.scale.y = 0.35; rib.position.set(0, 2.55, z);
      if (z < -49 && z > -57) { rib.rotation.z = (Math.random() - 0.5) * 0.3; rib.position.y -= Math.random() * 0.15; if (Math.random() < 0.4) continue; }
      this.scene.add(rib);
    }
    for (let k = 0; k < 6; k++) {
      const shard = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.5, 3), gl); shard.position.set(-1.6 + Math.random() * 3.2, 2.7, -49.3 - Math.random() * 7.4); shard.rotation.x = Math.PI; this.scene.add(shard);
    }
    // провалля: бічні виступи завжди блокують, центр — коли місток піднято
    this.addCol(-2.2, -0.6, CHASM.z1, CHASM.z2); this.addCol(0.6, 2.2, CHASM.z1, CHASM.z2);
    this.bridgeCol = this.addCol(-0.6, 0.6, CHASM.z1, CHASM.z2);
    for (const s of [-1, 1]) this.box(1.4, 0.1, 4, M.metal, s * 1.3, -0.05, -53);
    for (const z of [CHASM.z2, CHASM.z1]) this.box(1.2, 0.08, 0.1, new THREE.MeshBasicMaterial({ color: 0xd8b020 }), 0, 0.01, z + (z === CHASM.z2 ? -0.05 : 0.05));
    const bridge = new THREE.Group(); bridge.position.set(0, 0, CHASM.z2); this.scene.add(bridge);
    this.box(1.2, 0.08, 4, M.planks, 0, 0, -2, false, bridge);
    for (const s of [-1, 1]) {
      this.box(0.05, 0.08, 4, M.brass, s * 0.58, 0.5, -2, false, bridge);
      for (let k = 0; k < 5; k++) this.box(0.04, 0.5, 0.04, M.brass, s * 0.58, 0.25, -0.1 - k * 0.95, false, bridge);
    }
    this.bridge = bridge;
    const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 3, 4), M.dark); chain.position.set(0, 1.6, CHASM.z1 - 0.1); this.scene.add(chain);
    // важелі
    const mkLever = (x, z, ry) => {
      const base = new THREE.Group(); base.position.set(x, 0, z); base.rotation.y = ry; this.scene.add(base);
      this.box(0.3, 0.9, 0.3, M.metal, 0, 0.45, 0, false, base);
      const piv = new THREE.Group(); piv.position.set(0, 0.92, 0); base.add(piv);
      this.box(0.05, 0.6, 0.05, M.dark, 0, 0.3, 0, false, piv);
      const knob = new THREE.Mesh(new THREE.SphereGeometry(0.07, 6, 5), M.red); knob.position.y = 0.62; piv.add(knob);
      this.addCol(x - 0.2, x + 0.2, z - 0.2, z + 0.2);
      return piv;
    };
    this.levers.leverN = mkLever(-1.55, -50.3, 0);
    this.levers.leverF = mkLever(1.55, -55.7, Math.PI);
    // постамент зі Сферою
    this.box(0.4, 0.85, 0.4, M.metal, SPHERE_HOME[0], 0.425, SPHERE_HOME[2], true);
    const cradle = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.03, 4, 10), M.brass); cradle.rotation.x = Math.PI / 2; cradle.position.set(SPHERE_HOME[0], 0.88, SPHERE_HOME[2]); this.scene.add(cradle);
    // щиток живлення
    const fb = new THREE.Group(); fb.position.set(-1.92, 1.2, -62.2); this.scene.add(fb);
    this.box(0.15, 0.9, 0.7, M.metal, 0, 0, 0, false, fb);
    const sock = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.03, 4, 12), M.brass); sock.rotation.y = Math.PI / 2; sock.position.x = 0.1; fb.add(sock);
    this.fuseLampMat = new THREE.MeshBasicMaterial({ color: 0xff3020 });
    const fl = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.08, 0.08), this.fuseLampMat); fl.position.set(0.09, 0.36, 0.25); fb.add(fl);
    this.fuseLight = new THREE.PointLight(0x6ff0ff, 0, 7, 1.4); this.fuseLight.position.set(-1.4, 1.6, -62.2); this.scene.add(this.fuseLight);
    // ящики та клумби
    const planter = (x, z, len) => {
      this.box(0.5, 0.5, len, M.wood, x, 0.25, z, true);
      this.box(0.44, 0.04, len - 0.06, new THREE.MeshLambertMaterial({ color: 0x1e140c }), x, 0.51, z);
      for (let k = 0; k < len * 3; k++) this._plant(x + (Math.random() - 0.5) * 0.3, 0.52, z + (Math.random() - 0.5) * (len - 0.2));
    };
    planter(1.75, -45.6, 1.8); planter(-1.75, -48.6, 2.2); planter(-1.75, -58.0, 3.6); planter(1.75, -61.2, 1.8);
    this.box(0.5, 0.9, 0.6, M.wood, 1.75, 0.45, -59.5, true);
    for (let k = 0; k < 18; k++) {
      const z = -44.5 - Math.random() * 19;
      if (z < CHASM.z2 + 0.2 && z > CHASM.z1 - 0.2) continue;
      this._plant((Math.random() < 0.5 ? -1 : 1) * (1.2 + Math.random() * 0.6), 0, z, true);
    }
    for (let k = 0; k < 18; k++) {
      const x = (Math.random() - 0.5) * 3.4, z = -44.5 - Math.random() * 19;
      if (z < -49 && z > -57) continue;
      const len = 0.4 + Math.random() * 1.2;
      const v = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.01, len, 4), new THREE.MeshLambertMaterial({ color: 0x1f4a30 }));
      v.position.set(x, 3.0 - len / 2, z); this.scene.add(v);
      const b = makeGlow([0x5fffd0, 0xb07bff, 0x7bff9a][k % 3], 0.3, 0.8); b.position.set(x, 3.0 - len, z); this.scene.add(b);
      this.plants.push({ glow: b, ph: Math.random() * 6, base: 0.3 });
    }
    const note = this.paperTex('ЖУРНАЛ', 9, 128, 160, '#d8e0c8');
    this.plane(new THREE.MeshLambertMaterial({ map: note }), 0.4, 0.5, -1.96, 1.5, -47.2, Math.PI / 2);
    this.greenLights = [];
    for (const z of [-47, -60]) { const l = new THREE.PointLight(0x5fffd0, 2.2, 8, 1.4); l.position.set(0, 2.3, z); this.scene.add(l); this.greenLights.push(l); }
    // калюжі під проломом
    const pud = new THREE.Mesh(new THREE.CircleGeometry(0.6, 10), new THREE.MeshBasicMaterial({ color: 0x223a55, transparent: true, opacity: 0.6 }));
    pud.rotation.x = -Math.PI / 2; pud.position.set(-0.8, 0.005, -50.2); this.scene.add(pud);
  }
  _plant(x, y, z, floor = false) {
    const cols = [0x5fffd0, 0xb07bff, 0x7bff9a, 0x60c8ff];
    const c = cols[(Math.random() * cols.length) | 0];
    const stemH = floor ? 0.1 + Math.random() * 0.25 : 0.2 + Math.random() * 0.5;
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.02, stemH, 4), new THREE.MeshLambertMaterial({ color: 0x1c3a26 }));
    stem.position.set(x, y + stemH / 2, z); this.scene.add(stem);
    const cap = new THREE.Mesh(floor ? new THREE.SphereGeometry(0.06 + Math.random() * 0.05, 6, 3, 0, Math.PI * 2, 0, Math.PI / 2) : new THREE.IcosahedronGeometry(0.05 + Math.random() * 0.06, 0),
      new THREE.MeshBasicMaterial({ color: c }));
    cap.position.set(x, y + stemH, z); this.scene.add(cap);
    const gl = makeGlow(c, 0.4 + Math.random() * 0.3, 0.55); gl.position.copy(cap.position); this.scene.add(gl);
    this.plants.push({ glow: gl, ph: Math.random() * 6, base: gl.scale.x });
  }

  // ---------- вагон 4: локомотив
  _car3() {
    const M = this.M;
    this.shell(3, { floor: M.metal, lower: M.metal, upper: M.metal, endMat: M.metal, winL: [-70, -74], winR: [-70, -74], roofMat: M.metalDS, noFront: true });
    const z1 = zE(3);
    // лобове скло
    this.box(4.1, 1.05, 0.1, M.metal, 0, 0.525, z1); this.box(4.1, 1.0, 0.1, M.metal, 0, 2.5, z1);
    for (const x of [-1.84, 0, 1.84]) this.box(x === 0 ? 0.56 : 0.44, 1.0, 0.1, M.metal, x, 1.55, z1);
    for (const x of [-0.95, 0.95]) {
      this.plane(this.M.glass, 1.35, 0.95, x, 1.55, z1 + 0.02);
      const rg = this.plane(this.M.rainGlass, 1.35, 0.95, x, 1.55, z1 + 0.04); rg.renderOrder = 2;
    }
    this.addCol(-2.2, 2.2, z1 - 0.1, z1 + 0.1);
    // промінь прожектора
    const beam = new THREE.Mesh(new THREE.ConeGeometry(4, 40, 16, 1, true), new THREE.MeshBasicMaterial({ color: 0xfff0c0, transparent: true, opacity: 0.05, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    beam.rotation.x = -Math.PI / 2; beam.position.set(0, 0.2, z1 - 20.5); this.scene.add(beam);
    const head = new THREE.SpotLight(0xfff0c0, 40, 70, 0.35, 0.6, 1.2); head.position.set(0, 0.5, z1 - 0.5); head.target.position.set(0, -1.2, z1 - 40); this.scene.add(head); this.scene.add(head.target);
    // топка
    this.box(1.6, 1.3, 0.7, M.dark, 0, 0.65, z1 + 0.45, true);
    this.fireMat = new THREE.MeshBasicMaterial({ color: 0xff6a20 });
    const mouth = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.35), this.fireMat); mouth.position.set(0, 0.55, z1 + 0.81); this.scene.add(mouth);
    const fg = makeGlow(0xff7020, 1.6, 0.9); fg.position.set(0, 0.6, z1 + 0.95); this.scene.add(fg);
    this.fireLight = new THREE.PointLight(0xff6a20, 4, 8, 1.5); this.fireLight.position.set(0, 0.8, z1 + 1.3); this.scene.add(this.fireLight);
    // труби
    for (const s of [-1, 1]) for (const y of [2.1, 2.25]) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 19, 6), M.copper); p.rotation.x = Math.PI / 2; p.position.set(s * 1.85, y, -76); this.scene.add(p);
    }
    // панелі тиску
    const mkPanel = (s) => {
      const x = s * 1.72, z = -76;
      this.box(0.5, 1.05, 1.2, M.metal, x, 0.525, z, true);
      const g = new THREE.Group(); g.position.set(x - s * 0.26, 1.45, z); g.rotation.y = -s * Math.PI / 2; this.scene.add(g);
      const face = canvasTex(128, 128, (c) => {
        c.fillStyle = '#e8e0c8'; c.beginPath(); c.arc(64, 64, 62, 0, 7); c.fill();
        const pt = (p, r) => { const th = 2.2 - p / 100 * 4.4; return [64 - Math.sin(th) * r, 64 - Math.cos(th) * r]; };
        const arc = (a, b, col) => {
          c.strokeStyle = col; c.lineWidth = 12; c.beginPath();
          for (let p = a; p <= b; p += 1) { const [x, y] = pt(p, 48); if (p === a) c.moveTo(x, y); else c.lineTo(x, y); }
          c.stroke();
        };
        arc(0, 45, '#a83030'); arc(45, 60, '#2a9a40'); arc(60, 100, '#a83030');
        c.fillStyle = '#222'; c.font = 'bold 14px Georgia'; c.textAlign = 'center'; c.fillText('ТИСК', 64, 96);
      }, false);
      const disc = new THREE.Mesh(new THREE.CircleGeometry(0.26, 20), new THREE.MeshBasicMaterial({ map: face })); g.add(disc);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.02, 4, 20), M.brass); g.add(rim);
      const needle = new THREE.Group(); needle.position.z = 0.01; g.add(needle);
      const nm = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.22, 0.01), new THREE.MeshBasicMaterial({ color: 0x111111 })); nm.position.y = 0.1; needle.add(nm);
      const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.025, 4, 10), M.red); wheel.position.set(0, -0.42, 0.06); g.add(wheel);
      for (let k = 0; k < 3; k++) { const sp = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.02, 0.02), M.red); sp.rotation.z = k * Math.PI / 3; wheel.add(sp); }
      const lampMat = new THREE.MeshBasicMaterial({ color: 0x441010 });
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 4), lampMat); lamp.position.set(0, 0.36, 0.02); g.add(lamp);
      this.gauges.push({ needle, wheel, lampMat });
    };
    mkPanel(-1); mkPanel(1);
    // стоп-кран
    const crane = new THREE.Group(); crane.position.set(0, 0, -81); this.scene.add(crane);
    const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1.0, 4), M.dark); chain.position.y = 2.6; crane.add(chain);
    const handle = new THREE.Group(); handle.position.y = 2.05; crane.add(handle);
    this.box(0.5, 0.07, 0.07, M.red, 0, 0, 0, false, handle);
    this.box(0.05, 0.12, 0.05, M.red, 0, 0.06, 0, false, handle);
    const cl = makeGlow(0xff3030, 0.6, 0.6); handle.add(cl);
    this.crane = handle; this.craneGlow = cl;
    // столик з журналом
    this.box(0.5, 0.8, 0.8, M.wood, -1.72, 0.4, -69.5, true);
    const lb = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.04, 0.32), new THREE.MeshLambertMaterial({ color: 0x2a3a5a })); lb.position.set(-1.7, 0.82, -69.5); this.scene.add(lb);
    this.lamp(0, 2.75, -69.5, 0xffb060, 6, 9, true);
    this.lamp(0, 2.75, -75.5, 0xffc080, 6, 9, false);
    this.lamp(0, 2.75, -81, 0xff8a60, 4.5, 8, true);
  }

  _gangway(i) {
    const a = zE(i), b = a - GAP, zc = (a + b) / 2, M = this.M;
    this.box(1.6, 0.1, GAP, M.metal, 0, -0.05, zc);
    this.box(1.8, 1.0, GAP, M.dark, 0, -0.6, zc);
    for (const s of [-1, 1]) {
      for (let k = 0; k < 6; k++) this.box(0.15, 2.3, 0.3, M.bellows, s * 0.85, 1.15, a - 0.17 - k * 0.33);
      this.addCol(s > 0 ? 0.62 : -2.2, s > 0 ? 2.2 : -0.62, b - 0.05, a + 0.05);
    }
    this.box(1.8, 0.1, GAP, M.bellows, 0, 2.35, zc);
  }

  _lanterns() {
    this.lanternGlows = [];
    for (const [x, z, y] of LANTERNS) {
      const g = new THREE.Group(); g.position.set(x, y, z); this.scene.add(g);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.05, 0.9, 5), this.M.dark); pole.position.y = 0.45; g.add(pole);
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.26, 0.2), new THREE.MeshBasicMaterial({ color: 0xffaa50 })); box.position.y = 1.03; g.add(box);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.12, 4), this.M.dark); cap.position.y = 1.22; cap.rotation.y = Math.PI / 4; g.add(cap);
      const gl = makeGlow(0xff9a40, 1.5, 0.75); gl.position.y = 1.03; g.add(gl);
      this.lanternGlows.push(gl);
    }
  }

  // ---------- стани
  powerOn() {
    if (this.powered) return; this.powered = true;
    this.fuseLampMat.color.setHex(0x30ff60); this.fuseLight.intensity = 3;
    for (const l of this.greenLights) l.intensity = 4;
    for (const p of this.plants) p.base *= 1.5;
  }
  setDawn(secret) {
    this.dawn = true;
    this.scene.background = new THREE.Color(secret ? 0xf3c49a : 0xc9b4a8);
    this.scene.fog.color.setHex(secret ? 0xf0b890 : 0xb8a8a0); this.scene.fog.density = 0.02;
    this.amb.color.setHex(0xffd8b0); this.amb.intensity = 1.6;
    this.hemi.color.setHex(0xffc890); this.hemi.intensity = 1.2;
    this.moonLight.color.setHex(0xffb070); this.moonLight.intensity = 1.4; this.moonLight.position.set(-10, 8, -60);
    this.moon.visible = false; this.rain.visible = false; this.farLights.visible = false;
    const sun = makeGlow(0xffc070, 60, 0.9); sun.material.fog = false; sun.position.set(-150, 8, -200); this.scene.add(sun);
    if (secret) for (const m of this.mannequins) m.group.visible = false;
  }

  update(dt, t, opts) {
    const sp = this.speed;
    const M = this.M;
    M.groundTex.offset.y += sp * dt / 10;
    M.gravelTex.offset.y += sp * dt / 5;
    M.rainGlassTex.offset.y += dt * (this.dawn ? 0 : 0.35);
    // шпали
    for (let i = 0; i < this.sleeperZ.length; i++) {
      let z = this.sleeperZ[i] + sp * dt; if (z > 55) z -= 225; this.sleeperZ[i] = z;
      this._m4.makeTranslation(0, -1.24, z); this.sleepers.setMatrixAt(i, this._m4);
    }
    this.sleepers.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < this.trees.length; i++) {
      const tr = this.trees[i]; tr.z += sp * dt; if (tr.z > 80) { tr.z -= 300; tr.x = (Math.random() < 0.5 ? -1 : 1) * (7 + Math.random() * 60); }
      this._v.set(tr.x, -1.3 + tr.h / 2, tr.z); this._sc.set(tr.w, tr.h, tr.w); this._q.identity();
      this._m4.compose(this._v, this._q, this._sc); this.treeMesh.setMatrixAt(i, this._m4);
    }
    this.treeMesh.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < this.poles.length; i++) {
      let z = this.poles[i] + sp * dt; if (z > 80) z -= 300; this.poles[i] = z;
      this._m4.makeTranslation(5.2, 2.2, z); this.poleMesh.setMatrixAt(i, this._m4);
    }
    this.poleMesh.instanceMatrix.needsUpdate = true;
    const fp = this.farLights.geometry.attributes.position;
    for (let i = 0; i < fp.count; i++) { let z = fp.getZ(i) + sp * dt * 0.5; if (z > 100) z -= 400; fp.setZ(i, z); }
    fp.needsUpdate = true;
    // дощ
    if (this.rain.visible) {
      const rp = this.rainGeo.attributes.position.array;
      for (let i = 0; i < this.rainN; i++) {
        const d = this.rainD[i];
        d.y -= d.v * dt; if (!d.inside) d.z += sp * 0.35 * dt;
        if (d.y < (d.inside ? 0 : -1.25) || d.z > 35) this._spawnRain(d, false);
        const k = i * 6, dz = d.inside ? 0 : 0.18;
        rp[k] = d.x; rp[k + 1] = d.y; rp[k + 2] = d.z; rp[k + 3] = d.x; rp[k + 4] = d.y + 0.55; rp[k + 5] = d.z - dz;
      }
      this.rainGeo.attributes.position.needsUpdate = true;
    }
    // знаки станцій
    for (const s of this.signs) s.visible = false;
    if (!this.dawn) {
      const P = SIGN.period, k0 = Math.floor((t - P / 2) / P);
      for (const k of [k0, k0 + 1]) {
        if (k < 0) continue;
        const sg = this.signs[this.puzzle.route[k % 4]];
        sg.position.z = SIGN.z0 + SIGN.speed * (t - (k * P + P / 2));
        sg.visible = Math.abs(sg.position.z) < 160;
      }
    }
    // лампи
    const cx = opts.condX, cz = opts.condZ;
    for (const L of this.lamps) {
      let k = 1;
      const near = cz !== undefined && Math.hypot(L.x - cx, L.z - cz) < 4.5;
      if (L.flicker || near) {
        if (Math.random() < (near ? 0.25 : 0.03)) L.k = Math.random() < 0.5 ? 0.15 : 0.6 + Math.random() * 0.4;
        else L.k += (1 - L.k) * Math.min(1, dt * (near ? 3 : 8));
        k = L.k;
      }
      if (L.light) L.light.intensity = L.base * k;
      L.glow.material.opacity = 0.65 * k;
    }
    for (const p of this.plants) { const s = p.base * (0.85 + 0.15 * Math.sin(t * 1.3 + p.ph)); p.glow.scale.set(s, s, 1); }
    for (const g of this.lanternGlows) { const s = 1.4 + Math.sin(t * 3 + g.id) * 0.08 + Math.random() * 0.05; g.scale.set(s, s, 1); }
    if (this.fireLight) { this.fireLight.intensity = 3.5 + Math.random() * 1.5; this.fireMat.color.setHSL(0.06 + Math.random() * 0.02, 1, 0.5 + Math.random() * 0.08); }
    // манекени повертають голови до гравця
    if (opts.cam) for (const m of this.mannequins) {
      const p = m.group.position, dx = opts.cam.x - p.x, dz = opts.cam.z - p.z, d = Math.hypot(dx, dz);
      let target = 0;
      if (d < 5) { let a = Math.atan2(-dx, -dz) - m.baseRy; a = Math.atan2(Math.sin(a), Math.cos(a)); target = Math.max(-1.3, Math.min(1.3, a)); }
      m.head.rotation.y += (target - m.head.rotation.y) * Math.min(1, dt * 0.8);
    }
  }
}
