// game.js — головна логіка «Опівнічного експреса»: меню, кооператив, загадки, Кондуктор, фінали.
import * as THREE from 'three';
import { Net } from './network.js';
import { AudioEngine } from './audio.js';
import {
  World, makeCharacter, makeConductor, makeItemMesh, makeGlow, drawClock,
  SIGN, CHASM, STATIONS, FREQS, ITEM_DEFS, TABLE_Y, MAIN_Y, LANTERNS, MAIN_SPOTS, SPHERE_HOME, FUSE_POS, KEY_POS, DIARY_POS,
  COND_WAYPOINTS, TRAIN_SPEED,
} from './world.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const r3 = (v) => Math.round(v * 1000) / 1000;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const approach = (v, t, s) => (v < t ? Math.min(t, v + s) : Math.max(t, v - s));
const now = () => performance.now();

const net = new Net();
const audio = new AudioEngine();
const PIX = 0.42;                 // масштаб рендеру — «пікселізований» PS1-вайб
const EYE = 1.55, EYE_CROUCH = 1.0;
const EMOTES = ['Сюди!', 'Тихо, він іде!', 'Тисни!', 'Дивись сюди!'];
const COLORS = { h: 0xf2c230, g: 0x3fb8a8 };

// ---------------------------------------------------------------- сюжетні тексти
const LORE = {
  note0: `<h2>Пам'ятка пасажиру рейсу 187</h2>
<p>Потяг прямує <b>без зупинок</b> до станції «Світанок».</p>
<p>• Не бігайте у вагоні-ресторані — Кондуктор не любить шуму.<br>• Не світіть Кондукторові в обличчя.<br>
• Якщо вам стало холодно й ви стали трохи прозорими — тримайтеся ближче до <b>ліхтарів тепла</b>.<br>
• Двері між вагонами відчиняються лише тоді, коли вагон «відпускає» пасажирів.</p>
<p class="sign">Адміністрація залізниці бажає вам спокійної ночі.<br><small>Квиток №1987 · Відправлення 00:00 · Прибуття: коли настане ранок</small></p>`,
  menu: `<h2>Меню вечора</h2><p class="sign">стіл машиніста — подавати на головний стіл</p>
<p>I. Те, що цокає, та не співає.</p>
<p>II. Те, у чому чай холоне, поки чекаєш.</p>
<p>III. Те, без чого провідник не пустить у вагон.</p>
<p class="sign"><i>Решту не чіпати. Не дзеленчати посудом — він прокидається.</i></p>`,
  note2: `<h2>Журнал оранжереї</h2>
<p>Квіти світять самі — Михайло Сергійович привіз насіння «щоб ніхто не загубився в темряві».</p>
<p>Сфера живлення <b>нестабільна</b>. Не бігати з нею! Не бити об стіни й поручні!</p>
<p>Найкраще нести <b>вдвох</b> — поруч із другою людиною вона чомусь спокійніша.</p>
<p>Місток через пролом тримається лише поки хтось тримає важіль. Важелі — з обох боків.</p>`,
  logbook: `<h2>Бортовий журнал · рейс 187</h2>
<p>23:41 — злива. Диспетчерська щось кричить про міст, зв'язок рветься.</p>
<p>23:52 — тиск у лівому й правому котлах нерівний. Гальмо спрацює <b>лише при вирівняному тиску на обох панелях</b>.</p>
<p>23:58 — сам не встигаю тримати обидві. Сам ніколи не встигаю.</p>
<p class="sign">— М. С.</p>`,
};
const DIARIES = [
  { title: 'Щоденник Анни, вчительки', text: `Я сіла на цей потяг, бо запізнювалась до мами в лікарню. Провідник мовчки взяв квиток і подивився крізь мене. Він не злий. Він просто дуже втомлений.<br><br>Щоночі він обходить вагони й рахує нас, ніби боїться когось загубити знову. Пов'язка на очах — бо він «не побачив мосту». Так шепочуть у купе.` },
  { title: 'Записи Остапа, кухаря вагона-ресторану', text: `Я накривав для нього стіл щовечора: годинник, чашка, квиток. Так машиніст сидів перед кожним рейсом — чай, час і квиток.<br><br>Тієї ночі він не допив чаю. Казав, що встигне до світанку. Його звуть Михайло Сергійович. Я не сердюся на нього. Ніхто з нас не сердиться.` },
  { title: 'Малюнки й записки Марти, 9 років', text: `Тато вирощує ці квіти, щоб вони світили в темряві. «Щоб ніхто не загубився», каже він.<br><br>Тато водить цей потяг. Тієї ночі гальма не спрацювали біля мосту, бо тато був сам. Він досі шукає стоп-кран.<br><br>Якщо ви його знайдете — скажіть татові, що ми не сердимось. І що вже можна вийти.` },
];
const CASSETTE = [
  [0, '*шипіння плівки*'], [1.6, 'Диспетчерська — рейсу сто вісімдесят сім…'], [4.2, 'Міст через Тиху річку підмило зливою. Повторюю: міст пошкоджено.'],
  [7.4, 'Сто вісімдесят сьомий, гальмуйте до мосту! Михайле, чуєш?..'], [10.2, '*лише стукіт коліс*'],
];

// ---------------------------------------------------------------- стан
let renderer, scene, camera, world, flashlight, heldGroup;
const canvas = $('game');
let partnerModel, condModel, keyMesh, sphereMesh;
const itemMeshes = {}, diaryMeshes = [];
let isHost = false, myId = 'h', partnerId = 'g', guestConnected = false, started = false, offline = false;
let myName = '', partnerName = '';
let puzzle = null, S = null;
let overlayOpen = false, overlayKind = '', chatOpen = false;
let ending = null, endingShown = false;
let holding = null, currentTarget = null;
let lastBump = 0, wasBlocked = false, lastEmote = 0, joinTimer = null, cassetteBusy = false;
let netTimer = 0, stateTimer = 0, hudTimer = 0, condStepT = 0, condWalk = 0, rainT = 0, lastBridgeSound = 0;
let partnerPhantomShown = false, lastAlertToast = 0;
const keys = {};
const me = { x: 0, y: 0, z: -1.7, yaw: 0, pitch: 0, crouch: false, run: false, mv: false, flash: true, vy: 0, slowUntil: 0, eye: EYE, stepPhase: 0 };
const partner = { seen: false, x: 0, y: 0, z: 0, yaw: 0, pitch: 0, crouch: false, run: false, mv: false, flash: true, rx: 0, ry: 0, rz: 0, ryaw: 0, tilt: 0, tiltT: 0, bubbleT: 0, nextTilt: 4, walk: 0 };
const pings = [], highlights = [];
const clock = new THREE.Clock();
const raycaster = new THREE.Raycaster();

