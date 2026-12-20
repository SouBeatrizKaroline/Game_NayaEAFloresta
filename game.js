const canvas = document.getElementById('game'), ctx = canvas.getContext('2d');
ctx.imageSmoothingEnabled = false;
const intro = document.getElementById('intro'), finish = document.getElementById('finish');
const hud = document.getElementById('hud'), toast = document.getElementById('toast');
const count = document.getElementById('count'), talk = document.getElementById('talk');
const speaker = document.getElementById('speaker'), message = document.getElementById('message');
const interact = document.getElementById('interact'), soundButton = document.getElementById('soundButton');
const shell = document.getElementById('shell'), starTrack = document.getElementById('starTrack');
const W = 960, H = 540, keys = {};
const stars = [{x:170,y:180},{x:335,y:115},{x:510,y:220},{x:700,y:135},{x:825,y:320},{x:585,y:405},{x:240,y:390}];
const friends = [{x:120,y:370,name:'a coruja',line:'O vento levou uma estrela para o lado das pedras.'},{x:450,y:370,name:'o cervo',line:'A água sabe o caminho. Pergunte ao rio.'},{x:760,y:420,name:'a árvore antiga',line:'Toda luz que você escuta também escuta você.'}];
let player, found, playing = false, last = 0, sound = true, near = -1, audio, finishTimer;
let sparks = [], destination = null;
// Passo em pixels percorridos, com apoio, passagem e elevação de cada pé.
const gait = [
  [4,0,0,0], [2,0,2,1], [0,0,4,2], [-2,0,2,1],
  [-4,0,0,0], [-2,2,0,1], [0,4,0,2], [2,2,0,1]
];
const heard = new Set();
let reply = null;
function friendAt(x, y) {
  return friends.findIndex((f,i) => Math.abs(x-f.x) <= [22,32,43][i] &&
    y >= f.y - [39,64,135][i] && y <= f.y + 22);
}
function answering(i) {
  if (reducedMotion || reply?.id !== i) return 0;
  return Math.sin(Math.PI*reply.left/72);
}
let returnTime = 0;
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

function playNote(frequency, duration = .13) {
  if (!sound) return;
  try {
    audio ??= new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state === 'suspended') audio.resume();
    const oscillator = audio.createOscillator(), volume = audio.createGain();
    oscillator.type = 'sine';
    oscillator.frequency.value = frequency;
    volume.gain.setValueAtTime(.0001, audio.currentTime);
    volume.gain.exponentialRampToValueAtTime(.07, audio.currentTime + .02);
    volume.gain.exponentialRampToValueAtTime(.0001, audio.currentTime + duration);
    oscillator.connect(volume).connect(audio.destination);
    oscillator.start();
    oscillator.stop(audio.currentTime + duration);
  } catch (_) { /* O jogo continua mesmo sem suporte a áudio. */ }
}

function listen() {
  if (!playing || resting || returnTime) return;
  if (atLake || near >= 0) player.wave = 28;
  if (atLake) { lagoon.touch(); return; }
  if (near < 0) return;
  const friend = friends[near];
  reply = {id:near, left:72};
  destination = null;
  player.facing = Math.sign(friend.x - player.x) || 1;
  const again = heard.has(near);
  heard.add(near);
  if (!again) rememberWalk();
  const next = stars.find((_, index) => !found.has(index));
  let line = friend.line;
  if (again && next) {
    const dx = next.x - player.x, dy = next.y - player.y;
    const way = Math.abs(dx) > Math.abs(dy)
      ? (dx < 0 ? 'à esquerda' : 'à direita') : (dy < 0 ? 'mais acima' : 'mais abaixo');
    line = 'Feche os olhos por um instante. Há uma estrela ' + way + '.';
  }
  speak(friend.name, line);
  playNote(440);
}

