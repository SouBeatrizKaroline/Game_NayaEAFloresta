// A melody can also be read. Numbers, petal colors and the fireflies all point
// to the same flowers, even with audio off or only a slice of the lake visible.
const lagoon = (() => {
  const flowers = [
    { x: 222, y: 295, note: 392, color: '#ffb493' },
    { x: 478, y: 201, note: 494, color: '#ffe397' },
    { x: 737, y: 330, note: 587, color: '#c5bcff' }
  ];
  const songs = [[0, 1], [2, 1, 0], [1, 2, 0, 1]];
  const score = document.getElementById('melody');
  let verse, cursor, nearFlower, playback, delay, ring, pulse;

  function notation() {
    const song = songs[verse];
    score.replaceChildren(...song.map((id, i) => {
      const span = document.createElement('span');
      span.textContent = id + 1;
      span.style.setProperty('--petal', flowers[id].color);
      span.className = i === cursor ? 'current' : i < cursor ? 'done' : '';
      return span;
    }));
    score.setAttribute('aria-label', 'Sequência ' + song.map(i => i + 1).join(', ') +
      '. Próxima flor ' + (song[cursor] + 1));
    document.getElementById('songNumber').textContent = verse + 1;
  }
  function repeat() {
    playback = cursor;
    delay = .12;
  }
  function valid(song) {
    return Number.isInteger(song?.verse) && !!songs[song.verse] &&
      Number.isInteger(song.cursor) && song.cursor >= 0 && song.cursor < songs[song.verse].length;
  }
  function begin(saved) {
    verse = saved?.verse ?? 0;
    cursor = saved?.cursor ?? 0;
    pulse = 0;
    nearFlower = ring = -1;
    Object.assign(player, {x: 450, y: 354});
    notation();
    repeat();
    showToast(saved ? 'O lago guardou sua cantiga. Ouça as notas que faltam.' :
      'Aproxime-se das flores na ordem indicada e toque cada uma.');
  }
  function tick(seconds) {
    if (verse === songs.length) return;
    const id = flowers.findIndex(f => Math.hypot(f.x - player.x, f.y - player.y) <= 52);
    if (id !== nearFlower) {
      nearFlower = id;
      actionLabel(id < 0 ? 'ouvir' : 'tocar ' + (id + 1));
      interact.classList.toggle('hidden', id < 0);
    }
    pulse = Math.max(0, pulse - seconds);
    if (playback >= 0 && (delay -= seconds) <= 0) {
      ring = songs[verse][playback++];
      pulse = .52;
      playNote(flowers[ring].note, .44);
      delay = .62;
      if (playback >= songs[verse].length) playback = -1;
    }
  }
  function touch() {
    if (verse === songs.length) return;
    if (nearFlower < 0) { repeat(); return; }
    playback = -1;
    pulse = .58;
    ring = nearFlower;
    playNote(flowers[ring].note, .48);
    if (ring !== songs[verse][cursor]) {
      showToast('O lago espera a flor ' + (songs[verse][cursor] + 1) + '.');
      return;
    }
    toast.classList.add('hidden');
    if (++cursor === songs[verse].length) {
      cursor = 0;
      if (++verse === songs.length) {
        score.querySelector('.current')?.classList.replace('current', 'done');
        complete('As três cantigas despertaram o lago. Na outra margem, uma luz acendeu na janela de casa.');
        return;
      }
      showToast(verse === 1 ? 'As rãs respondem com três notas.' : 'Uma última cantiga para a lua.');
      repeat();
      delay = .7;
    }
    notation();
    rememberWalk();
  }
  function oval(g, x, y, w, h, color) {
    g.fillStyle = color;
    g.beginPath();
    g.ellipse(x, y, w, h, 0, 0, Math.PI * 2);
    g.fill();
  }
  function draw(g, t, p) {
    // Staggered pines, narrow highlights and the reflection of the crescent.
    for (let i = 0; i < 18; i++)
      pine(56 * i, 186, .48 + (i * 7 % 9) * .06, '#142c3b', i % 2 ? '#25555a' : '#193f50');
    const water = g.createLinearGradient(0, 188, 0, 540);
    water.addColorStop(0, '#3e7877');
    water.addColorStop(.3, '#2a5f68');
    water.addColorStop(1, '#0e3447');
    g.fillStyle = water;
    g.fillRect(0, 188, 960, 352);
    for (let i = 0; i < 110; i++) {
      const x = i * 107 % 960 + 7 * Math.sin(t / 940 + i), y = 196 + i * 61 % 340;
      g.fillStyle = i % 4 ? '#9be5c828' : '#c7ffed59';
      g.fillRect(x, y, 9 + i % 21, 2);
    }
    for (let i = 0; i < 30; i++) {
      g.fillStyle = i % 3 ? '#ffd7a13b' : '#ffe5ac78';
      g.fillRect(747 + Math.cos(i * 4 + t / 480) * (8 + i), 192 + 6 * i, 10 + i % 7 * 4, 2);
    }
    for (let i = 0; i < 23; i++) {
      const x = i * 167 % 960, y = 232 + i * 37 % 289;
      oval(g, x, y, 17, 6, '#143f4e');
      oval(g, x, y - 3, 16, 6, i % 2 ? '#50856c' : '#3d7462');
      g.fillStyle = '#8cb788';
      g.fillRect(x - 9, y - 7, 7, 2);
    }
    // Frogs on the two low banks join in after each verse.
    for (const [index, x] of [95, 845].entries()) {
      const y = 430 - index * 49;
      oval(g, x, y, 74, 16, '#27574d');
      oval(g, x, y - 6, 65, 13, '#508066');
      const singing = verse > index;
      g.fillStyle = '#99bc79';
      g.fillRect(x - 15, y - 21, 30, 14);
      for (const dx of [-11, 5]) {
        g.fillStyle = '#b9d584'; g.fillRect(x + dx, y - 27, 7, 8);
        g.fillStyle = '#17333b'; g.fillRect(x + dx + 2, y - 25, 3, 5);
      }
      oval(g, x, y - 10, 11, singing ? 7 + 2 * Math.sin(t / 160) : 4, '#ffe7a6');
      if (singing) { g.fillStyle = '#ffe7a6'; g.font = 'bold 18px monospace'; g.fillText('♪', x + 13, y - 35 + Math.sin(t / 310) * 3); }
    }
    const waves = reducedMotion ? 0 : (t % 1250) / 1250;
    g.save();
    g.strokeStyle = '#c5f6ec';
    for (let i = 0; i < 2; i++) {
      const phase = (waves + i * .5) % 1;
      g.globalAlpha = (1 - phase) * .45;
      g.beginPath();
      g.ellipse(p.x, p.y + 30, 14 + 32 * phase, 4 + 8 * phase, 0, 0, Math.PI * 2);
      g.stroke();
    }
    g.restore();
    const target = songs[verse]?.[cursor];
    if (target != null) {
      const f = flowers[target];
      const dx = f.x - p.x, dy = f.y - p.y, d = Math.hypot(dx, dy);
      if (d > 65) for (let i = 0; i < 6; i++) {
        const offset = 34 + (i * 15 + t / 28) % 90;
        if (offset > d - 22) continue;
        g.fillStyle = f.color;
        g.fillRect(p.x + offset * dx / d, p.y + offset * dy / d + Math.sin(i * 7 + t / 370) * 4, 4, 4);
      }
    }
    flowers.forEach((f, id) => {
      g.save();
      g.translate(f.x, f.y + Math.sin(t / 750 + id) * 2);
      const active = id === target || !songs[verse];
      if (active || (id === ring && pulse)) {
        g.strokeStyle = f.color; g.lineWidth = 2;
        g.beginPath(); g.ellipse(0, 14, 48 + Math.sin(t / 320) * 3, 15, 0, 0, Math.PI * 2); g.stroke();
      }
      oval(g, 0, 16, 40, 12, '#214d45');
      oval(g, 0, 12, 39, 12, '#71a56d');
      for (let j = -2; j <= 2; j++) {
        g.save();
        g.translate(0, 12); g.rotate(j * .56);
        oval(g, 0, -13, 8, 18, Math.abs(j) === 1 ? '#ffecd3' : f.color);
        g.restore();
      }
      oval(g, 0, 6, 8, 5, '#e49161');
      const lift = id === ring && !reducedMotion ? 8 * pulse : 0;
      g.fillStyle = active ? f.color : '#173648';
      g.fillRect(-13, -65 - lift, 26, 24);
      g.textAlign = 'center'; g.fillStyle = active ? '#173648' : f.color;
      g.font = 'bold 17px monospace'; g.fillText(id + 1, 0, -47 - lift);
      g.restore();
    });
  }
  function resume() {
    nearFlower = -1;
    tick(0);
    repeat();
  }
  return {begin, tick, touch, draw, resume, valid, progress: () => ({verse, cursor})};
})();