// ---------------------------------------------------------------- загадка з seed
function mulberry32(a) {
  return function () { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function shuffle(arr, r) { for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; } return arr; }
function genPuzzle(seed) {
  const r = mulberry32(seed);
  const fr = shuffle([0, 1, 2, 3, 4, 5, 6], r).slice(0, 4);
  const stations = STATIONS.map((name, i) => {
    let tog; do { tog = [0, 1, 2].map(() => (r() < 0.5 ? 1 : 0)); } while (tog.every((v) => v === tog[0]));
    return { name, freq: fr[i], tog };
  });
  return { stations, route: shuffle([0, 1, 2, 3], r), hour: 1 + Math.floor(r() * 11) };
}
function makeState(seed) {
  const items = {}; for (const id in ITEM_DEFS) items[id] = { holder: null, placed: false };
  return {
    seed, t: 0, stage: 0, doors: [0, 0, 0], radio: { f: 3, h: 12, tog: [0, 0, 0] }, items, placed: [], buffetOpen: false, keyTaken: false,
    cond: { x: 0, z: -35, ry: 0, mode: 'patrol', wp: 0, wait: 0, alert: 0, tx: 0, tz: -35, moving: false, stun: 0 },
    bridge: 0, bridgeGrace: 0, sphere: { holder: null, placed: false, instab: 0 },
    panel: [12, 22], lock: [false, false], greenT: [0, 0], sync: 0, brakeReady: false, ending: null,
    diaries: [0, 0, 0], phantom: { h: false, g: false }, holds: { h: null, g: null }, revive: { h: 0, g: 0 }, names: { h: '', g: '' },
  };
}
const getP = (pid) => (pid === myId ? me : partner);
const isSolo = () => (isHost ? !guestConnected : false);
const partnerPresent = () => (isHost ? guestConnected : net.connected);
const nameOf = (pid) => (pid === myId ? myName : partnerName);
function carryOf(pid) {
  for (const id in S.items) if (S.items[id].holder === pid) return id;
  if (S.sphere.holder === pid) return 'sphere';
  return null;
}
function nearLantern(p) {
  for (const L of LANTERNS) if (Math.hypot(p.x - L[0], p.z - L[1]) < 3.2 && Math.abs(p.y - L[2]) < 1) return L;
  return null;
}

// ---------------------------------------------------------------- меню
const nickEl = $('nick'); nickEl.value = localStorage.getItem('mx-name') || '';
$('code').addEventListener('input', (e) => { e.target.value = e.target.value.toUpperCase(); });
function readName() {
  const n = (nickEl.value || '').trim().slice(0, 16) || ('Пасажир ' + ((Math.random() * 90 + 10) | 0));
  localStorage.setItem('mx-name', n); return n;
}
function menuStatus(t, err = false) { const el = $('menu-status'); el.textContent = t; el.className = err ? 'err' : ''; }
function lockMenu(on) { for (const b of document.querySelectorAll('#menu button')) b.disabled = on; }

$('btn-host').onclick = async () => {
  myName = readName(); audio.init(); lockMenu(true); menuStatus('Реєструємо рейс в ефірі…');
  let code = null;
  try { code = await net.host(); } catch (e) { console.warn(e); offline = true; }
  startGame({ host: true, seed: (Math.random() * 1e9) | 0 });
  if (code) toast(`Рейс створено! Код: ${code} — надішли його напарнику. Поки чекаєш, можна грати соло.`, 9000);
  else toast('Не вдалося зв\'язатися з брокером PeerJS — граєш соло офлайн.', 7000);
};
$('btn-solo').onclick = () => {
  myName = readName(); audio.init(); offline = true;
  startGame({ host: true, seed: (Math.random() * 1e9) | 0 });
};
$('btn-join').onclick = async () => {
  const code = $('code').value.trim().toUpperCase();
  if (code.length < 4) { menuStatus('Введи код рейсу (5 символів).', true); return; }
  myName = readName(); audio.init(); lockMenu(true); menuStatus(`Шукаємо рейс ${code}…`);
  try {
    await net.join(code);
    menuStatus('З\'єднано! Сідаємо в потяг…');
    net.send({ type: 'hello', name: myName });
    joinTimer = setTimeout(() => { if (!started) { menuStatus('Хост не відповідає.', true); lockMenu(false); } }, 10000);
  } catch (e) { menuStatus(e.message || 'Помилка з\'єднання', true); lockMenu(false); }
};

// ---------------------------------------------------------------- мережа
net.on('data', (m) => {
  if (!m || !m.type) return;
  switch (m.type) {
    case 'hello':
      if (!isHost || !started) return;
      guestConnected = true; partnerName = String(m.name || 'Попутник').slice(0, 16); S.names.g = partnerName;
      partner.seen = false; S.phantom.g = false; S.holds.g = null;
      partnerModel.setName(partnerName);
      net.send({ type: 'welcome', seed: S.seed, name: myName, S, spawn: [me.x, me.z] });
      toast(`🎫 ${partnerName} на борту! Тепер ви граєте вдвох.`); audio.chime();
      break;
    case 'welcome':
      if (isHost || started) return;
      clearTimeout(joinTimer); partnerName = String(m.name || 'Попутник').slice(0, 16);
      startGame({ host: false, seed: m.seed, S: m.S, spawn: m.spawn });
      toast(`Ти в рейсі разом із ${partnerName}. Удачі!`);
      break;
    case 'full': menuStatus('Цей рейс уже заповнений (2 з 2).', true); lockMenu(false); break;
    case 'p':
      if (!partner.seen) { partner.rx = m.x; partner.ry = m.y; partner.rz = m.z; partner.ryaw = m.yaw; partner.seen = true; }
      partner.x = m.x; partner.y = m.y; partner.z = m.z; partner.yaw = m.yaw; partner.pitch = m.pitch;
      partner.crouch = m.c; partner.run = m.r; partner.mv = m.m; partner.flash = m.f;
      break;
    case 's': if (!isHost && started) S = m.S; break;
    case 'ev': if (!isHost && started) onEvent(m.name, m.d || {}); break;
    case 'act': if (isHost) hostAct(partnerId, m); break;
    case 'hold':
      if (isHost) { if (m.on) S.holds.g = m.id; else if (S.holds.g === m.id) S.holds.g = null; }
      break;
    case 'chat': addChat(partnerName, String(m.text || '').slice(0, 140)); audio.blip(); break;
    case 'emote': if (started) onPartnerEmote(m); break;
  }
});
net.on('disconnect', () => {
  if (isHost) {
    if (!guestConnected) return;
    guestConnected = false; dropCarry('g'); S.holds.g = null; S.phantom.g = false; partner.seen = false;
    toast(`${partnerName} більше не на зв'язку. Рейс триває в соло-режимі — напарник може повернутися за тим самим кодом.`, 8000);
  } else if (started && !endingShown) {
    openOverlay(`<h2>Зв'язок із рейсом втрачено</h2><p>Хост закрив гру або з'єднання обірвалось.</p><button class="big" onclick="location.reload()">Повернутися в меню</button>`, 'lost');
  }
});

function sendAct(a) { if (isHost) hostAct(myId, a); else net.send({ type: 'act', ...a }); }
function sendHold(id, on) {
  if (isHost) { if (on) S.holds[myId] = id; else if (S.holds[myId] === id) S.holds[myId] = null; }
  else net.send({ type: 'hold', id, on });
}
function ev(name, d = {}) { onEvent(name, d); if (guestConnected) net.send({ type: 'ev', name, d }); }

// ---------------------------------------------------------------- старт гри
function startGame({ host, seed, S: s0, spawn }) {
  if (started) return; started = true;
  isHost = host; myId = host ? 'h' : 'g'; partnerId = host ? 'g' : 'h';
  puzzle = genPuzzle(seed);
  S = host ? makeState(seed) : s0;
  if (host) S.names.h = myName;
  initThree();
  world = new World(scene, puzzle);
  createDynamic();
  buildInteractables();
  if (spawn) { me.x = spawn[0]; me.z = spawn[1]; } else { me.x = 1.1; me.z = -1.4; }
  me.y = world.floorAt(me.x, me.z);
  $('menu').classList.add('hidden'); $('hud').classList.remove('hidden');
  updateClickBanner();
  clock.start();
  requestAnimationFrame(loop);
}
function initThree() {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(1);
  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x070d1a);
  scene.fog = new THREE.FogExp2(0x0a1424, 0.045);
  camera = new THREE.PerspectiveCamera(72, innerWidth / innerHeight, 0.05, 400);
  camera.rotation.order = 'YXZ'; scene.add(camera);
  flashlight = new THREE.SpotLight(0xfff0d0, 12, 18, 0.45, 0.55, 1.5);
  flashlight.position.set(0.18, -0.12, 0.05); camera.add(flashlight);
  flashlight.target.position.set(0.05, -0.2, -5); camera.add(flashlight.target);
  heldGroup = new THREE.Group(); heldGroup.position.set(0.3, -0.32, -0.62); camera.add(heldGroup);
  onResize(); addEventListener('resize', onResize);
}
function onResize() {
  if (!renderer) return;
  renderer.setSize(Math.max(200, Math.floor(innerWidth * PIX)), Math.max(120, Math.floor(innerHeight * PIX)), false);
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
}
function createDynamic() {
  partnerModel = makeCharacter(COLORS[partnerId], partnerName || '…');
  partnerModel.group.visible = false; scene.add(partnerModel.group);
  condModel = makeConductor(); condModel.group.position.set(S.cond.x, 0, S.cond.z); scene.add(condModel.group);
  for (const id in ITEM_DEFS) { const m = makeItemMesh(id); m.rotation.y = Math.random() * 6; scene.add(m); itemMeshes[id] = m; }
  keyMesh = makeItemMesh('key'); keyMesh.position.set(...KEY_POS); scene.add(keyMesh);
  DIARY_POS.forEach((p, i) => { const m = makeItemMesh('diary'); m.position.set(p[0], p[1], p[2]); m.rotation.y = i * 1.3; scene.add(m); diaryMeshes.push(m); });
  sphereMesh = makeItemMesh('sphere'); scene.add(sphereMesh);
}