// A key and multiple fingers can hold the same direction at once.
const inputSources = new Map();
function pressDirection(source, direction) {
  inputSources.set(source, direction);
  keys[direction] = true;
}
function releaseDirection(source) {
  const direction = inputSources.get(source);
  if (!inputSources.delete(source)) return;
  if (![...inputSources.values()].includes(direction)) keys[direction] = false;
}
addEventListener('keydown', e => {
  const key = e.key.toLowerCase();
  if (playing && key === 'p' && !e.repeat) { resting ? resume() : pause(); return; }
  if (!playing || resting || returnTime || !['arrowup','arrowdown','arrowleft','arrowright','w','a','s','d',' '].includes(key)) return;
  e.preventDefault();
  if (!e.repeat) pressDirection(key, key);
  if (key === ' ' && !e.repeat) listen();
});
addEventListener('keyup', e => releaseDirection(e.key.toLowerCase()));
document.querySelectorAll('[data-direction]').forEach(button => {
  const direction = button.dataset.direction;
  button.addEventListener('pointerdown', e => {
    if (!playing || resting || returnTime || e.button !== 0) return;
    e.preventDefault();
    button.setPointerCapture(e.pointerId);
    pressDirection(e.pointerId, direction);
  });
  for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    button.addEventListener(event, e => releaseDirection(e.pointerId));
  }
});
document.getElementById('listenButton').addEventListener('click', listen);
const visit = document.getElementById('visitButton');
const rest = document.getElementById('rest');
const pauseButton = document.getElementById('pauseButton');
let atLake = false, resting = false;
const walkKey = lake => lake ? 'naya.cantigas.v1' : 'naya.clareira.v1';
const unreadWalks = new Set();
function readWalk(lake) {
  let raw;
  try { raw = localStorage.getItem(walkKey(lake)); }
  catch { unreadWalks.add(lake); return null; }
  try {
    const walk = JSON.parse(raw);
    if (!Number.isFinite(walk?.x) || walk.x < 35 || walk.x > 925 ||
        !Number.isFinite(walk.y) || walk.y < 90 || walk.y > 485) return null;
    const indices = (list, total) => Array.isArray(list) && list.length <= total &&
      new Set(list).size === list.length && list.every(i => Number.isInteger(i) && i >= 0 && i < total);
    if (lake) return lagoon.valid(walk.song) ? walk : null;
    if (indices(walk.found, stars.length) && walk.found.length < stars.length &&
        indices(walk.heard, friends.length)) return walk;
  } catch {}
  return null;
}
// Separate slots let the player revisit the clearing without losing a melody.
const walks = [readWalk(false), readWalk(true)];
let unlocked = Boolean(walks[1]);
try { unlocked ||= localStorage.getItem('naya.lago') === '1'; } catch {}
let storageFailed = false;
let pendingUnlock = false;
// Keep a temporarily unreadable melody separate from the clearing.
function canUpdateWalk(lake) {
  if (!unreadWalks.has(lake)) return true;
  if (localStorage.getItem(walkKey(lake)) !== null) return false;
  unreadWalks.delete(lake);
  return true;
}
function saveLakeAccess() {
  if (!pendingUnlock) return true;
  try {
    localStorage.setItem('naya.lago', '1');
    // A newer walk must not be removed by a delayed retry.
    if (!walks[0] && canUpdateWalk(false)) localStorage.removeItem(walkKey(false));
    pendingUnlock = false;
    return true;
  } catch {
    return false;
  }
}
function storeWalk(value) {
  walks[Number(atLake)] = value;
  try {
    if (!canUpdateWalk(atLake)) { storageFailed = true; return; }
    if (value) localStorage.setItem(walkKey(atLake), JSON.stringify(value));
    else localStorage.removeItem(walkKey(atLake));
    storageFailed = false;
  } catch { storageFailed = true; }
}
function rememberWalk() {
  if (!playing || returnTime) return;
  const {x, y, facing} = player;
  storeWalk({x, y, facing, ...(atLake ? {song: lagoon.progress()} : {found: [...found], heard: [...heard]})});
}
function updatePaths() {
  const [forest, lake] = walks;
  const startButton = document.getElementById('startButton');
  startButton.textContent = forest ? 'continuar · ' + forest.found.length + '/7 estrelas →' : 'começar a caminhada →';
  visit.classList.toggle('hidden', !unlocked);
  visit.textContent = lake ? 'continuar cantiga ' + (lake.song.verse + 1) + '/3' : 'revisitar o lago';
}
function updateStars() {
  count.textContent = found.size;
  starTrack.textContent = stars.map((_, i) => i < found.size ? '✦' : '✧').join(' ');
}
updatePaths();
addEventListener('pagehide', () => { rememberWalk(); saveLakeAccess(); });
addEventListener('resize', () => {
  // The pad has moved. Do not apply a finger's previous direction to the new layout.
  for (const source of inputSources.keys()) if (typeof source === 'number') releaseDirection(source);
});

