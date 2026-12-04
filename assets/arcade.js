const SCORE_KEY = 'canon_vault_hiscore_v1';
const SOUND_KEY = 'canon_vault_sfx_v1';
const NOTES = [261.63, 311.13, 392, 466.16, 523.25, 466.16, 392, 311.13];

export function initArcade({ readStorage, writeStorage, announce }) {
  const canvas = document.getElementById('arcade-canvas');
  const ctx = canvas.getContext('2d');
  const tabAttract = document.getElementById('tab-attract');
  const tabPlay = document.getElementById('tab-minigame');
  const scoreBadge = document.getElementById('crt-score-badge');
  const hintBadge = document.getElementById('crt-hint-text');
  const fireBtn = document.getElementById('canvas-fire-btn');
  const pauseBtn = document.getElementById('game-pause-btn');
  const restartBtn = document.getElementById('game-restart-btn');
  const sfxBtn = document.getElementById('sfx-toggle-btn');
  const musicBtn = document.getElementById('bgm-toggle-btn');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const W = canvas.width;
  const H = canvas.height;
  const SHELF_Y = 322;
  const MARGIN = 10;
  const MAX_BULLETS = 3;

  let active = false;
  let mode = 'attract';
  let frame = 0;
  let lastTime = 0;
  let tick = 0;
  let highScore = Math.max(0, Number(readStorage(SCORE_KEY)) || 0);
  let audio;
  let sfxEnabled = readStorage(SOUND_KEY) === true;
  let musicTimer = null;

  const keys = { left: false, right: false };
  const state = {
    paused: false, gameOver: false, score: 0, wave: 1, lives: 3,
    player: null, formation: null, bullets: [], bombs: [],
    fireCooldown: 0, bombTimer: 1.2, invuln: 0, flash: 0,
    stars: Array.from({ length: 36 }, (_, index) => ({
      x: index * 73 % W,
      y: 22 + index * 41 % 180,
      size: index % 3 === 0 ? 4 : 2,
      speed: 14 + index % 4 * 10,
    })),
  };

  function saveBest() {
    highScore = Math.max(highScore, Number(readStorage(SCORE_KEY)) || 0);
    writeStorage(SCORE_KEY, highScore);
  }

  function updateScoreHud() {
    const pad = (score) => String(Math.floor(score)).padStart(4, '0');
    const text = mode === 'game' ? `Score ${pad(state.score)} \u00b7 Best ${pad(highScore)}` : `Best ${pad(highScore)}`;
    if (scoreBadge.textContent !== text) scoreBadge.textContent = text;
  }

  async function enableAudio() {
    try {
      const Audio = globalThis.AudioContext ?? globalThis.webkitAudioContext;
      if (!Audio) return false;
      audio ??= new Audio();
      if (audio.state === 'suspended') await audio.resume();
      return audio.state === 'running';
    } catch {
      return false;
    }
  }

  function tone(frequency, duration, waveform, end, volume = 0.055) {
    if (!active || document.hidden || !sfxEnabled || audio?.state !== 'running') return;
    const now = audio.currentTime;
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    oscillator.type = waveform;
    oscillator.frequency.setValueAtTime(frequency, now);
    if (end) oscillator.frequency.exponentialRampToValueAtTime(end, now + duration);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    oscillator.connect(gain).connect(audio.destination);
    oscillator.start(now);
    oscillator.stop(now + duration);
  }

  function stopMusic() {
    clearInterval(musicTimer);
    musicTimer = null;
    musicBtn.setAttribute('aria-pressed', 'false');
  }

  function buildFormation(wave) {
    const cols = 8;
    const rows = Math.min(5, 3 + Math.floor(wave / 2));
    const bugs = [];
    for (let row = 0; row < rows; row += 1) {
      for (let col = 0; col < cols; col += 1) {
        bugs.push({
          col, row,
          type: row === 0 ? 2 : row < 3 ? 1 : 0,
          alive: true,
        });
      }
    }
    return {
      cols, rows, bugs,
      x: (W - (cols - 1) * 46) / 2 - 14,
      y: 46,
      dir: 1,
    };
  }

  function resetGame() {
    state.paused = false;
    state.gameOver = false;
    state.score = 0;
    state.wave = 1;
    state.lives = 3;
    state.player = { x: W / 2 - 15, w: 30, h: 14 };
    state.formation = buildFormation(1);
    state.bullets = [];
    state.bombs = [];
    state.fireCooldown = 0;
    state.bombTimer = 1.4;
    state.invuln = 0;
    state.flash = 0;
    pauseBtn.textContent = 'Pause';
    pauseBtn.setAttribute('aria-pressed', 'false');
    pauseBtn.disabled = false;
    hintBadge.textContent = 'Clear the bugs before they reach the shelf.';
    lastTime = 0;
    updateScoreHud();
  }

  function setMode(nextMode) {
    if (mode === 'game') saveBest();
    mode = nextMode;
    const playing = mode === 'game';
    canvas.dataset.playing = String(playing);
    tabAttract.setAttribute('aria-pressed', String(!playing));
    tabPlay.setAttribute('aria-pressed', String(playing));
    for (const button of [fireBtn, pauseBtn, restartBtn]) button.hidden = !playing;
    if (playing) resetGame();
    else hintBadge.textContent = 'Choose Play to start.';
    updateScoreHud();
    render();
    requestFrame();
  }

  function fire() {
    if (mode === 'attract') {
      startGame();
      return;
    }
    if (state.gameOver) {
      resetGame();
      requestFrame();
      return;
    }
    if (state.paused || state.fireCooldown > 0 || state.bullets.length >= MAX_BULLETS) return;
    const p = state.player;
    state.bullets.push({ x: p.x + p.w / 2 - 2, y: SHELF_Y - 40 });
    state.fireCooldown = 0.22;
    tone(880, 0.08, 'square', 220);
  }

  function loseLife() {
    state.lives -= 1;
    state.invuln = 1.6;
    state.bombs = [];
    tone(150, 0.22, 'sawtooth', 55);
    if (state.lives <= 0) endGame('Game over. Fire or restart to try again.');
    else hintBadge.textContent = `${state.lives} ${state.lives === 1 ? 'ship' : 'ships'} left. Keep firing.`;
  }

  function endGame(message) {
    state.gameOver = true;
    highScore = Math.max(highScore, Math.floor(state.score));
    saveBest();
    hintBadge.textContent = `${message} Score ${Math.floor(state.score)}.`;
    pauseBtn.disabled = true;
    updateScoreHud();
  }

  function intersect(ax, ay, aw, ah, bx, by, bw, bh) {
    return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
  }

  function bugRect(bug) {
    const f = state.formation;
    const type = bug.type;
    const size = type === 2 ? 22 : 26;
    const bx = f.x + bug.col * 46 + (26 - size) / 2;
    const by = f.y + bug.row * 34;
    return [bx, by, size, type === 2 ? 18 : 22];
  }

  function aliveCount() {
    return state.formation.bugs.filter((bug) => bug.alive).length;
  }

  function formationEdges() {
    let min = Number.POSITIVE_INFINITY;
    let max = Number.NEGATIVE_INFINITY;
    let bottom = 0;
    for (const bug of state.formation.bugs) {
      if (!bug.alive) continue;
      const [bx, by, bw] = bugRect(bug);
      min = Math.min(min, bx);
      max = Math.max(max, bx + bw);
      bottom = Math.max(bottom, by + bugRect(bug)[3]);
    }
    return { min, max, bottom };
  }

  function update(dt) {
    tick += dt;
    if (!motion.matches) {
      for (const star of state.stars) {
        star.x -= star.speed * dt;
        if (star.x < -8) star.x = W + 4;
      }
    }

    if (mode !== 'game' || state.gameOver || state.paused) return;

    const p = state.player;
    const drift = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
    p.x = Math.max(MARGIN, Math.min(W - MARGIN - p.w, p.x + drift * 230 * dt));
    state.fireCooldown = Math.max(0, state.fireCooldown - dt);
    state.invuln = Math.max(0, state.invuln - dt);
    state.flash = Math.max(0, state.flash - dt * 4);

    const f = state.formation;
    const total = f.bugs.length;
    const alive = aliveCount();
    const speed = 16 + state.wave * 7 + (1 - alive / total) * 70;
    f.x += f.dir * speed * dt;
    const edges = formationEdges();
    if (edges.max > W - MARGIN && f.dir > 0 || edges.min < MARGIN && f.dir < 0) {
      f.dir *= -1;
      f.y += 12;
    }
    if (edges.bottom >= SHELF_Y - 30) {
      endGame('The bugs reached the shelf.');
      return;
    }

    state.bombTimer -= dt;
    if (state.bombTimer <= 0 && alive > 0) {
      const shooters = {};
      for (const bug of f.bugs) {
        if (!bug.alive) continue;
        if (!shooters[bug.col] || bug.row > shooters[bug.col].row) shooters[bug.col] = bug;
      }
      const columns = Object.values(shooters);
      const shooter = columns[Math.floor(Math.random() * columns.length)];
      const [bx, by, bw] = bugRect(shooter);
      state.bombs.push({ x: bx + bw / 2 - 2, y: by + 20, vy: 120 + state.wave * 14 });
      state.bombTimer = Math.max(0.35, 1.5 - state.wave * 0.12) + Math.random() * 0.6;
    }

    state.bullets = state.bullets.filter((bullet) => {
      bullet.y -= 380 * dt;
      if (bullet.y < -14) return false;
      for (const bug of f.bugs) {
        if (!bug.alive) continue;
        const [bx, by, bw, bh] = bugRect(bug);
        if (intersect(bullet.x, bullet.y, 4, 12, bx, by, bw, bh)) {
          bug.alive = false;
          state.score += bug.type === 2 ? 30 : bug.type === 1 ? 20 : 10;
          state.flash = 1;
          tone(bug.type === 2 ? 392 : 523.25, 0.1, 'square', bug.type === 2 ? 196 : 261.63);
          return false;
        }
      }
      return true;
    });

    state.bombs = state.bombs.filter((bomb) => {
      bomb.y += bomb.vy * dt;
      if (bomb.y > H) return false;
      if (state.invuln <= 0 && intersect(bomb.x, bomb.y, 4, 10, p.x + 4, SHELF_Y - 22, p.w - 8, 16)) {
        loseLife();
        return false;
      }
      return true;
    });

    for (const bullet of state.bullets) {
      if (state.invuln > 0) break;
      const index = state.bombs.findIndex((bomb) => intersect(bullet.x, bullet.y, 4, 12, bomb.x, bomb.y, 4, 10));
      if (index >= 0) {
        state.bombs.splice(index, 1);
        bullet.y = -14;
        state.score += 5;
        tone(660, 0.06, 'triangle', 990);
      }
    }
    state.bullets = state.bullets.filter((bullet) => bullet.y > -14);

    if (alive === 0) {
      state.score += 100 + state.wave * 25;
      state.wave += 1;
      state.formation = buildFormation(state.wave);
      state.bombs = [];
      state.bombTimer = 1.2;
      hintBadge.textContent = `Wave ${state.wave}. They are getting faster.`;
      tone(523.25, 0.16, 'square', 1046.5);
    }

    if (Math.floor(state.score) > highScore) highScore = Math.floor(state.score);
    updateScoreHud();
  }

  function render() {
    ctx.fillStyle = '#102a30';
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = '#f4efe0';
    for (const star of state.stars) {
      ctx.fillRect(Math.floor(star.x), Math.floor(star.y), star.size, star.size);
    }

    const drift = motion.matches ? 0 : Math.floor((tick * 24) % 60);
    ctx.fillStyle = '#1b3a4a';
    for (let rx = -drift; rx < W + 60; rx += 60) {
      ctx.fillRect(rx, SHELF_Y - 34, 34, 34);
      ctx.fillRect(rx + 40, SHELF_Y - 22, 20, 22);
    }

    ctx.fillStyle = '#235044';
    ctx.fillRect(0, SHELF_Y, W, H - SHELF_Y);
    ctx.fillStyle = '#e8b557';
    ctx.fillRect(0, SHELF_Y, W, 5);
    ctx.fillStyle = '#183a31';
    const tileShift = motion.matches ? 0 : Math.floor((tick * 40) % 32);
    for (let tx = -tileShift; tx < W + 32; tx += 32) {
      ctx.fillRect(tx, SHELF_Y + 14, 16, 6);
    }

    if (mode === 'attract') {
      const bob = motion.matches ? 0 : Math.round(Math.sin(tick * 3) * 5);
      drawShip(W / 2 - 15, SHELF_Y - 22 + bob, false);
      const demo = { x: 120 + Math.round(Math.sin(tick * 0.9) * 40), y: 60, dir: 1 };
      drawFormationDemo(demo);
    } else {
      for (const bug of state.formation.bugs) {
        if (!bug.alive) continue;
        const [bx, by, bw, bh] = bugRect(bug);
        drawBug(Math.floor(bx), Math.floor(by), bw, bh, bug.type);
      }
      ctx.fillStyle = '#ffb84d';
      for (const bullet of state.bullets) ctx.fillRect(Math.floor(bullet.x), Math.floor(bullet.y), 4, 12);
      ctx.fillStyle = '#ff4d6d';
      for (const bomb of state.bombs) {
        ctx.fillRect(Math.floor(bomb.x), Math.floor(bomb.y), 4, 10);
        ctx.fillRect(Math.floor(bomb.x) - 2, Math.floor(bomb.y) + 3, 8, 3);
      }
      drawShip(Math.floor(state.player.x), SHELF_Y - 22, state.invuln > 0 && Math.floor(tick * 12) % 2 === 0);
      for (let life = 0; life < state.lives; life += 1) {
        drawMiniShip(W - 24 - life * 22, 12);
      }
      ctx.fillStyle = '#f4efe0';
      ctx.font = 'bold 12px system-ui';
      ctx.fillText(`WAVE ${state.wave}`, 14, 24);
    }

    if (mode === 'game' && (state.gameOver || state.paused)) {
      ctx.fillStyle = '#0c2523';
      ctx.fillRect(160, 116, 320, 92);
      ctx.strokeStyle = '#e8b557';
      ctx.lineWidth = 4;
      ctx.strokeRect(160, 116, 320, 92);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fff4db';
      ctx.font = 'bold 22px system-ui';
      ctx.fillText(state.gameOver ? 'GAME OVER' : 'PAUSED', 320, 154);
      ctx.font = '16px system-ui';
      ctx.fillText(state.gameOver ? 'Fire or restart to play again' : 'Choose Resume to continue', 320, 182);
      ctx.textAlign = 'start';
    }
  }

  function drawShip(x, y, blink) {
    if (blink) return;
    ctx.fillStyle = '#e9d9b8';
    ctx.fillRect(x + 4, y + 8, 22, 6);
    ctx.fillStyle = '#f0b64e';
    ctx.fillRect(x + 8, y + 4, 14, 6);
    ctx.fillRect(x + 12, y, 6, 6);
    ctx.fillStyle = '#355f82';
    ctx.fillRect(x + 13, y + 1, 4, 3);
    ctx.fillStyle = '#cf6247';
    ctx.fillRect(x, y + 12, 6, 4);
    ctx.fillRect(x + 24, y + 12, 6, 4);
    ctx.fillStyle = '#ffb84d';
    ctx.fillRect(x + 13, y + 14, 4, 5);
  }

  function drawMiniShip(x, y) {
    ctx.fillStyle = '#e9d9b8';
    ctx.fillRect(x + 2, y + 4, 12, 4);
    ctx.fillStyle = '#f0b64e';
    ctx.fillRect(x + 5, y, 6, 5);
  }

  function drawBug(x, y, w, h, type) {
    const body = type === 2 ? '#38e58d' : type === 1 ? '#4fc3f7' : '#ff4d6d';
    ctx.fillStyle = '#0a0c18';
    ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
    ctx.fillStyle = body;
    ctx.fillRect(x, y, w, h - 4);
    ctx.fillStyle = '#0a0c18';
    const step = Math.floor(tick * 4) % 2 === 0 ? 0 : 2;
    ctx.fillRect(x + 4, y + 5, 5, 5);
    ctx.fillRect(x + w - 9, y + 5, 5, 5);
    ctx.fillStyle = body;
    ctx.fillRect(x - 4, y + 6 + step, 4, 3);
    ctx.fillRect(x + w, y + 6 - step, 4, 3);
    ctx.fillStyle = '#f4efe0';
    ctx.fillRect(x + 3, y + h - 4, w - 6, 3);
  }

  function drawFormationDemo(demo) {
    for (let row = 0; row < 2; row += 1) {
      for (let col = 0; col < 5; col += 1) {
        drawBug(demo.x + col * 46, demo.y + row * 34, 26, 22, row === 0 ? 1 : 0);
      }
    }
  }

  function shouldAnimate() {
    if (!active || document.hidden) return false;
    if (mode === 'game') return !state.paused && !state.gameOver;
    return !motion.matches;
  }

  function requestFrame() {
    if (frame || !shouldAnimate()) return;
    frame = requestAnimationFrame((time) => {
      frame = 0;
      if (!shouldAnimate()) return;
      const elapsed = lastTime ? Math.min(0.05, (time - lastTime) / 1000) : 0.016;
      lastTime = time;
      update(elapsed);
      render();
      requestFrame();
    });
  }

  function pause(paused) {
    if (mode !== 'game' || state.gameOver || paused === state.paused) return;
    state.paused = paused;
    pauseBtn.textContent = paused ? 'Resume' : 'Pause';
    pauseBtn.setAttribute('aria-pressed', String(paused));
    hintBadge.textContent = paused ? 'Game paused.' : 'Clear the bugs before they reach the shelf.';
    lastTime = 0;
    if (paused) saveBest();
    render();
    requestFrame();
  }

  function setActive(nextActive) {
    if (active === nextActive) return;
    active = nextActive;
    if (!active) {
      cancelAnimationFrame(frame);
      frame = 0;
      keys.left = false;
      keys.right = false;
      pause(true);
      stopMusic();
      return;
    }
    lastTime = 0;
    updateScoreHud();
    render();
    requestFrame();
  }

  function startGame() {
    if (sfxEnabled) void enableAudio();
    setMode('game');
    canvas.focus();
  }

  if (!ctx) {
    hintBadge.textContent = 'The arcade needs a browser with canvas support.';
    tabPlay.disabled = true;
    sfxBtn.disabled = true;
    musicBtn.disabled = true;
    return () => {};
  }
  tabAttract.addEventListener('click', () => setMode('attract'));
  tabPlay.addEventListener('click', startGame);
  canvas.addEventListener('pointerdown', fire);
  canvas.addEventListener('pointermove', (event) => {
    if (mode !== 'game' || state.gameOver || state.paused) return;
    const rect = canvas.getBoundingClientRect();
    const scale = W / rect.width;
    const target = (event.clientX - rect.left) * scale - state.player.w / 2;
    state.player.x = Math.max(MARGIN, Math.min(W - MARGIN - state.player.w, target));
  });
  canvas.addEventListener('keydown', (event) => {
    const key = event.key.toLowerCase();
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (key === 'arrowleft' || key === 'a') {
      event.preventDefault();
      keys.left = true;
    } else if (key === 'arrowright' || key === 'd') {
      event.preventDefault();
      keys.right = true;
    } else if ([' ', 'arrowup', 'w', 'f'].includes(key) && !event.repeat) {
      event.preventDefault();
      fire();
    } else if (key === 'p' && !event.repeat) {
      event.preventDefault();
      pause(!state.paused);
    }
  });
  canvas.addEventListener('keyup', (event) => {
    const key = event.key.toLowerCase();
    if (key === 'arrowleft' || key === 'a') keys.left = false;
    else if (key === 'arrowright' || key === 'd') keys.right = false;
  });
  fireBtn.addEventListener('click', fire);
  pauseBtn.addEventListener('click', () => pause(!state.paused));
  restartBtn.addEventListener('click', startGame);
  sfxBtn.setAttribute('aria-pressed', String(sfxEnabled));
  sfxBtn.addEventListener('click', async () => {
    if (sfxEnabled) {
      sfxEnabled = false;
      stopMusic();
    } else if (await enableAudio()) {
      sfxEnabled = true;
      tone(520, 0.07, 'square', 780);
    } else {
      announce('This browser could not start audio.');
    }
    writeStorage(SOUND_KEY, sfxEnabled);
    sfxBtn.setAttribute('aria-pressed', String(sfxEnabled));
  });
  musicBtn.addEventListener('click', async () => {
    if (musicTimer !== null) {
      stopMusic();
      return;
    }
    if (!await enableAudio()) {
      announce('This browser could not start audio.');
      return;
    }
    if (!active || musicTimer !== null) return;
    sfxEnabled = true;
    writeStorage(SOUND_KEY, true);
    sfxBtn.setAttribute('aria-pressed', 'true');
    musicBtn.setAttribute('aria-pressed', 'true');
    let step = 0;
    musicTimer = setInterval(() => tone(NOTES[step++ % NOTES.length], 0.13, 'triangle', null, 0.032), 185);
  });
  motion.addEventListener('change', () => { if (active) render(); requestFrame(); });
  document.addEventListener('visibilitychange', () => {
    lastTime = 0;
    if (document.hidden) {
      pause(true);
      stopMusic();
    }
    requestFrame();
  });
  window.addEventListener('pagehide', () => { if (mode === 'game') saveBest(); });
  return setActive;
}