// ---------------------------------------------------------------- інтерактивні об'єкти
const INTER = [];
function I(id, x, z, label, kind, fn, o = {}) {
  INTER.push({ id, x, z, y: o.y ?? 0, r: o.r ?? 1.9, hy: o.hy ?? 1.0, label, kind, fn, alive: o.alive ?? (kind !== 'ui'), can: o.can, zone: o.zone });
}
// купе вагона 1: щоб не взаємодіяти крізь перегородки
const inComp = (za, zb) => (p) => p.x < 0.6 && p.z < za && p.z > zb;
function buildInteractables() {
  // вагон 1
  I('note0', 0.8, -0.6, () => 'Прочитати пам\'ятку пасажиру', 'ui', () => openText(LORE.note0), { hy: 1.5, zone: (p) => p.z > -3 });
  I('schematic', -0.8, -3.6, () => 'Вивчити схему маршруту', 'ui', openSchematic, { hy: 1.55, zone: inComp(-3, -8) });
  I('clock', -0.9, -7.4, () => 'Роздивитися зупинений годинник', 'ui', openClock, { hy: 1.75, zone: inComp(-3, -8) });
  I('radio', -1.3, -19.2, () => (S.doors[0] ? 'Радіо: сеанс зв\'язку завершено' : 'Налаштувати радіопередавач'), 'ui', () => { if (!S.doors[0]) openRadio(); }, { hy: 1.1, zone: (p) => p.z < -18 });
  I('cassette', -1.3, -15.6, () => (cassetteBusy ? null : 'Увімкнути стару касету'), 'ui', playCassette, { hy: 0.7, zone: inComp(-13, -18) });
  I('diary0', -1.1, -12.3, () => (S.diaries[0] ? null : 'Взяти щоденник пасажира'), 'act', () => sendAct({ id: 'diary', i: 0 }), { alive: false, hy: 0.6, zone: inComp(-8, -13) });
  I('door0', 0, -19.5, () => (S.doors[0] ? null : '🔒 Магнітний замок — потрібен сеанс радіозв\'язку'), 'info', null, { r: 1.4 });
  // вагон 2
  I('menu', -1.2, -24.2, () => 'Прочитати меню вечора', 'ui', () => openText(LORE.menu), { y: 1.3, hy: 2.0 });
  for (const id in ITEM_DEFS) {
    const d = ITEM_DEFS[id];
    I('item:' + id, d.pos[0], d.pos[1], () => {
      const st = S.items[id];
      if (st.holder || st.placed || carryOf(myId)) return null;
      return 'Взяти: ' + d.name;
    }, 'act', () => sendAct({ id: 'pick', item: id }), { r: 1.6, hy: TABLE_Y + 0.1 });
  }
  I('main', -1.3, -40.6, () => {
    const c = carryOf(myId);
    if (c && c !== 'sphere') return 'Покласти на головний стіл: ' + ITEM_DEFS[c].name;
    return S.placed.length < 3 ? `Головний стіл (${S.placed.length}/3)` : null;
  }, 'act', () => { const c = carryOf(myId); if (c && c !== 'sphere') sendAct({ id: 'place' }); }, { r: 1.7, can: () => { const c = carryOf(myId); return !!c && c !== 'sphere'; }, hy: 0.9 });
  I('diary1', DIARY_POS[1][0], DIARY_POS[1][2], () => (S.diaries[1] ? null : 'Взяти записник кухаря'), 'act', () => sendAct({ id: 'diary', i: 1 }), { alive: false, r: 1.6, hy: 0.9 });
  I('key', 1.2, -40.9, () => (S.keyTaken ? null : S.buffetOpen ? 'Взяти ключ' : 'Буфет замкнено'), 'act', () => sendAct({ id: 'key' }), { can: () => S.buffetOpen && !S.keyTaken, hy: 1.1 });
  I('door1', 0, -41.5, () => (S.doors[1] ? null : '🔒 Зачинено. Ключ — у буфеті'), 'info', null, { r: 1.3 });
  // вагон 3
  I('note2', -1.3, -47.2, () => 'Прочитати журнал оранжереї', 'ui', () => openText(LORE.note2), { hy: 1.5 });
  I('sphere', SPHERE_HOME[0], SPHERE_HOME[2], () => (!S.sphere.holder && !S.sphere.placed && !carryOf(myId) ? 'Взяти Сферу живлення (обережно!)' : null), 'act', () => sendAct({ id: 'sphere' }), { hy: 1.1 });
  I('leverN', -1.45, -50.3, () => 'Тримай [E] — опустити місток', 'hold', null, { hy: 1.5 });
  I('leverF', 1.45, -55.7, () => 'Тримай [E] — опустити місток', 'hold', null, { hy: 1.5 });
  I('diary2', 1.4, -59.5, () => (S.diaries[2] ? null : 'Взяти дитячий альбом'), 'act', () => sendAct({ id: 'diary', i: 2 }), { alive: false, hy: 1.0 });
  I('fuse', -1.45, -62.2, () => (S.sphere.placed ? null : S.sphere.holder === myId ? 'Вставити Сферу в щиток' : 'Щиток живлення (порожній)'), 'act', () => sendAct({ id: 'fuse' }), { can: () => S.sphere.holder === myId, hy: 1.3 });
  I('door2', 0, -63.5, () => (S.doors[2] ? null : '🔒 Без живлення двері не відчинити'), 'info', null, { r: 1.3 });
  // вагон 4
  I('logbook', -1.4, -69.5, () => 'Прочитати бортовий журнал', 'ui', () => openText(LORE.logbook), { hy: 0.9 });
  const panelLabel = (i) => () => {
    if (S.stage < 3) return 'Панель тиску (немає живлення)';
    if (S.brakeReady) return 'Тиск вирівняно ✔';
    if (S.lock[i]) return 'Панель зафіксовано ✔';
    return `Тримай [E] — піднімати тиск (${Math.round(S.panel[i])}). Відпусти — падає`;
  };
  I('panelL', -1.3, -76, panelLabel(0), 'hold', null, { can: () => S.stage === 3 && !S.brakeReady && !S.lock[0], hy: 1.45 });
  I('panelR', 1.3, -76, panelLabel(1), 'hold', null, { can: () => S.stage === 3 && !S.brakeReady && !S.lock[1], hy: 1.45 });
  I('crane', 0, -81, () => (S.ending ? null : S.brakeReady ? 'ЗІРВАТИ СТОП-КРАН' : 'Стоп-кран заблоковано: тиск нерівний'), 'act', () => sendAct({ id: 'crane' }), { can: () => S.brakeReady && !S.ending, hy: 2.0 });
}
function dynamicInteractables() {
  const out = [];
  if (S.phantom[myId] && isSolo()) {
    const L = nearLantern(me);
    if (L) out.push({ id: 'selfrevive', x: L[0], z: L[1], y: L[2], r: 3.3, hy: 1.0, label: () => 'Тримай [E] — зігрітися біля ліхтаря', kind: 'hold', alive: false });
  }
  if (!isSolo() && partnerPresent() && partner.seen && S.phantom[partnerId] && !S.phantom[myId]) {
    const nl = nearLantern(partner);
    out.push({ id: 'revive', x: partner.x, z: partner.z, y: partner.y, r: 2.4, hy: 1.0, alive: true, kind: nl ? 'hold' : 'info',
      label: () => (nl ? `Тримай [E] — оживити ${partnerName}` : `${partnerName} — фантом. Відведи до ліхтаря тепла`) });
  }
  return out;
}
function findTarget() {
  if (!S || ending) return null;
  const fx = -Math.sin(me.yaw), fz = -Math.cos(me.yaw);
  let best = null, bestScore = 1e9;
  for (const it of INTER.concat(dynamicInteractables())) {
    if (Math.abs((it.y || 0) - me.y) > 1.0) continue;
    if (it.zone && !it.zone(me)) continue;
    const dx = it.x - me.x, dz = it.z - me.z, d = Math.hypot(dx, dz);
    if (d > it.r) continue;
    const dot = d < 0.01 ? 1 : (dx * fx + dz * fz) / d;
    if (dot < 0.25 && d > 0.7) continue;
    const text = it.label(); if (!text) continue;
    const score = d - dot * 0.9;
    if (score < bestScore) { bestScore = score; best = { ...it, text }; }
  }
  return best;
}
function onInteract() {
  const t = currentTarget; if (!t) return;
  let kind = t.kind; if (t.can && !t.can()) kind = 'info';
  if (kind === 'info') { audio.click(); return; }
  if (t.alive && S.phantom[myId]) { toast('👻 Фантом не може цього зробити. Подай сигнал напарнику (1–4).'); audio.wrong(); return; }
  if (kind === 'ui' || kind === 'act') { t.fn && t.fn(); return; }
  if (kind === 'hold') { holding = t.id; sendHold(t.id, true); audio.clunk(); }
}
function endHold() { if (holding) { sendHold(holding, false); holding = null; } }