function actionLabel(text) {
  document.getElementById('listenButton').textContent = text;
  interact.querySelector('span').textContent = text.toUpperCase();
}
function clearKeys() {
  inputSources.clear();
  destination = null;
  for (const key of Object.keys(keys)) keys[key] = false;
}
function pause() {
  clearKeys();
  if (!playing || returnTime || resting) return;
  rememberWalk();
  document.getElementById('saveHint').textContent = storageFailed
    ? unreadWalks.has(atLake)
      ? 'Não foi possível ler a caminhada anterior. O novo progresso fica só nesta aba.'
      : 'O navegador só permite continuar nesta aba.' : 'Você pode voltar ao início e continuar deste ponto.';
  resting = true;
  player.moving = false;
  shell.classList.remove('is-playing');
  rest.classList.remove('hidden');
  for (const item of [hud, pauseButton, toast, talk, interact]) item.classList.add('hidden');
  document.getElementById('resume').focus({preventScroll: true});
}
function resume() {
  if (!resting) return;
  resting = false;
  last = 0;
  shell.classList.add('is-playing');
  for (const item of [hud, pauseButton]) item.classList.remove('hidden');
  rest.classList.add('hidden');
  if (atLake) lagoon.resume();
}
function start(lake = false) {
  atLake = lake;
  intro.classList.add('hidden');
  finish.classList.add('hidden');
  shell.classList.add('is-playing');
  hud.classList.remove('hidden');
  pauseButton.classList.remove('hidden');
  hud.querySelector('.quest').classList.toggle('hidden', lake);
  document.getElementById('song').classList.toggle('hidden', !lake);
  document.getElementById('place').textContent = lake ? 'toque as flores na ordem' : 'clareira do sussurro';
  canvas.setAttribute('aria-label', lake ? 'Lago dos Ecos com três flores musicais' : 'Clareira com Naya, sete estrelas e três personagens');
  reset();
  playing = true;
  last = 0;
  actionLabel(lake ? 'ouvir' : 'escutar');
  const walk = walks[Number(lake)];
  if (lake) lagoon.begin(walk?.song);
  if (walk) {
    Object.assign(player, {x:walk.x, y:walk.y, facing:walk.facing === -1 ? -1 : 1});
    if (!lake) {
      found = new Set(walk.found);
      walk.heard.forEach(i => heard.add(i));
      updateStars();
    }
  }
}
document.getElementById('startButton').onclick = document.getElementById('againButton').onclick = () => start();
visit.onclick = document.getElementById('lakeButton').onclick = () => start(true);
pauseButton.onclick = pause;
document.getElementById('resume').onclick = resume;
document.getElementById('home').onclick = () => {
  playing = resting = atLake = false;
  reset();
  rest.classList.add('hidden');
  updatePaths();
  intro.classList.remove('hidden');
};
addEventListener('blur', pause);
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
soundButton.onclick = () => {
  sound = !sound;
  soundButton.querySelector('span').textContent = sound ? 'som' : 'mudo';
  soundButton.setAttribute('aria-pressed', String(sound));
  soundButton.setAttribute('aria-label', sound ? 'Desativar som' : 'Ativar som');
  if (sound) playNote(523);
};