// ---------------------------------------------------------------- хост: симуляція
function activePids() { return guestConnected ? ['h', 'g'] : ['h']; }
function aliveHold(id) { for (const pid of activePids()) if (S.holds[pid] === id && !S.phantom[pid]) return pid; return null; }
function dropCarry(pid) {
  for (const id in S.items) if (S.items[id].holder === pid) S.items[id].holder = null;
  if (S.sphere.holder === pid) { S.sphere.holder = null; S.sphere.instab = 0; }
}
function radioCheck() {
  const P = SIGN.period, k = Math.floor((S.t - P / 2) / P);
  if (k < 0) return { ok: false, msg: 'Ефір мовчить… Дочекайтеся першої станції за вікном купе.' };
  const cand = [puzzle.route[k % 4]];
  if (S.t - (k * P + P / 2) < 5 && k > 0) cand.push(puzzle.route[(k - 1) % 4]);
  const r = S.radio;
  if (r.h !== puzzle.hour) return { ok: false, msg: 'Шипіння… Диспетчерська не виходить на зв\'язок о цій годині.' };
  for (const si of cand) {
    const st = puzzle.stations[si];
    if (st.freq === r.f && st.tog.every((v, i) => v === r.tog[i])) return { ok: true };
  }
  return { ok: false, msg: 'Тріск і перешкоди… Частота чи тумблери не відповідають станції, яку ви щойно проїхали.' };
}
function hostAct(pid, a) {
  if (!S || S.ending) return;
  if (pid === 'g' && !guestConnected) return;
  const ph = S.phantom[pid];
  switch (a.id) {
    case 'radio': {
      if (ph || S.doors[0]) return;
      const r = S.radio;
      if (a.k === 'f') r.f = (r.f + (a.d > 0 ? 1 : -1) + FREQS.length) % FREQS.length;
      else if (a.k === 'h') r.h = ((r.h - 1 + (a.d > 0 ? 1 : -1) + 12) % 12) + 1;
      else if (a.k === 't' && a.i >= 0 && a.i < 3) r.tog[a.i] ^= 1;
      ev('click');
      break;
    }
    case 'transmit': {
      if (ph || S.doors[0]) return;
      const res = radioCheck();
      if (res.ok) { S.doors[0] = 1; S.stage = Math.max(S.stage, 1); ev('radioOk'); ev('door', { i: 0 }); }
      else ev('radioWrong', { msg: res.msg });
      break;
    }
    case 'diary':
      if (a.i >= 0 && a.i < 3 && !S.diaries[a.i]) { S.diaries[a.i] = 1; ev('diary', { i: a.i, pid }); }
      break;
    case 'pick': {
      if (ph || carryOf(pid)) return;
      const it = S.items[a.item]; if (!it || it.holder || it.placed) return;
      it.holder = pid; ev('pick', { pid, item: a.item });
      break;
    }
    case 'place': {
      const c = carryOf(pid); if (!c || c === 'sphere') return;
      const it = S.items[c]; it.holder = null;
      if (ITEM_DEFS[c].ok && !it.placed) {
        it.placed = true; S.placed.push(c); ev('placed', { id: c, n: S.placed.length });
        if (S.placed.length >= 3 && !S.buffetOpen) { S.buffetOpen = true; ev('buffet'); }
      } else {
        ev('wrongItem', { id: c });
        const cd = S.cond; cd.mode = 'hunt'; cd.tx = -0.6; cd.tz = -40.2; cd.alert = 5;
      }
      break;
    }
    case 'drop': dropCarry(pid); ev('drop', { pid }); break;
    case 'key':
      if (ph || !S.buffetOpen || S.keyTaken) return;
      S.keyTaken = true; S.doors[1] = 1; S.stage = Math.max(S.stage, 2); ev('key', { pid }); ev('door', { i: 1 });
      break;
    case 'sphere':
      if (ph || S.sphere.holder || S.sphere.placed || carryOf(pid)) return;
      S.sphere.holder = pid; S.sphere.instab = 0; ev('pickSphere', { pid });
      break;
    case 'fuse':
      if (S.sphere.holder !== pid) return;
      S.sphere.holder = null; S.sphere.placed = true; S.doors[2] = 1; S.stage = Math.max(S.stage, 3);
      ev('power'); ev('door', { i: 2 });
      break;
    case 'bump':
      if (S.sphere.holder === pid) { S.sphere.instab += 30; ev('spark'); }
      break;
    case 'crane':
      if (ph || !S.brakeReady || S.ending) return;
      S.ending = S.diaries.every(Boolean) ? 'secret' : 'normal';
      ev('ending', { type: S.ending, pid });
      break;
  }
}
function catchPlayer(pid) {
  S.phantom[pid] = true; S.holds[pid] = null; S.revive[pid] = 0; dropCarry(pid);
  const c = S.cond; c.mode = 'patrol'; c.stun = 2.5; c.alert = 0;
  ev('caught', { pid });
}
function condTick(dt) {
  const c = S.cond;
  if (S.stage >= 2) { c.mode = 'idle'; c.x = 0.9; c.z = -84; c.ry = Math.PI; c.moving = false; return; }
  if (c.stun > 0) { c.stun -= dt; c.moving = false; return; }
  for (const pid of activePids()) {
    if (S.phantom[pid]) continue;
    const p = getP(pid);
    if (pid === 'g' && !partner.seen) continue;
    if (p.z > -22.2 || p.z < -42.3) continue;
    const d = Math.hypot(p.x - c.x, p.z - c.z);
    if (d < 0.8) { catchPlayer(pid); return; }
    let noise = 0;
    if (p.mv) noise = p.run ? 11 : p.crouch ? 1.1 : 3.0;
    if (p.y > 0.9) noise *= 0.5;
    let lit = false;
    if (p.flash && d < 9) {
      const eye = p.crouch ? EYE_CROUCH : EYE, cp = Math.cos(p.pitch);
      const fx = -Math.sin(p.yaw) * cp, fy = Math.sin(p.pitch), fz = -Math.cos(p.yaw) * cp;
      const vx = c.x - p.x, vy = 1.7 - (p.y + eye), vz = c.z - p.z, vl = Math.hypot(vx, vy, vz) || 1;
      lit = (fx * vx + fy * vy + fz * vz) / vl > 0.94;
    }
    if (d < noise || lit) {
      if (c.mode !== 'hunt') ev('alert', { lit, pid });
      c.mode = 'hunt'; c.tx = p.x; c.tz = p.z; c.alert = lit ? 5 : 4;
    }
  }
  let tx, tz, spd;
  if (c.mode === 'hunt') {
    c.alert -= dt; tx = c.tx; tz = c.tz; spd = 2.3;
    if (c.alert <= 0) c.mode = 'patrol';
  } else {
    c.mode = 'patrol';
    const wp = COND_WAYPOINTS[c.wp % COND_WAYPOINTS.length]; tx = wp[0]; tz = wp[1]; spd = 1.05;
  }
  const dx = tx - c.x, dz = tz - c.z, d = Math.hypot(dx, dz);
  if (d > 0.15) {
    const st = Math.min(d, spd * dt);
    c.x += dx / d * st; c.z += dz / d * st; c.ry = Math.atan2(-dx, -dz); c.moving = true;
  } else {
    c.moving = false;
    if (c.mode === 'patrol') { c.wait += dt; if (c.wait > 2.2) { c.wait = 0; c.wp = (c.wp + 1) % COND_WAYPOINTS.length; } }
  }
  c.x = clamp(c.x, -1.5, 1.5); c.z = clamp(c.z, -41.6, -28.8);
}
function panelTick(dt, solo) {
  if (S.brakeReady) return;
  const green = [false, false];
  for (let s = 0; s < 2; s++) {
    if (S.lock[s]) { green[s] = true; continue; }
    const held = aliveHold(s ? 'panelR' : 'panelL');
    S.panel[s] += (held ? 30 : -11) * dt + Math.sin(S.t * (1.3 + s * 0.7) + s * 2) * 7 * dt;
    S.panel[s] = clamp(S.panel[s], 0, 100);
    green[s] = S.panel[s] >= 45 && S.panel[s] <= 60;
    if (solo) {
      if (green[s] && held) S.greenT[s] += dt; else S.greenT[s] = 0;
      if (S.greenT[s] > 1.5) { S.lock[s] = true; ev('lock', { s }); }
    }
  }
  if (solo) {
    if (S.lock[0] && S.lock[1]) { S.brakeReady = true; ev('brakeReady'); }
  } else {
    if (green[0] && green[1]) S.sync += dt; else S.sync = Math.max(0, S.sync - dt * 2);
    if (S.sync >= 2) { S.brakeReady = true; S.lock = [true, true]; ev('brakeReady'); }
  }
}
function reviveTick(dt, solo) {
  const both = !solo && S.phantom.h && S.phantom.g;
  for (const pid of activePids()) {
    if (!S.phantom[pid]) { S.revive[pid] = 0; continue; }
    const P = getP(pid), nl = nearLantern(P);
    let on = false, rate = 0.5;
    if (both) { on = true; rate = 0.22; }
    else if (solo) { on = S.holds[pid] === 'selfrevive' && !!nl; rate = 0.34; }
    else {
      const o = pid === 'h' ? 'g' : 'h', op = getP(o);
      on = !S.phantom[o] && S.holds[o] === 'revive' && !!nl && Math.hypot(op.x - P.x, op.z - P.z) < 2.8;
    }
    S.revive[pid] = on ? S.revive[pid] + dt * rate : Math.max(0, S.revive[pid] - dt * 0.5);
    if (S.revive[pid] >= 1) { S.phantom[pid] = false; S.revive[pid] = 0; S.holds[pid] = null; ev('revived', { pid, both }); }
  }
}
function hostTick(dt) {
  S.t += dt;
  if (S.ending) return;
  const solo = !guestConnected;
  const hb = aliveHold('leverN') || aliveHold('leverF');
  if (hb) S.bridgeGrace = solo ? 7 : 1.5; else S.bridgeGrace = Math.max(0, S.bridgeGrace - dt);
  S.bridge = approach(S.bridge, hb || S.bridgeGrace > 0 ? 1 : 0, dt * 0.9);
  const sh = S.sphere.holder;
  if (sh) { const p = getP(sh); if (p.run && p.mv) S.sphere.instab += 45 * dt; }
  S.sphere.instab = Math.max(0, S.sphere.instab - 8 * dt);
  if (sh && S.sphere.instab >= 100) { S.sphere.holder = null; S.sphere.instab = 0; ev('zap', { pid: sh }); }
  condTick(dt);
  if (S.stage === 3) panelTick(dt, solo);
  reviveTick(dt, solo);
}

// ---------------------------------------------------------------- події (обидва клієнти)
const DOOR_MSG = [
  'Магнітний замок клацнув — двері у вагон-ресторан відчинено!',
  'Ключ підійшов. Двері до оранжереї відчинено.',
  'Сфера загула, рослини спалахнули — двері до локомотива відчинено!',
];
function onEvent(name, d) {
  switch (name) {
    case 'click': audio.toggle(); break;
    case 'door': audio.door(); toast(DOOR_MSG[d.i] || 'Двері відчинено.'); break;
    case 'radioOk': audio.radioOk(); toast('📡 «…Диспетчерська чує вас, сто вісімдесят сьомий. Відмикаю двері.»', 6000); break;
    case 'radioWrong': audio.staticNoise(1.3); toast('📻 ' + d.msg, 5500); break;
    case 'diary':
      audio.chime();
      if (d.pid === myId) openDiary(d.i);
      else toast(`📔 ${partnerName} знаходить «${DIARIES[d.i].title}». Прочитати — клавіша J.`, 6000);
      break;
    case 'pick': audio.pickup(); break;
    case 'drop': audio.click(); break;
    case 'placed': audio.chime(); toast(`🍽 На головному столі: ${ITEM_DEFS[d.id].name} (${d.n}/3)`); break;
    case 'wrongItem': audio.clatter(); toast('Дзень-дзелень! Цього немає в меню… Річ повернулась на місце, а Кондуктор почув шум!', 5500); break;
    case 'buffet': audio.door(); toast('Буфет зі скрипом відчинився — всередині блищить ключ.'); break;
    case 'key': audio.pickup(); break;
    case 'alert':
      audio.alert();
      if (now() - lastAlertToast > 6000 && me.z < -22 && me.z > -42.5) { lastAlertToast = now(); toast(d.lit ? '🔦 Кондуктор відчув світло ліхтарика!' : '👂 Кондуктор щось почув…', 2500); }
      break;
    case 'caught':
      audio.caught();
      if (d.pid === myId) toast(isSolo() ? '❄ Холодна рука Кондуктора… Ти — фантом. Дійди до ліхтаря тепла й тримай [E].' : `❄ Холодна рука Кондуктора… Ти — фантом. ${partnerName} має відвести тебе до ліхтаря тепла.`, 7000);
      else toast(`❄ Кондуктор хапає ${partnerName}! Відведи до ліхтаря тепла і тримай [E] поруч.`, 7000);
      break;
    case 'revived':
      audio.revive();
      toast(d.both ? '🔥 Ліхтарі тепла самі повертають вас до життя…' : d.pid === myId ? '🔥 Тепло повертається. Ти знову ти!' : `🔥 ${partnerName} знову з тобою!`);
      break;
    case 'pickSphere': audio.hum(); if (d.pid === myId) toast(isSolo() ? 'Сфера гуде в руках. Іди повільно — без бігу (Shift) і без ударів об стіни.' : 'Сфера гуде в руках. Іди повільно поруч із напарником — так вона спокійніша.', 6000); break;
    case 'spark': audio.spark(0.15); break;
    case 'zap':
      audio.zap();
      if (d.pid === myId) { me.slowUntil = now() + 3000; toast('⚡ Сфера розрядилась! Тебе трусить, а вона покотилась назад на постамент.', 5000); }
      else toast(`⚡ Сфера вдарила ${partnerName} струмом і повернулась на постамент.`, 5000);
      break;
    case 'power': audio.power(); world.powerOn(); break;
    case 'lock': audio.clunk(); toast(`Панель ${d.s ? 'праворуч' : 'ліворуч'} зафіксовано.`); break;
    case 'brakeReady': audio.chime(); audio.clunk(); toast('⚙ Тиск вирівняно! ЗІРВІТЬ СТОП-КРАН!', 6000); break;
    case 'ending': startEnding(d.type); break;
  }
}

// ---------------------------------------------------------------- керування
addEventListener('keydown', (e) => {
  if (!started) return;
  if (chatOpen) {
    if (e.key === 'Enter') { e.preventDefault(); sendChat(); } else if (e.key === 'Escape') closeChat();
    return;
  }
  if (overlayOpen) {
    if (overlayKind !== 'lost' && (e.code === 'KeyE' || e.code === 'Escape')) { e.preventDefault(); closeOverlay(); }
    return;
  }
  if (endingShown) return;
  keys[e.code] = true;
  if (e.repeat) return;
  switch (e.code) {
    case 'KeyE': onInteract(); break;
    case 'KeyF': me.flash = !me.flash; audio.click(); break;
    case 'KeyC': me.crouch = !me.crouch; break;
    case 'KeyG': if (carryOf(myId)) sendAct({ id: 'drop' }); break;
    case 'KeyJ': openJournal(); break;
    case 'KeyM': toast(audio.toggleMusic() ? '🎵 Музику увімкнено' : '🎵 Музику вимкнено', 1500); break;
    case 'KeyH': openHelp(); break;
    case 'KeyT': case 'Enter': e.preventDefault(); openChat(); break;
    case 'Digit1': case 'Digit2': case 'Digit3': case 'Digit4': doEmote(+e.code.slice(5) - 1); break;
  }
});
addEventListener('keyup', (e) => { keys[e.code] = false; if (e.code === 'KeyE') endHold(); });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; endHold(); });
canvas.addEventListener('click', () => { audio.init(); requestLock(); });
$('clickplay').addEventListener('click', () => { audio.init(); requestLock(); });
addEventListener('mousemove', (e) => {
  if (document.pointerLockElement !== canvas || overlayOpen || endingShown) return;
  me.yaw -= e.movementX * 0.0022; me.pitch = clamp(me.pitch - e.movementY * 0.0022, -1.45, 1.45);
});
document.addEventListener('pointerlockchange', updateClickBanner);
function requestLock() {
  if (!started || overlayOpen || endingShown) return;
  try { const p = canvas.requestPointerLock(); if (p && p.catch) p.catch(() => updateClickBanner()); } catch (e) { /* без захоплення миші */ }
}
function updateClickBanner() {
  const locked = document.pointerLockElement === canvas;
  $('clickplay').classList.toggle('hidden', !started || locked || overlayOpen || endingShown || chatOpen);
}
$('chat-input').addEventListener('blur', () => { if (chatOpen) closeChat(); });

function tryMove(dx, dz) {
  const nx = me.x + dx, nz = me.z + dz;
  if (world.collides(nx, nz, 0.28)) return false;
  if (world.floorAt(nx, nz) > me.y + 0.45) return false;
  me.x = nx; me.z = nz; return true;
}
function sphereFactor() {
  if (isSolo()) return 0.75;
  if (partnerPresent() && partner.seen && !S.phantom[partnerId] && Math.hypot(partner.x - me.x, partner.z - me.z) < 3) return 0.92;
  return 0.55;
}
function updateMe(dt) {
  const free = !overlayOpen && !chatOpen && !ending;
  let ix = 0, iz = 0;
  if (free) {
    if (keys.KeyW || keys.ArrowUp) iz -= 1; if (keys.KeyS || keys.ArrowDown) iz += 1;
    if (keys.KeyA || keys.ArrowLeft) ix -= 1; if (keys.KeyD || keys.ArrowRight) ix += 1;
  }
  const moving = !!(ix || iz);
  me.mv = moving;
  me.run = moving && !!(keys.ShiftLeft || keys.ShiftRight) && !me.crouch;
  let spd = me.crouch ? 1.25 : me.run ? 4.4 : 2.5;
  const carry = carryOf(myId);
  if (carry === 'sphere') spd *= sphereFactor();
  if (now() < me.slowUntil) spd *= 0.4;
  if (moving) {
    const l = Math.hypot(ix, iz); ix /= l; iz /= l;
    const sn = Math.sin(me.yaw), cs = Math.cos(me.yaw);
    const dx = (ix * cs + iz * sn) * spd * dt, dz = (-ix * sn + iz * cs) * spd * dt;
    let blocked = false;
    if (dx && !tryMove(dx, 0)) blocked = true;
    if (dz && !tryMove(0, dz)) blocked = true;
    if (blocked && carry === 'sphere' && !wasBlocked && now() - lastBump > 700) { lastBump = now(); sendAct({ id: 'bump' }); }
    wasBlocked = blocked;
    me.stepPhase += spd * dt;
    if (me.stepPhase > (me.run ? 0.9 : 0.7)) { me.stepPhase = 0; audio.step(me.crouch ? 0.03 : me.run ? 0.14 : 0.07); }
  } else wasBlocked = false;
  // вертикаль: балкон, пандус
  const fh = world.floorAt(me.x, me.z);
  if (me.y - fh > 0.25 || me.vy > 0) {
    me.vy -= 20 * dt; me.y += me.vy * dt;
    if (me.y <= fh) { if (me.vy < -4) audio.step(0.2); me.y = fh; me.vy = 0; }
  } else { me.y = fh; me.vy = 0; }
  // місток піднявся під ногами
  if (me.z < CHASM.z2 && me.z > CHASM.z1 && Math.abs(me.x) < 0.65 && S.bridge < 0.9) {
    const near = me.z > (CHASM.z1 + CHASM.z2) / 2;
    me.z = near ? CHASM.z2 + 0.45 : CHASM.z1 - 0.45; me.x = 0;
    if (carry === 'sphere') sendAct({ id: 'drop' });
    toast('Місток піднявся — довелося відскочити назад!'); audio.creak();
  }
  // камера
  me.eye += ((me.crouch ? EYE_CROUCH : EYE) - me.eye) * Math.min(1, dt * 10);
  const bob = moving ? Math.sin(now() * 0.012 * (me.run ? 1.4 : 1)) * 0.025 : 0;
  camera.position.set(me.x, me.y + me.eye + bob, me.z);
  let shake = 0;
  if (ending) { const e = (now() - ending.t0) / 1000; if (e < 4.5) shake = (1 - e / 4.5) * 0.035; }
  const roll = world.speed > 0.1 ? Math.sin(S.t * 0.9) * 0.006 : 0;
  camera.rotation.set(me.pitch + (Math.random() - 0.5) * shake, me.yaw + (Math.random() - 0.5) * shake, roll);
  const ph = S.phantom[myId];
  flashlight.visible = me.flash; flashlight.color.setHex(ph ? 0x7fa0ff : 0xfff0d0); flashlight.intensity = ph ? 5 : 12;
}