function reset() {
  clearTimeout(finishTimer);
  clearTimeout(speak.t);
  clearTimeout(showToast.t);
  player = {x:90,y:270, stride:0, wave:0};
  found = new Set();
  reply = null;
  heard.clear(); returnTime = 0; destination = null;
  near = -1;
  count.textContent = '0';
  starTrack.textContent = '✧ ✧ ✧ ✧ ✧ ✧ ✧';
  sparks = [];
  talk.classList.add('hidden');
  toast.classList.add('hidden');
  interact.classList.add('hidden');
  clearKeys();
}
function loop(t) {
  const dt = last ? Math.min((t - last) / 16, 2) : 0;
  last = t;
  if (resting) { requestAnimationFrame(loop); return; }
  if (playing && !returnTime) update(dt);
  sparks = sparks.filter(p => p.life > 0);
  sparks.forEach(p => { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; });
  draw(reducedMotion ? 0 : t);
  requestAnimationFrame(loop);
}
function update(dt) {
  if (reply && (reply.left -= dt) <= 0) reply = null;
  player.wave = Math.max(0, player.wave - dt);
  let dx = (keys.d || keys.arrowright ? 1 : 0) - (keys.a || keys.arrowleft ? 1 : 0);
  let dy = (keys.s || keys.arrowdown ? 1 : 0) - (keys.w || keys.arrowup ? 1 : 0);
  if (dx || dy) destination = null;
  if (destination) {
    dx = destination.x - player.x;
    dy = destination.y - player.y;
  }
  const n = Math.hypot(dx, dy);
  const travel = destination ? Math.min(n, 2.5 * dt) : 2.5 * dt;
  const arrived = destination && travel >= n ? destination.friend : undefined;
  if (destination && travel >= n) destination = null;
  const x = player.x, y = player.y;
  player.x = Math.max(35, Math.min(925, x + dx / (n || 1) * travel));
  player.y = Math.max(90, Math.min(485, y + dy / (n || 1) * travel));
  const distance = Math.hypot(player.x - x, player.y - y);
  player.moving = distance > .001;
  if (Math.abs(player.x - x) > .001) player.facing = Math.sign(dx);
  const phase = player.stride;
  player.stride = player.moving ? (phase + distance) % 48 : 0;
  if (player.moving && !reducedMotion && Math.floor(phase/24) !== Math.floor(player.stride/24)) {
    const foot = player.stride < 24 ? -7 : 7;
    const sky = flightWeight(player.x, player.y) > .5;
    sparks.push({x:player.x + foot, y:player.y+29, vx:(Math.random()-.5)*.5,
      vy:sky ? .45 : -.4, life:18, max:18, color:sky ? '#ffe3a1' : '#cde0a4', size:2});
  }
  if (atLake) { lagoon.tick(dt * .016); return; }
  near = friends.findIndex(f => Math.hypot(player.x - f.x, player.y - f.y) < 45);
  if (near >= 0 && arrived === near) listen();
  interact.classList.toggle('hidden', near < 0 || !talk.classList.contains('hidden'));
  stars.forEach((star, i) => {
    if (found.has(i) || Math.hypot(player.x - star.x, player.y - star.y) >= 25) return;
    found.add(i);
    player.wave = 28;
    updateStars();
    if (found.size < stars.length) rememberWalk();
    for (let j = 0; j < 20; j++) {
      const angle = j * Math.PI * 2 / 20;
      const speed = 1 + Math.random() * 2;
      sparks.push({x:star.x,y:star.y,vx:Math.cos(angle)*speed,vy:Math.sin(angle)*speed,life:25,max:25,color:j%3?'#ffe1a1':'#fff7d9',size:j%3?3:5});
    }
    playNote(523 + found.size * 65, .2);
    showToast(found.size === stars.length ? 'A última estrela encontrou você.' : 'Você ouviu um brilho entre as folhas.');
    if (found.size === stars.length) {
      complete(heard.size === friends.length
        ? 'A coruja cantou, o cervo parou para ouvir e a árvore abriu os galhos. As sete estrelas voltaram juntas.'
        : 'Você encontrou todas as estrelas. Naya pode voltar para casa.');
    }
  });
}
function complete(ending) {
  // Keep the last checkpoint on disk until the next area is actually unlocked.
  if (atLake) {
    storeWalk(null);
    if (storageFailed) ending += ' A cantiga terminou nesta aba. A gravação anterior pode voltar ao recarregar.';
  } else {
    walks[0] = null;
    pendingUnlock = true;
    if (!saveLakeAccess()) ending += ' O lago está aberto nesta aba, mas o navegador não conseguiu salvar a mudança.';
  }
  returnTime = performance.now();
  player.moving = false;
  clearKeys();
  if (!atLake) {
    unlocked = true;
    // Access in this session is independent of the browser's storage quota.
    visit.classList.remove('hidden');
  }
  updatePaths();
  document.getElementById('againButton').textContent = walks[0] ? 'continuar na clareira →' : 'voltar à clareira ↻';
  document.getElementById('endingText').textContent = ending;
  finish.querySelector('h2').innerHTML = atLake ? 'O lago voltou<br><em>a cantar.</em>' : 'O céu voltou<br><em>a respirar.</em>';
  finish.querySelector('.eyebrow').textContent = atLake ? 'O CAMINHO DE CASA' : 'A FLORESTA LEMBRA SEU NOME';
  document.getElementById('lakeButton').textContent = atLake ? 'repetir as cantigas ↻' : walks[1] ? 'continuar cantiga →' : 'seguir o rio →';
  pauseButton.classList.add('hidden');
  shell.classList.remove('is-playing');
  hud.classList.add('hidden');
  talk.classList.add('hidden');
  interact.classList.add('hidden');
  finishTimer = setTimeout(() => {
    playing = false;
    toast.classList.add('hidden');
    finish.classList.remove('hidden');
  }, reducedMotion ? 400 : 2300);
}
function speak(who, what) {
  speaker.textContent = who;
  message.textContent = what;
  talk.classList.remove('hidden');
  interact.classList.add('hidden');
  clearTimeout(speak.t);
  speak.t = setTimeout(() => { talk.classList.add('hidden'); }, 3600);
}
function showToast(text) {
  toast.textContent = text;
  toast.classList.remove('hidden');
  clearTimeout(showToast.t);
  showToast.t = setTimeout(() => toast.classList.add('hidden'), 1900);
}
reset();
requestAnimationFrame(loop);
// A projeção é compartilhada pelo desenho e pelo toque, inclusive com object-fit: cover.
function camera(width, height) {
  const scale = Math.max(width/W, height/H) || 1;
  const w = width / (2*scale), h = height / (2*scale);
  return {scale, x:Math.max(w, Math.min(W-w, player.x)), y:Math.max(h, Math.min(H-h, player.y))};
}
canvas.addEventListener('click', e => {
  if (!playing || resting || returnTime || e.button !== 0) return;
  const r = canvas.getBoundingClientRect(), view = camera(r.width, r.height);
  destination = {
    x: Math.max(35, Math.min(925, view.x + (e.clientX-r.left-r.width/2)/view.scale)),
    y: Math.max(90, Math.min(485, view.y + (e.clientY-r.top-r.height/2)/view.scale))
  };
  if (!atLake) {
    const friend = friendAt(destination.x, destination.y);
    if (friend >= 0) {
      // Stand beside the speaker so the two silhouettes stay readable.
      const f = friends[friend];
      destination = {x:f.x + (player.x > f.x ? 41 : -41), y:f.y, friend};
    }
  }
});
function draw(t) {
  const g = ctx, view = camera(canvas.clientWidth, canvas.clientHeight);
  g.save();
  g.translate(W/2-view.x, H/2-view.y);
  const sky = g.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#0d2338'); sky.addColorStop(.55, '#25465a'); sky.addColorStop(1, '#315653');
  g.fillStyle = sky; g.fillRect(0, 0, W, H);

  // Céu, lua e montanhas ao fundo.
  for (let i = 0; i < 48; i++) {
    const x = (i * 173 + 71) % W, y = 18 + (i * 97) % 240;
    g.globalAlpha = .25 + (Math.sin(t / 900 + i * 3) + 1) * .25;
    g.fillStyle = '#fff2c5'; g.fillRect(x, y, i % 5 === 0 ? 3 : 2, 2);
  }
  g.globalAlpha = 1;
  const moon = g.createRadialGradient(765, 100, 8, 765, 100, 114);
  moon.addColorStop(0, '#f6dba748'); moon.addColorStop(1, '#f6dba700');
  g.fillStyle = moon; g.beginPath(); g.arc(765, 100, 114, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#ffe1ad'; g.beginPath(); g.arc(765, 100, 34, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#173449'; g.beginPath(); g.arc(780, 87, 32, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#203b49';
  g.beginPath(); g.moveTo(0, 315);
  for (let x = 0; x <= W; x += 50) g.lineTo(x, 254 + Math.sin(x / 85) * 32 + Math.sin(x / 33) * 10);
  g.lineTo(W, 410); g.lineTo(0, 410); g.fill();
  g.fillStyle = '#294b4f';
  g.beginPath(); g.moveTo(0, 325);
  for (let x = 0; x <= W; x += 30) g.lineTo(x, 290 + Math.sin(x / 60 + 2) * 31);
  g.lineTo(W, 450); g.lineTo(0, 450); g.fill();

  if (atLake) lagoon.draw(g, t, player);
  else drawClearing(g, t);
  if (destination) {
    const r = 8 + Math.round(2*Math.sin(t/140));
    g.fillStyle = '#ffe3a1';
    for (const side of [-1, 1]) {
      g.fillRect(destination.x + side*r - 1, destination.y - 2, 2, 4);
      g.fillRect(destination.x - 2, destination.y + side*r - 1, 4, 2);
    }
  }
  naya(player.x, player.y, t);
  drawLights(g, t);
  g.restore();
}
function drawClearing(g, t) {
  // Troncos distantes e copa em camadas.
  for (let i = 0; i < 16; i++) pine((i * 79 + 13) % 1040 - 30, 307 + (i % 4) * 10, .8 + i % 3 * .13, '#1d3d45', '#315957');
  g.fillStyle = '#346056'; g.fillRect(0, 344, W, 196);
  for (let i = 0; i < 12; i++) {
    const x = (i * 103 + 37) % W, y = 366 + (i * 67) % 147;
    g.fillStyle = i % 2 ? '#3a6b5c' : '#396957';
    g.beginPath(); g.ellipse(x, y, 88, 25, -.18, 0, Math.PI * 2); g.fill();
  }

  // Rio e pequenos reflexos que deslizam pela correnteza.
  g.fillStyle = '#244e60';
  g.beginPath(); g.moveTo(730, 337); g.bezierCurveTo(650, 405, 690, 475, 580, 540);
  g.lineTo(865, 540); g.bezierCurveTo(790, 465, 845, 408, 840, 337); g.fill();
  g.strokeStyle = '#77a9a0'; g.lineWidth = 3; g.globalAlpha = .55;
  for (let i = 0; i < 9; i++) {
    const y = 356 + i * 24, x = 728 + Math.sin(i * 2) * 35 + Math.sin(t / 1600 + i) * 7;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + 24 + i * 2, y); g.stroke();
  }
  g.globalAlpha = 1;
  g.fillStyle = '#4c775f';
  g.beginPath(); g.moveTo(0, 540); g.lineTo(0, 420); g.bezierCurveTo(200, 345, 310, 365, 490, 390);
  g.bezierCurveTo(575, 410, 590, 470, 600, 540); g.fill();

  // Trilha curva: Naya começa à esquerda e descobre a clareira.
  g.fillStyle = '#997961';
  g.beginPath(); g.moveTo(0, 310); g.bezierCurveTo(160, 315, 200, 340, 270, 370);
  g.bezierCurveTo(355, 405, 470, 426, 610, 540); g.lineTo(465, 540);
  g.bezierCurveTo(330, 467, 267, 430, 191, 407); g.bezierCurveTo(80, 375, 27, 394, 0, 404); g.fill();
  g.fillStyle = '#b5976e'; g.globalAlpha = .5;
  for (let i = 0; i < 28; i++) {
    const x = (i * 91) % 570, y = 359 + x * .19 + Math.sin(i * 6) * 16;
    g.fillRect(x, y, i % 3 + 2, 2);
  }
  g.globalAlpha = 1;

  // Pedras, flores e gramíneas pontuam a parte explorável.
  for (let i = 0; i < 75; i++) {
    const x = (i * 137 + 22) % W, y = 337 + (i * 71) % 195;
    if (x > 690 && y > 400) continue;
    g.fillStyle = i % 4 === 0 ? '#9cb58c' : '#71a279';
    g.fillRect(x, y, 2, 5); g.fillRect(x - 3, y + 3, 2, 3); g.fillRect(x + 3, y + 2, 2, 4);
    if (i % 8 === 0) { g.fillStyle = '#f1bd92'; g.fillRect(x, y - 3, 4, 4); g.fillStyle = '#f4e1b8'; g.fillRect(x + 1, y - 2, 2, 2); }
  }
  for (const rock of [[285,336,14],[551,338,21],[868,374,17],[636,477,11]]) {
    g.fillStyle = '#526b67'; g.beginPath(); g.ellipse(rock[0], rock[1], rock[2], rock[2] * .38, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#799087'; g.fillRect(rock[0] - rock[2] / 2, rock[1] - 5, rock[2], 3);
  }
  pine(33, 352, 1.48, '#183943', '#2a6257');
  pine(910, 352, 1.38, '#183943', '#2a6257');
  drawFriends(t);
  stars.forEach((s, i) => { if (!found.has(i)) star(s.x, s.y, t, i); });
}
function drawLights(g, t) {
  for (const p of sparks) {
    g.globalAlpha = Math.max(0, p.life / p.max);
    g.fillStyle = p.color; g.fillRect(p.x, p.y, p.size, p.size);
  }
  g.globalAlpha = 1;

  // Vaga-lumes atravessam a cena em planos diferentes.
  for (let i = 0; i < 24; i++) {
    const x = (i * 137 + 33 + Math.sin(t / 1000 + i * 7) * 22 + W) % W;
    const y = 175 + (i * 113) % 310 + Math.sin(t / 720 + i * 3) * 11;
    g.globalAlpha = .35 + (Math.sin(t / 440 + i * 4) + 1) * .25;
    g.fillStyle = '#fbe6a0'; g.fillRect(x, y, i % 6 === 0 ? 4 : 2, i % 6 === 0 ? 4 : 2);
  }
  g.globalAlpha = 1;
  foreground(t);
  if (returnTime && playing) {
    const progress = reducedMotion ? 1 : Math.min(1, Math.max(0, (t - returnTime) / 1450));
    const radius = (1 - (1 - progress) ** 3) * 82;
    g.beginPath();
    const points = stars.map((_, i) => {
      const angle = (i * 2 / stars.length - .5) * Math.PI;
      return [Math.min(850, Math.max(110, player.x)) + Math.cos(angle) * radius,
              Math.max(110, Math.min(420, player.y)) + Math.sin(angle) * radius * .74];
    });
    for (const [x,y] of points) g.lineTo(x,y);
    g.closePath(); g.strokeStyle='#f8cb86aa'; g.lineWidth=1.5; g.stroke();
    points.forEach(([x,y],i)=>star(x,y,t,i));
  }
}
function pine(x, y, scale, trunk, leaves) {
  const g = ctx; g.save(); g.translate(x, y); g.scale(scale, scale);
  g.fillStyle = trunk; g.fillRect(-7, -80, 14, 125);
  g.fillStyle = leaves;
  for (let j = 0; j < 4; j++) {
    const width = 24 + j * 13, top = -119 + j * 23;
    g.beginPath(); g.moveTo(0, top); g.lineTo(-width, top + 49); g.lineTo(width, top + 49); g.fill();
  }
  g.fillStyle = '#a0b284'; g.globalAlpha = .2; g.fillRect(-18, -75, 9, 4); g.fillRect(10, -47, 12, 4);
  g.restore();
}
function drawFriends(t) {
  const g = ctx;
  const wings = answering(0), nod = answering(1), rustle = answering(2);
  // Coruja no toco.
  g.fillStyle = '#4a3f3d'; g.fillRect(112, 376, 18, 27); g.fillStyle = '#755e4b'; g.fillRect(109, 374, 24, 6);
  g.save(); g.translate(120, 357 + Math.sin(t / 550) * 2);
  const flap = Math.round(wings*(6+5*Math.sin((reply?.left || 0)*.35)));
  for (const side of [-1,1]) {
    g.fillStyle = '#976445';
    for (let j=0;j<3;j++)
      g.fillRect(side*(13+j*Math.round(flap*.45))-3,-7+j*4-Math.round(j*flap*.7),7,7);
  }
  g.fillStyle = '#bd9065'; g.fillRect(-13, -15, 26, 27); g.fillRect(-11, -21, 8, 10); g.fillRect(3, -21, 8, 10);
  g.fillStyle = '#e5c092'; g.fillRect(-9, -6, 18, 14); g.fillStyle = '#fff1cd'; g.fillRect(-9, -12, 8, 8); g.fillRect(2, -12, 8, 8);
  const look = player.x < 120 ? -1 : 1;
  g.fillStyle = '#253340'; g.fillRect(-6+look, -10, 3, 4); g.fillRect(5+look, -10, 3, 4);
  g.fillStyle = '#eaa670'; g.fillRect(-2, -3, 4, 4); g.restore();
  // Cervo com pernas, galhadas e olhos claros.
  g.save(); g.translate(450, 371);
  if (player.x < 450) g.scale(-1,1);
  g.fillStyle = '#916e59'; g.fillRect(-20, -18, 36, 25); g.fillRect(4, -32, 16, 25);
  g.fillRect(-16, 6, 5, 20); g.fillRect(7, 5, 5, 21); g.translate(0, Math.round(nod*8+Math.sin(t/730)));
  g.fillRect(11, -42, 18, 14);
  g.fillStyle = '#c9a383'; g.fillRect(13, -35, 16, 8);
  g.fillStyle = '#dcc39a'; g.fillRect(16, -62, 3, 24); g.fillRect(27, -58, 3, 18);
  g.fillRect(8, -61, 10, 3); g.fillRect(27, -56, 10, 3); g.fillStyle = '#172e37'; g.fillRect(22, -38, 3, 3); g.restore();
  // A árvore antiga tem rosto, galhos e pequenas luzes.
  g.save(); g.translate(760, 417);
  g.fillStyle = '#574a42'; g.fillRect(-22, -74, 43, 90); g.fillRect(-36, -10, 20, 13); g.fillRect(16, -7, 28, 10);
  g.fillStyle = '#3d775e';
  for (const [x,y,r] of [[-33,-82,35],[0,-110,42],[32,-83,36],[-6,-65,37]]) {
    g.beginPath(); g.arc(x + Math.sin(t / 1400 + x) * 2, y, r, 0, Math.PI*2); g.fill();
  }
  if (rustle) {
    for (let i=0; i<9; i++) {
      const age = 72-reply.left;
      g.globalAlpha = rustle;
      g.fillStyle = i%2 ? '#ffe3a1' : '#9cb58c';
      const x = Math.round((i-4)*11+7*Math.sin(i+age*.14)), y = Math.round(-102+age*(1+i%3*.17)+8*(i%4));
      g.fillRect(x,y,6,3);g.fillRect(x+2,y-2,3,6);
    }
    g.globalAlpha = 1;
  }
  g.fillStyle = '#568a68'; g.fillRect(-39,-106,22,8); g.fillRect(14,-123,17,7);
  g.fillStyle = '#ffe3a1'; g.fillRect(-9,-51,5,5); g.fillRect(8,-51,5,5);
  g.strokeStyle = '#d4aa7a'; g.lineWidth = 2; g.beginPath(); g.arc(2,-35,8,.1,Math.PI-.1); g.stroke();
  g.restore();
  friends.forEach((f, i) => {
    const glow = .35 + (Math.sin(t / 500 + i) + 1) * .15;
    g.globalAlpha = glow; g.fillStyle = '#ffe9ae'; g.fillRect(f.x - 2, f.y - (i === 2 ? 92 : 43) + Math.sin(t / 360 + i) * 3, 4, 4); g.globalAlpha = 1;
  });
}
function star(x, y, t, i) {
  const g = ctx, pulse = Math.sin(t / 300 + i * 2) * 2;
  g.save(); g.translate(x, y + Math.sin(t / 540 + i) * 4);
  g.globalAlpha = .22; g.fillStyle = '#ffe0a0'; g.beginPath(); g.arc(0, 0, 22 + pulse, 0, Math.PI * 2); g.fill();
  g.globalAlpha = 1; g.fillStyle = '#fff1c1';
  g.beginPath();
  for (let a = 0; a < 10; a++) {
    const r = a % 2 ? 5 : 13, angle = -Math.PI / 2 + a * Math.PI / 5;
    g.lineTo(Math.cos(angle) * r, Math.sin(angle) * r);
  }
  g.closePath(); g.fill(); g.fillStyle = '#fff'; g.fillRect(-2, -3, 4, 5); g.restore();
}
// The path rises toward the owl. Above the treetops, fireflies carry Naya to the high stars.
function flightWeight(x, y) {
  if (atLake) return 0;
  const path = 280 + Math.min(1, x/270)*38;
  const h = Math.max(0, Math.min(1, (path-y)/45));
  return h*h*(3-2*h);
}

function naya(x, y, t) {
  const g = ctx;
  const air = flightWeight(x,y);
  const walking = player.moving && !reducedMotion;
  const [swing, rear, front, rise] = gait[walking ? Math.floor(player.stride / 6) : 2];
  const stride = Math.round(swing*(1-air));
  const bob = Math.round((walking ? rise : Math.sin(t/650))*(1-air) + air*Math.sin(t/310)*2);
  g.save(); g.translate(Math.round(x), Math.round(y));
  g.globalAlpha = 1-air;
  g.fillStyle = '#132e36a0'; g.beginPath(); g.ellipse(0, 30, 18, 6, 0, 0, Math.PI * 2); g.fill();
  if (air > 0) {
    g.globalAlpha = air;
    for (let k=0; k<6; k++) {
      const angle = k*Math.PI/3+t/470;
      const fx = Math.round(21*Math.cos(angle)), fy = Math.round(32+6*Math.sin(angle)-bob);
      g.fillStyle = '#ffdf8740'; g.fillRect(fx-3,fy-3,7,7);
      g.fillStyle = '#ffe69e'; g.fillRect(fx-1,fy-1,3,3);
    }
  }
  g.globalAlpha = 1;
  if (player.facing < 0) g.scale(-1, 1);
  for (const side of [-1, 1]) {
    const leg = side * (7 + stride) - Math.round(air * (side < 0 ? 3 : 1));
    const support = !walking ? 0 : side < 0 ? front : rear;
    const lift = Math.round(support*(1-air) + air*(side < 0 ? 5 : 2));
    g.fillStyle = '#f1aa79'; g.fillRect(leg - 4, 20 - bob, 8, 9 - lift + bob);
    g.fillStyle = '#2a3940'; g.fillRect(leg - 4, 28 - lift, 10, 4);
  }
  g.translate(0, -bob);
  g.fillStyle = '#c35e59'; g.fillRect(-13, -3, 27, 26); g.fillStyle = '#e37b68'; g.fillRect(-11, -1, 22, 18);
  g.fillStyle = '#f2b990';
  // Open the arms for balance. Keep the hand free to wave at a collectible.
  function arm(side) {
    const length = 16 - side*stride;
    if (!air) { g.fillRect(side < 0 ? -18 : 14, 2, 5, length); return; }
    for (let i=0; i<=length-3; i+=3) {
      const spread = Math.round(air*i*.8);
      g.fillRect((side < 0 ? -18 : 14) + side*spread, 2 + Math.round(i*(1-.64*air)), 5, 5);
    }
  }
  arm(-1);
  if (player.wave && !reducedMotion) {
    // Dois segmentos de oito pixels, com o pulso seguindo o cotovelo.
    const angle = Math.sin(player.wave*Math.PI/28);
    let ax = 14, ay = 2;
    for (const bend of [angle*1.45, angle*3.05]) {
      const dx = Math.sin(bend), dy = Math.cos(bend);
      for (let i = 0; i < 8; i++) {
        g.fillRect(Math.round(ax), Math.round(ay), 5, 5);
        ax += dx; ay += dy;
      }
    }
  } else arm(1);
  g.fillStyle = '#362b39'; g.fillRect(-11, -25, 23, 23); g.fillStyle = '#f7c99c'; g.fillRect(-9, -21, 18, 19);
  g.fillStyle = '#302637'; g.fillRect(-10, -25, 20, 7); g.fillRect(-12, -19, 5, 16);
  g.fillStyle = '#e79b67'; g.fillRect(-16, -28, 33, 6); g.fillRect(-11, -33, 23, 6);
  const eyes = t % 3850 > 3720 ? 1 : 3;
  g.fillStyle = '#26333c'; g.fillRect(-5, -14, 2, eyes); g.fillRect(5, -14, 2, eyes);
  g.fillStyle = '#e88e79'; g.fillRect(-7, -8, 3, 2); g.fillRect(6, -8, 3, 2);
  g.fillStyle = '#f9d397'; g.fillRect(11, 4, 4, 7); g.restore();
}
function foreground(t) {
  const g = ctx;
  g.fillStyle = '#1d4b48';
  for (let i = 0; i < 22; i++) {
    const x = i * 49 + (i % 3) * 7, sway = Math.sin(t / 1100 + i) * 3;
    g.beginPath(); g.moveTo(x - 15, 540); g.lineTo(x - 13 + sway, 520 - i % 4 * 5);
    g.lineTo(x - 3, 540); g.lineTo(x + 5 + sway, 510 - i % 5 * 5); g.lineTo(x + 14, 540); g.fill();
  }
}

// Use a play gesture once. After Escape the player decides whether to return.
;(() => {
  const root = document.documentElement;
  const buttons = document.querySelectorAll('[data-fullscreen]');
  const supported = document.fullscreenEnabled && root.requestFullscreen;
  function enterOnPlay(event) {
    if (!event.target.closest('#startButton, #visitButton')) return;
    document.removeEventListener('click', enterOnPlay, true);
    if (supported && !document.fullscreenElement) {
      root.requestFullscreen({navigationUI:'hide'}).catch(() => sync());
    }
  }
  document.addEventListener('click', enterOnPlay, true);
  function sync() {
    const active = Boolean(document.fullscreenElement);
    buttons.forEach(button => {
      button.hidden = !supported;
      button.setAttribute('aria-pressed', String(active));
      button.title = active ? 'Sair da tela cheia' : 'Entrar em tela cheia';
      button.setAttribute('aria-label', button.title);
      button.textContent = button.hasAttribute('data-compact') ? (active ? '↙' : '⛶') : (active ? 'Sair da tela cheia' : 'Tela cheia');
    });
  }
  buttons.forEach(button => button.addEventListener('click', async () => {
    document.removeEventListener('click', enterOnPlay, true);
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await root.requestFullscreen();
    } catch {
      button.title = 'Tela cheia indisponível neste navegador';
    }
  }));
  document.addEventListener('fullscreenchange', sync);
  sync();
})();