// ---------------------------------------------------------------- емоції, пінги, чат
function raycastPoint() {
  raycaster.setFromCamera({ x: 0, y: 0 }, camera); raycaster.far = 25;
  const hits = raycaster.intersectObjects(world.rayMeshes, false);
  if (hits.length) return hits[0].point.toArray().map(r3);
  const d = new THREE.Vector3(); camera.getWorldDirection(d);
  return camera.position.clone().addScaledVector(d, 6).toArray().map(r3);
}
function addPing(p, color) {
  const g = new THREE.Group(); g.position.set(p[0], p[1], p[2]);
  const glow = makeGlow(color, 0.8, 0.95); g.add(glow);
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 3, 6, 1, true),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false }));
  beam.position.y = 1.5; g.add(beam); scene.add(g);
  pings.push({ g, glow, beam, t: 0, life: 4 });
}
function doHighlight(p) {
  if (!p) return;
  let best = null, bd = 4;
  for (const it of INTER) {
    if (!it.label()) continue;
    const d = Math.hypot(it.x - p[0], it.z - p[2]);
    if (d < bd) { bd = d; best = it; }
  }
  if (!best) return;
  const g = makeGlow(0xffe070, 1.2, 0.9); g.position.set(best.x, (best.y || 0) + best.hy, best.z); scene.add(g);
  highlights.push({ g, t: 0, life: 8 });
}
function panFor(x, z) {
  const dx = x - me.x, dz = z - me.z, d = Math.hypot(dx, dz) || 1;
  return clamp((dx * Math.cos(me.yaw) - dz * Math.sin(me.yaw)) / d, -1, 1);
}
function doEmote(n) {
  if (now() - lastEmote < 700) return; lastEmote = now();
  audio.blip();
  let ping = null;
  if (n === 0 || n === 3) { ping = raycastPoint(); addPing(ping, COLORS[myId]); audio.ping(); }
  const hl = n === 3 && !!S.phantom[myId];
  if (hl) { doHighlight(ping); toast('👻 Ти підсвічуєш найближчу підказку.', 2500); }
  addChat(myName, EMOTES[n], true);
  net.send({ type: 'emote', n, ping, hl });
}
function onPartnerEmote(m) {
  const n = clamp(m.n | 0, 0, 3);
  partnerModel.showBubble(EMOTES[n]); partner.bubbleT = 2.6; partner.tiltT = 1.2;
  audio.blip();
  if (Array.isArray(m.ping)) { addPing(m.ping, COLORS[partnerId]); audio.ping(panFor(m.ping[0], m.ping[2])); }
  if (m.hl) doHighlight(m.ping);
  addChat(partnerName, EMOTES[n], true);
}
function openChat() { chatOpen = true; const el = $('chat-input'); el.classList.remove('hidden'); el.value = ''; setTimeout(() => el.focus(), 0); updateClickBanner(); }
function closeChat() { chatOpen = false; const el = $('chat-input'); el.classList.add('hidden'); el.blur(); updateClickBanner(); }
function sendChat() {
  const text = $('chat-input').value.trim().slice(0, 140); closeChat();
  if (!text) return;
  addChat(myName, text);
  if (partnerPresent()) net.send({ type: 'chat', text }); else toast('Поки що в рейсі нікого немає — повідомлення ніхто не почує.', 2500);
}
function addChat(who, text, emote = false) {
  const log = $('chat-log'), d = document.createElement('div');
  d.className = 'chat-line' + (emote ? ' emote' : '');
  d.innerHTML = `<b>${esc(who)}:</b> ${esc(text)}`;
  log.appendChild(d);
  while (log.children.length > 7) log.firstChild.remove();
  setTimeout(() => d.classList.add('old'), 14000);
}
function toast(text, ms = 4500) {
  const box = $('toasts'), d = document.createElement('div');
  d.className = 'toast'; d.textContent = text; box.appendChild(d);
  setTimeout(() => d.classList.add('out'), ms); setTimeout(() => d.remove(), ms + 700);
  while (box.children.length > 4) box.firstChild.remove();
}

// ---------------------------------------------------------------- оверлеї
function openOverlay(html, kind = 'text') {
  endHold(); overlayOpen = true; overlayKind = kind;
  $('ov-body').innerHTML = html; $('overlay').classList.remove('hidden');
  $('ov-close').classList.toggle('hidden', kind === 'lost');
  $('overlay').className = 'kind-' + kind;
  if (document.pointerLockElement) document.exitPointerLock();
  updateClickBanner();
}
function closeOverlay() {
  if (!overlayOpen) return;
  overlayOpen = false; overlayKind = ''; $('overlay').classList.add('hidden');
  requestLock(); updateClickBanner();
}
$('ov-close').onclick = closeOverlay;
function openText(html) { openOverlay(html, 'text'); }
function openSchematic() {
  const tg = (t) => t.map((v) => (v ? '▲' : '▼')).join(' ');
  const rows = puzzle.stations.map((s) => `<tr><td>${esc(s.name)}</td><td>${FREQS[s.freq].toFixed(1)} МГц</td><td class="tg">${tg(s.tog)}</td></tr>`).join('');
  const route = puzzle.route.map((i) => esc(puzzle.stations[i].name)).join(' → ');
  openOverlay(`<h2>Схема маршруту · рейс 187</h2>
<p class="sign">Маршрут (по колу): ${route} → …</p>
<table class="sched"><tr><th>Станція</th><th>Частота</th><th>Тумблери I · II · III</th></tr>${rows}</table>
<p><b>Інструкція провідника.</b> Магнітний замок відмикає лише диспетчерська. Щоб вийти на зв'язок, налаштуй передавач на частоту й тумблери <b>тієї станції, яку потяг щойно проминув</b> — знаки видно з вікон купе (з лівого боку потяга).</p>
<p>Годину сеансу виставляй за <b>годинником у купе</b>: він зупинився тієї ночі.</p>`, 'schematic');
}
function openClock() {
  openOverlay(`<h2>Зупинений годинник</h2><canvas id="clock-cv" width="320" height="320"></canvas><p class="sign">Скло тріснуте. Секундна стрілка не рухається вже дуже давно.</p>`, 'clock');
  drawClock($('clock-cv').getContext('2d'), 320, puzzle.hour);
}
function openRadio() {
  openOverlay(`<h2>Радіопередавач «Світанок-3»</h2>
<div class="radio">
  <div class="rrow"><span class="rl">Частота</span><button data-r="f-">◀</button><span class="rv" id="r-f"></span><button data-r="f+">▶</button></div>
  <div class="rrow"><span class="rl">Година сеансу</span><button data-r="h-">◀</button><span class="rv" id="r-h"></span><button data-r="h+">▶</button></div>
  <div class="rrow"><span class="rl">Тумблери</span><button class="tog" data-r="t0" id="r-t0"></button><button class="tog" data-r="t1" id="r-t1"></button><button class="tog" data-r="t2" id="r-t2"></button></div>
  <button class="big" data-r="tx">📡 ПЕРЕДАТИ</button>
  <p class="hint">Налаштування спільні — їх бачать обоє. Підказки шукайте в купе провідника, а назву станції видно лише з вікон купе.</p>
  <p class="hint warn" id="r-ph"></p>
</div>`, 'radio');
  $('ov-body').querySelectorAll('[data-r]').forEach((b) => { b.onclick = () => radioBtn(b.dataset.r); });
  refreshRadio();
}
function refreshRadio() {
  if (overlayKind !== 'radio' || !$('r-f')) return;
  const r = S.radio;
  $('r-f').textContent = FREQS[r.f].toFixed(1) + ' МГц';
  $('r-h').textContent = r.h + ':00';
  for (let k = 0; k < 3; k++) { const b = $('r-t' + k); b.textContent = ['I', 'II', 'III'][k] + ' ' + (r.tog[k] ? '▲' : '▼'); b.classList.toggle('on', !!r.tog[k]); }
  $('r-ph').textContent = S.phantom[myId] ? '👻 Фантом не може крутити ручки — підказуй напарнику.' : '';
}
function radioBtn(r) {
  if (S.phantom[myId]) { audio.wrong(); return; }
  if (S.doors[0]) return;
  if (r === 'tx') { sendAct({ id: 'transmit' }); audio.staticNoise(0.4); return; }
  if (r[0] === 't') sendAct({ id: 'radio', k: 't', i: +r[1] });
  else sendAct({ id: 'radio', k: r[0], d: r[1] === '+' ? 1 : -1 });
}
function openDiary(i) {
  const d = DIARIES[i], n = S.diaries.filter(Boolean).length;
  openOverlay(`<h2>${esc(d.title)}</h2><p class="hand">${d.text}</p><p class="sign">Знайдено щоденників: ${n}/3${n === 3 ? ' — тепер ви знаєте правду про Кондуктора.' : ''}</p>`, 'diary');
}
function openJournal() {
  const got = DIARIES.map((d, i) => (S.diaries[i] ? `<button class="jbtn" data-j="${i}">📔 ${esc(d.title)}</button>` : '<div class="jmiss">— ще не знайдено —</div>')).join('');
  openOverlay(`<h2>Журнал знахідок</h2>${got}<p class="sign">Зберіть усі 3 щоденники, щоб відкрити секретну кінцівку.</p>`, 'journal');
  $('ov-body').querySelectorAll('[data-j]').forEach((b) => { b.onclick = () => openDiary(+b.dataset.j); });
}
function openHelp() { openOverlay($('help-tpl').innerHTML, 'help'); }
function playCassette() {
  if (cassetteBusy) return; cassetteBusy = true;
  audio.cassette();
  for (const [t, line] of CASSETTE) setTimeout(() => { $('subtitle').textContent = line; $('subtitle').classList.remove('hidden'); }, t * 1000);
  setTimeout(() => { $('subtitle').classList.add('hidden'); cassetteBusy = false; }, 13500);
}

// ---------------------------------------------------------------- фінал
function startEnding(type) {
  if (ending) return;
  ending = { type, t0: now() }; endHold();
  if (overlayOpen) closeOverlay();
  audio.screech();
  toast('СТОП-КРАН ЗІРВАНО!', 3000);
  setTimeout(() => $('fade').classList.add('white'), 4300);
  setTimeout(() => {
    world.setDawn(type === 'secret');
    $('fade').classList.remove('white');
    audio.endingMusic(type === 'secret');
  }, 6600);
  setTimeout(() => showEnding(type), 9000);
}
function showEnding(type) {
  endingShown = true;
  if (document.pointerLockElement) document.exitPointerLock();
  const n = S.diaries.filter(Boolean).length;
  const secret = type === 'secret';
  $('end-title').textContent = secret ? 'Секретна кінцівка · «Ми не сердимось»' : 'Кінцівка · «Сіре світання»';
  $('end-text').innerHTML = secret
    ? `Стоп-кран зірвано — і цього разу гальма спрацьовують. Потяг м'яко зупиняється перед мостом, якого давно немає в жодному розкладі.<br><br>
Кондуктор повільно знімає кашкет. Ви читаєте йому рядки зі щоденників — Анни, Остапа і маленької Марти. «Ми не сердимось».<br><br>
Пов'язка падає з його очей. Михайло Сергійович, машиніст рейсу 187, уперше за тридцять дев'ять років бачить світанок. Пасажири один за одним виходять на перон «Світанок» — уже не манекени, а люди з квитками в руках. Марта біжить до тата.<br><br>Потяг більше нікуди не їде.`
    : `Гальма скрегочуть, і потяг, здригнувшись, зупиняється. Тиша. За вікнами — сіре світання і порожній перон без назви.<br><br>
Ви виходите на холодний бетон, а коли озираєтесь — вагони вже тануть у тумані, ніби їх ніколи й не було. Лише в останньому вікні ще хвилину горить теплий ліхтар.<br><br>
Хтось там досі чекає свого ранку.`;
  $('end-stats').textContent = `Знайдено щоденників: ${n}/3 · Час у дорозі: ${Math.floor(S.t / 60)} хв ${Math.floor(S.t % 60)} с` + (secret ? '' : ' · Знайдіть усі щоденники, щоб дізнатися правду про Кондуктора.');
  $('ending').classList.remove('hidden');
  updateClickBanner();
}
$('btn-again').onclick = () => location.reload();

// ---------------------------------------------------------------- візуал кожного кадру
function put(m, parent, x, y, z) { if (m.parent !== parent) parent.add(m); m.position.set(x, y, z); }
function partnerHand() {
  const s = Math.sin(partner.ryaw), c = Math.cos(partner.ryaw);
  return [partner.rx - s * 0.45 + c * 0.2, partner.ry + 0.85, partner.rz - c * 0.45 - s * 0.2];
}
function updateVisuals(dt) {
  const t = S.t, k = (r) => Math.min(1, dt * r);
  // двері
  world.doors.forEach((d, i) => {
    const open = !!S.doors[i]; d.col.on = !open;
    d.group.position.x += ((open ? -1.25 : 0) - d.group.position.x) * k(2.5);
    d.lampMat.color.setHex(open ? 0x30ff60 : 0xff2a20); d.lglow.material.color.setHex(open ? 0x30ff60 : 0xff3020);
  });
  // радіо
  const R = world.radio;
  R.dialNeedle.position.z += ((-0.22 + S.radio.f / 6 * 0.44) - R.dialNeedle.position.z) * k(10);
  R.toggles.forEach((tg, i) => { tg.rotation.z += ((S.radio.tog[i] ? 0.6 : -0.6) - tg.rotation.z) * k(15); });
  R.hourKnob.rotation.x = S.radio.h / 12 * Math.PI * 2;
  // буфет, ключ, щоденники
  for (const p of world.buffetDoors) p.rotation.y += ((S.buffetOpen ? p.userData.s * 1.9 : 0) - p.rotation.y) * k(2);
  keyMesh.visible = S.buffetOpen && !S.keyTaken; keyMesh.rotation.y += dt;
  diaryMeshes.forEach((m, i) => { m.visible = !S.diaries[i]; if (m.userData.glow) m.userData.glow.material.opacity = 0.35 + Math.sin(t * 2 + i) * 0.15; });
  // предмети з меню
  for (const id in itemMeshes) {
    const m = itemMeshes[id], st = S.items[id], d = ITEM_DEFS[id];
    if (st.placed) { const p = MAIN_SPOTS[Math.max(0, S.placed.indexOf(id))]; put(m, scene, p[0], MAIN_Y, p[1]); }
    else if (st.holder === myId) put(m, heldGroup, 0, 0, 0);
    else if (st.holder && st.holder === partnerId && partner.seen) put(m, scene, ...partnerHand());
    else put(m, scene, d.pos[0], TABLE_Y, d.pos[1]);
  }
  // Сфера живлення
  const sp = S.sphere, ud = sphereMesh.userData;
  if (sp.placed) { put(sphereMesh, scene, FUSE_POS[0] + 0.15, FUSE_POS[1], FUSE_POS[2]); sphereMesh.scale.setScalar(1); }
  else if (sp.holder === myId) { put(sphereMesh, heldGroup, -0.15, 0.05, -0.15); sphereMesh.scale.setScalar(0.6); }
  else if (sp.holder && sp.holder === partnerId && partner.seen) { put(sphereMesh, scene, ...partnerHand()); sphereMesh.scale.setScalar(0.85); }
  else { put(sphereMesh, scene, ...SPHERE_HOME); sphereMesh.scale.setScalar(1); }
  const ins = clamp(sp.instab / 100, 0, 1);
  sphereMesh.rotation.y += dt * (1 + ins * 10); sphereMesh.rotation.x += dt * ins * 6;
  ud.core.material.color.setHSL(0.52 - ins * 0.38, 1, 0.62 + ins * 0.25 * Math.random());
  const gs = 0.9 + ins * 0.9 * Math.random(); ud.glow.scale.set(gs, gs, 1);
  ud.light.intensity = 2.5 + ins * 5 * Math.random();
  if (ins > 0.45 && Math.random() < dt * ins * 6) audio.spark(0.03 + ins * 0.06);
  // місток, важелі
  const pb = world.bridge.rotation.x;
  world.bridge.rotation.x = (1 - S.bridge) * 1.52; world.bridgeCol.on = S.bridge < 0.9;
  if (Math.abs(pb - world.bridge.rotation.x) > 0.001 && now() - lastBridgeSound > 900 && Math.abs(me.z + 53) < 14) { lastBridgeSound = now(); audio.creak(); }
  for (const id of ['leverN', 'leverF']) {
    const held = S.holds.h === id || S.holds.g === id;
    const piv = world.levers[id]; piv.rotation.x += ((held ? -0.75 : 0.6) - piv.rotation.x) * k(8);
  }
  if (S.sphere.placed) world.powerOn();
  // панелі тиску й стоп-кран
  world.gauges.forEach((g, i) => {
    g.needle.rotation.z += ((2.2 - S.panel[i] / 100 * 4.4) - g.needle.rotation.z) * k(6);
    const id = i ? 'panelR' : 'panelL';
    if (S.holds.h === id || S.holds.g === id) g.wheel.rotation.z += dt * 4;
    const green = S.panel[i] >= 45 && S.panel[i] <= 60;
    g.lampMat.color.setHex(S.brakeReady || S.lock[i] ? 0x30ff60 : green ? 0xffd040 : 0x441010);
  });
  world.crane.position.y += ((S.ending ? 1.5 : 2.05) - world.crane.position.y) * k(6);
  world.craneGlow.visible = S.brakeReady && !S.ending;
  updateConductor(dt);
  updatePartner(dt);
  // пінги
  for (let i = pings.length - 1; i >= 0; i--) {
    const p = pings[i]; p.t += dt;
    const a = 1 - p.t / p.life, s = 0.7 + Math.sin(p.t * 8) * 0.15;
    p.glow.scale.set(s, s, 1); p.glow.material.opacity = a; p.beam.material.opacity = 0.5 * a;
    if (p.t > p.life) { scene.remove(p.g); pings.splice(i, 1); }
  }
  for (let i = highlights.length - 1; i >= 0; i--) {
    const h = highlights[i]; h.t += dt;
    const s = 1.0 + Math.sin(h.t * 6) * 0.35; h.g.scale.set(s, s, 1); h.g.material.opacity = 0.9 * (1 - h.t / h.life);
    if (h.t > h.life) { scene.remove(h.g); highlights.splice(i, 1); }
  }
  // кінцівка: потяг сповільнюється
  if (ending) {
    const e = (now() - ending.t0) / 1000;
    world.speed = TRAIN_SPEED * Math.max(0, 1 - e / 4.5);
    audio.setWheelRate(world.speed / TRAIN_SPEED);
    if (ending.type === 'secret' && e > 5) {
      condModel.cap.position.y += (0.75 - condModel.cap.position.y) * k(1.5);
      condModel.cap.position.z += (-0.35 - condModel.cap.position.z) * k(1.5);
      if (e > 7) for (const m of condModel.mats) m.opacity = Math.max(0, m.opacity - dt * 0.15);
      condModel.light.intensity = Math.max(0, condModel.light.intensity - dt * 0.5);
    }
  }
  // дощ голосніше в оранжереї
  rainT += dt;
  if (rainT > 0.5) { rainT = 0; audio.setRain(ending ? 0 : (me.z < -48 && me.z > -58 ? 1 : me.z < -44 && me.z > -64 ? 0.5 : 0.1)); }
  world.update(dt, t, { condX: condModel.group.position.x, condZ: S.stage < 2 ? condModel.group.position.z : undefined, cam: camera.position });
}
function updateConductor(dt) {
  const c = S.cond, g = condModel.group;
  const dx = c.x - g.position.x, dz = c.z - g.position.z;
  if (dx * dx + dz * dz > 25) g.position.set(c.x, 0, c.z);
  else { g.position.x += dx * Math.min(1, dt * 8); g.position.z += dz * Math.min(1, dt * 8); }
  let a = c.ry - g.rotation.y; a = Math.atan2(Math.sin(a), Math.cos(a)); g.rotation.y += a * Math.min(1, dt * 5);
  if (c.moving) condWalk += dt * (c.mode === 'hunt' ? 9 : 6);
  g.position.y = c.moving ? Math.abs(Math.sin(condWalk)) * 0.05 : 0;
  condModel.lantern.rotation.z = Math.sin(condWalk) * 0.25;
  condModel.headPivot.rotation.z += (((c.mode === 'hunt' && !c.moving) ? 0.35 : 0) - condModel.headPivot.rotation.z) * Math.min(1, dt * 4);
  condModel.lglow.material.opacity = 0.7 + Math.random() * 0.2;
  // кроки Кондуктора
  if (c.moving && S.stage < 2) {
    condStepT += dt;
    if (condStepT > (c.mode === 'hunt' ? 0.42 : 0.62)) {
      condStepT = 0;
      const d = Math.hypot(c.x - me.x, c.z - me.z);
      if (d < 24) audio.step(clamp(1.3 / (1 + d * 0.35), 0, 0.5), panFor(c.x, c.z), true);
    }
  }
}
function updatePartner(dt) {
  const vis = partnerPresent() && partner.seen;
  partnerModel.group.visible = vis;
  if (!vis) return;
  const k = Math.min(1, dt * 12);
  partner.rx += (partner.x - partner.rx) * k; partner.ry += (partner.y - partner.ry) * k; partner.rz += (partner.z - partner.rz) * k;
  let a = partner.yaw - partner.ryaw; a = Math.atan2(Math.sin(a), Math.cos(a)); partner.ryaw += a * k;
  const g = partnerModel.group;
  if (partner.mv) partner.walk += dt * (partner.run ? 14 : 9);
  g.position.set(partner.rx, partner.ry + (partner.mv ? Math.abs(Math.sin(partner.walk)) * 0.05 : 0), partner.rz);
  g.rotation.y = partner.ryaw;
  g.scale.y += ((partner.crouch ? 0.72 : 1) - g.scale.y) * k;
  partnerModel.aim.rotation.x = partner.pitch;
  // кумедний нахил голови
  partner.nextTilt -= dt;
  if (partner.nextTilt < 0) { partner.nextTilt = 3 + Math.random() * 5; partner.tiltT = 0.9; }
  let tilt = 0;
  if (partner.tiltT > 0) { partner.tiltT -= dt; tilt = Math.sin(Math.min(1, partner.tiltT) * Math.PI) * 0.38; }
  partnerModel.headPivot.rotation.z += (tilt - partnerModel.headPivot.rotation.z) * k;
  partnerModel.headPivot.rotation.x = partner.pitch * 0.5;
  const ph = !!S.phantom[partnerId];
  if (ph !== partnerPhantomShown) { partnerPhantomShown = ph; partnerModel.setPhantom(ph); }
  partnerModel.light.visible = partner.flash && !ph; partnerModel.lens.visible = partner.flash && !ph;
  if (partner.bubbleT > 0) { partner.bubbleT -= dt; if (partner.bubbleT <= 0) partnerModel.bubble.visible = false; }
}

// ---------------------------------------------------------------- HUD
function objective() {
  if (S.ending) return ['Світанок', ''];
  const solo = isSolo();
  switch (S.stage) {
    case 0: return ['Вагон 1 · Купе зв\'язку', 'Відкрийте магнітний замок. Схема маршруту й годинник — у купе провідника, радіопередавач — біля дверей. Знаки станцій видно лише з вікон купе.'];
    case 1: return ['Вагон 2 · Ресторан', S.buffetOpen ? 'Буфет відчинено! Візьміть ключ і відімкніть двері.' : `Покладіть на головний стіл 3 речі з меню (${S.placed.length}/3). Меню — на балконі. Не бігайте й не світіть на Кондуктора.`];
    case 2: return ['Вагон 3 · Оранжерея', S.sphere.holder ? 'Несіть Сферу до щитка в кінці вагона. Без бігу й без ударів об стіни!'
      : solo ? 'Потягни важіль — місток постоїть опущеним кілька секунд. Перенеси Сферу живлення до щитка.'
        : 'Один тримає важіль містка, інший переходить. Потім разом несіть Сферу живлення до щитка.'];
    case 3: return ['Вагон 4 · Локомотив', S.brakeReady ? 'Тиск вирівняно — ЗІРВІТЬ СТОП-КРАН!'
      : solo ? 'Утримуй тиск у зеленій зоні кожної панелі ~1,5 с, щоб її зафіксувати. Потім — стоп-кран.'
        : 'Тримайте тиск обох панелей у зеленій зоні одночасно 2 секунди. Потім — стоп-кран.'];
  }
  return ['', ''];
}
function hudTick(dt) {
  hudTimer += dt; if (hudTimer < 0.1) return; hudTimer = 0;
  const [title, text] = objective();
  $('obj-title').textContent = title; $('obj-text').textContent = text;
  let st;
  if (isHost) {
    if (guestConnected) st = `🎫 Рейс <b>${esc(net.code)}</b> · напарник: ${esc(partnerName)}${S.phantom.g ? ' 👻' : ''}`;
    else st = offline ? '🚂 Соло-режим (офлайн)' : `🎫 Код рейсу: <b class="code">${esc(net.code)}</b> · чекаємо на напарника (поки — соло)`;
  } else st = `🎫 Напарник: ${esc(partnerName)}${S.phantom.h ? ' 👻' : ''}`;
  $('status').innerHTML = st;
  $('diaries').textContent = `📔 ${S.diaries.filter(Boolean).length}/3`;
  const t = currentTarget;
  let pr = '';
  if (t && !ending) {
    let kind = t.kind; if (t.can && !t.can()) kind = 'info';
    pr = kind === 'info' || kind === 'hold' ? t.text : `[E] ${t.text}`;
    if (holding && t.id === holding) pr = '⏳ ' + t.text.replace('Тримай [E] — ', '');
  }
  $('prompt').textContent = pr; $('prompt').classList.toggle('hidden', !pr);
  const ph = !!S.phantom[myId];
  $('phantom-tint').classList.toggle('on', ph);
  $('phantom-msg').classList.toggle('hidden', !ph);
  if (ph) $('phantom-msg').textContent = '👻 Ти — фантом: можеш читати й підсвічувати підказки (клавіша 4), але не можеш тиснути важелі. ' +
    (isSolo() ? 'Дійди до ліхтаря тепла і тримай [E].' : 'Напарник має відвести тебе до ліхтаря тепла.');
  // прогрес оживлення
  const revId = ph ? myId : (S.phantom[partnerId] ? partnerId : null);
  const rv = revId ? S.revive[revId] : 0;
  $('holdbar').classList.toggle('hidden', !(rv > 0.01));
  $('holdbar-fill').style.width = `${Math.round(rv * 100)}%`;
  // Сфера
  const carry = carryOf(myId);
  $('instab').classList.toggle('hidden', carry !== 'sphere');
  if (carry === 'sphere') $('instab-fill').style.width = `${Math.round(clamp(S.sphere.instab, 0, 100))}%`;
  $('carry').textContent = carry && carry !== 'sphere' ? `У руках: ${ITEM_DEFS[carry].name} · [G] — повернути на місце` : carry === 'sphere' ? 'У руках: Сфера живлення · [G] — повернути' : '';
  // панелі
  const inLoco = me.z < -65 && S.stage >= 3 && !S.ending;
  $('gauges').classList.toggle('hidden', !inLoco);
  if (inLoco) for (let i = 0; i < 2; i++) {
    $('g' + i).style.width = `${Math.round(S.panel[i])}%`;
    $('g' + i).className = 'gfill' + (S.lock[i] || S.brakeReady ? ' ok' : S.panel[i] >= 45 && S.panel[i] <= 60 ? ' green' : '');
  }
  // око Кондуктора
  const inDiner = me.z < -22 && me.z > -42.5 && S.stage < 2;
  $('eye').classList.toggle('hidden', !(inDiner && S.cond.mode === 'hunt'));
  refreshRadio();
}

// ---------------------------------------------------------------- головний цикл
function netTick(dt) {
  netTimer += dt;
  if (netTimer > 0.066) {
    netTimer = 0;
    net.send({ type: 'p', x: r3(me.x), y: r3(me.y), z: r3(me.z), yaw: r3(me.yaw), pitch: r3(me.pitch), c: me.crouch, r: me.run, m: me.mv, f: me.flash });
  }
  if (isHost && guestConnected) { stateTimer += dt; if (stateTimer > 0.1) { stateTimer = 0; net.send({ type: 's', S }); } }
}
// Якщо вкладка у фоні, браузер зупиняє requestAnimationFrame. Щоб рейс не «завмирав» для напарника,
// симуляція хоста й мережа тікають від таймера у Web Worker (його не пригальмовують так сильно).
let lastFrame = 0, lastBg = 0;
function backgroundTick() {
  if (!started || now() - lastFrame < 250) { lastBg = now(); return; }
  const dt = Math.min(0.25, (now() - (lastBg || now())) / 1000); lastBg = now();
  if (isHost) hostTick(dt); else S.t += dt;
  netTick(dt);
}
try {
  const src = 'setInterval(() => postMessage(0), 50);';
  const w = new Worker(URL.createObjectURL(new Blob([src], { type: 'text/javascript' })));
  w.onmessage = backgroundTick;
} catch (e) { setInterval(backgroundTick, 100); }

function loop() {
  requestAnimationFrame(loop);
  lastFrame = now();
  const dt = Math.min(0.05, clock.getDelta());
  if (isHost) hostTick(dt); else S.t += dt;
  updateMe(dt);
  currentTarget = overlayOpen || chatOpen ? null : findTarget();
  if (holding && (!keys.KeyE || !currentTarget || currentTarget.id !== holding)) endHold();
  updateVisuals(dt);
  netTick(dt);
  hudTick(dt);
  renderer.render(scene, camera);
}

