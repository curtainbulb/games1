const SCORE_KEY = 'canon_vault_hiscore_v1';
const SOUND_KEY = 'canon_vault_sfx_v1';
const NOTES = [261.63, 311.13, 392, 466.16, 523.25, 466.16, 392, 311.13];
const MARCH = [98, 87.31, 82.41, 73.42];

const SCALE = 2;
const INK = '#0a0c18';
const PAPER = '#f4efe0';
const NIGHT = '#102a30';
const AMBER = '#e8b557';
const SHELF_Y = 330;
const MARGIN = 10;
const MAX_BULLETS = 2;

const SQUID = [
  ['...XX...','..XXXX..','.XXXXXX.','XXoXXoXX','XXXXXXXX','..X..X..','.XoXXoX.','X.X..X.X'],
  ['...XX...','..XXXX..','.XXXXXX.','XXoXXoXX','XXXXXXXX','.XoXXoX.','X......X','.X....X.'],
];
const CRAB = [
  ['..X.....X..','...X...X...','..XXXXXXX..','.XXoXXXoXX.','XXXXXXXXXXX','X.XXXXXXX.X','X.X.....X.X','...XX.XX...'],
  ['..X.....X..','X..X...X..X','X.XXXXXXX.X','XXXoXXXoXXX','XXXXXXXXXXX','.XXXXXXXXX.','..X.....X..','.X.......X.'],
];
const OCTO = [
  ['....XXXX....','.XXXXXXXXXX.','XXXXXXXXXXXX','XXoXXXXX..XX','XXXXXXXXXXXX','...XX..XX...','..XXoXXoXX..','XX........XX'],
  ['....XXXX....','.XXXXXXXXXX.','XXXXXXXXXXXX','XXoXXXXX..XX','XXXXXXXXXXXX','..XXX..XXX..','.XX..XX..XX.','..XX....XX..'],
];
const SHIP = ['......X......','.....XXX.....','.....XXX.....','.XXXXXXXXXXX.','XXXXXXXXXXXXX','XXXXXXXXXXXXX','XXX.XXXXX.XXX','XX.........XX'];
const UFO = ['.....XXXXXX.....','...XXXXXXXXXX...','..XXXXXXXXXXX...','.XX.XX.XX.XX.XX.','XXXXXXXXXXXXXXXX','..XXX..XX..XXX..','...X........X...'];

const BUG_TYPES = [
  { frames: OCTO, color: '#ff4d6d', points: 10 },
  { frames: CRAB, color: '#4fc3f7', points: 20 },
  { frames: SQUID, color: '#38e58d', points: 30 },
];

function makeSprite(rows, color) {
  const w = rows[0].length;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = rows.length;
  const g = canvas.getContext('2d');
  for (let y = 0; y < rows.length; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const ch = rows[y][x];
      if (ch === '.') continue;
      g.fillStyle = ch === 'o' ? INK : color;
      g.fillRect(x, y, 1, 1);
    }
  }
  return canvas;
}

function makeSprites() {
  const out = { bugs: [], ship: [], ufo: makeSprite(UFO, AMBER) };
  for (const type of BUG_TYPES) {
    out.bugs.push(type.frames.map((frame) => makeSprite(frame, type.color)));
  }
  for (const flame of [0, 1]) {
    const rows = SHIP.concat(flame ? ['...XX...XX...'] : ['....X....X...']);
    out.ship.push(makeSprite(rows, PAPER));
  }
  return out;
}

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
  const sprites = ctx ? makeSprites() : null;
  const bugW = 11 * SCALE;
  const COLS = 10;
  const GAP_X = 42;
  const GAP_Y = 30;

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
    player: null, formation: null, bullets: [], bombs: [], particles: [], popups: [], bunkers: [],
    fireCooldown: 0, bombTimer: 1.2, invuln: 0, shake: 0, banner: 0,
    marchFrame: 0, marchTimer: 0, ufo: null, ufoTimer: 14,
    stars: Array.from({ length: 54 }, (_, index) => ({
      x: index * 61 % W,
      y: 18 + index * 37 % 220,
      size: index % 3 === 0 ? 3 : 1,
      layer: index % 3,
      speed: 6 + (index % 3) * 9,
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

  function makeBunkers() {
    const bunkers = [];
    const cw = 2;
    const cols = 22;
    const rows = 14;
    for (let index = 0; index < 4; index += 1) {
      const cells = [];
      for (let y = 0; y < rows; y += 1) {
        cells.push(new Array(cols).fill(true));
      }
      for (let y = 0; y < 4; y += 1) {
        for (let x = 0; x < 4 - y; x += 1) {
          cells[y][x] = false;
          cells[y][cols - 1 - x] = false;
        }
      }
      for (let y = rows - 3; y < rows; y += 1) {
        const bite = y - (rows - 3) + 2;
        for (let x = Math.floor(cols / 2) - bite; x < Math.floor(cols / 2) + bite; x += 1) {
          if (x >= 0 && x < cols) cells[y][x] = false;
        }
      }
      bunkers.push({ x: 72 + index * 148, y: SHELF_Y - 76, cols, rows, cw, ch: 2, cells });
    }
    return bunkers;
  }

  function buildFormation(wave) {
    const rows = Math.min(5, 3 + Math.floor(wave / 2));
    const bugs = [];
    for (let row = 0; row < rows; row += 1) {
      for (let col = 0; col < COLS; col += 1) {
        bugs.push({ col, row, type: row === 0 ? 2 : row < 3 ? 1 : 0, alive: true });
      }
    }
    return {
      rows, bugs,
      x: (W - (COLS - 1) * GAP_X - bugW) / 2,
      y: 64,
      dir: 1,
      animFrame: 0,
    };
  }

  function resetGame() {
    state.paused = false;
    state.gameOver = false;
    state.score = 0;
    state.wave = 1;
    state.lives = 3;
    state.player = { x: W / 2 - bugW / 2, w: 13 * SCALE, h: 8 * SCALE, vx: 0 };
    state.formation = buildFormation(1);
    state.bullets = [];
    state.bombs = [];
    state.particles = [];
    state.popups = [];
    state.bunkers = makeBunkers();
    state.fireCooldown = 0;
    state.bombTimer = 1.4;
    state.invuln = 0;
    state.shake = 0;
    state.banner = 1.6;
    state.marchTimer = 0;
    state.ufo = null;
    state.ufoTimer = 12 + Math.random() * 8;
    pauseBtn.textContent = 'Pause';
    pauseBtn.setAttribute('aria-pressed', 'false');
    pauseBtn.disabled = false;
    hintBadge.textContent = 'Hold the line. Clear every wave before it lands.';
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
    const x = p.x + p.w / 2 - 2;
    state.bullets.push({ x, y: SHELF_Y - 34 });
    state.fireCooldown = 0.24;
    burst(x + 2, SHELF_Y - 36, 3, AMBER, 60, 0.12);
    tone(880, 0.07, 'square', 240, 0.04);
  }

  function burst(x, y, count, color, speed, life) {
    if (motion.matches) return;
    for (let index = 0; index < count; index += 1) {
      if (state.particles.length > 220) return;
      const angle = Math.random() * Math.PI * 2;
      const velocity = (0.4 + Math.random() * 0.6) * speed;
      state.particles.push({
        x, y,
        vx: Math.cos(angle) * velocity,
        vy: Math.sin(angle) * velocity,
        life: life * (0.6 + Math.random() * 0.8),
        max: life,
        color,
        size: Math.random() > 0.6 ? 3 : 2,
      });
    }
  }

  function popup(x, y, text) {
    state.popups.push({ x, y, text, life: 0.9 });
  }

  function loseLife() {
    state.lives -= 1;
    state.invuln = 2;
    state.bombs = [];
    state.shake = motion.matches ? 0 : 0.35;
    const p = state.player;
    burst(p.x + p.w / 2, SHELF_Y - 28, 26, PAPER, 150, 0.5);
    burst(p.x + p.w / 2, SHELF_Y - 28, 14, '#ff4d6d', 110, 0.4);
    tone(160, 0.3, 'sawtooth', 42);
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
    return [
      f.x + bug.col * GAP_X,
      f.y + bug.row * GAP_Y,
      bugW,
      8 * SCALE,
    ];
  }

  function aliveCount() {
    let count = 0;
    for (const bug of state.formation.bugs) if (bug.alive) count += 1;
    return count;
  }

  function erodeBunkers(rect, radius) {
    for (const bunker of state.bunkers) {
      if (!intersect(...rect, bunker.x, bunker.y, bunker.cols * bunker.cw, bunker.rows * bunker.ch)) continue;
      const [rx, ry, rw, rh] = rect;
      const cx = Math.floor((rx + rw / 2 - bunker.x) / bunker.cw);
      const cy = Math.floor((ry + rh / 2 - bunker.y) / bunker.ch);
      for (let dy = -radius; dy <= radius; dy += 1) {
        for (let dx = -radius; dx <= radius; dx += 1) {
          if (dx * dx + dy * dy > radius * radius + 1) continue;
          const x = cx + dx;
          const y = cy + dy;
          if (y >= 0 && y < bunker.rows && x >= 0 && x < bunker.cols) bunker.cells[y][x] = false;
        }
      }
    }
  }

  function update(dt) {
    tick += dt;
    if (!motion.matches) {
      for (const star of state.stars) {
        star.x -= star.speed * dt;
        if (star.x < -4) star.x = W + 2;
      }
    }

    state.particles = state.particles.filter((particle) => {
      particle.life -= dt;
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.vy += 60 * dt;
      return particle.life > 0;
    });
    state.popups = state.popups.filter((item) => {
      item.life -= dt;
      item.y -= 26 * dt;
      return item.life > 0;
    });
    state.shake = Math.max(0, state.shake - dt);
    state.banner = Math.max(0, state.banner - dt);

    if (mode !== 'game' || state.gameOver || state.paused) return;

    const p = state.player;
    const drift = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
    p.vx += drift * 1900 * dt;
    p.vx *= 0.86 ** (dt * 60);
    p.vx = Math.max(-260, Math.min(260, p.vx));
    p.x = Math.max(MARGIN, Math.min(W - MARGIN - p.w, p.x + p.vx * dt));
    state.fireCooldown = Math.max(0, state.fireCooldown - dt);
    state.invuln = Math.max(0, state.invuln - dt);

    const f = state.formation;
    const total = f.bugs.length;
    const alive = aliveCount();
    const speed = 20 + state.wave * 7 + (1 - alive / total) * 95;
    f.x += f.dir * speed * dt;
    f.animFrame = Math.floor(tick * (2 + speed / 40)) % 2;
    let min = Number.POSITIVE_INFINITY;
    let max = Number.NEGATIVE_INFINITY;
    let bottom = 0;
    for (const bug of f.bugs) {
      if (!bug.alive) continue;
      const [bx, by, bw, bh] = bugRect(bug);
      min = Math.min(min, bx);
      max = Math.max(max, bx + bw);
      bottom = Math.max(bottom, by + bh);
      if (state.invuln <= 0 && intersect(bx, by, bw, bh, p.x, SHELF_Y - 30, p.w, 24)) {
        loseLife();
        bug.alive = false;
        state.score += 5;
      }
      erodeBunkers([bx, by, bw, bh], 3);
    }
    if ((f.dir > 0 && max > W - MARGIN) || (f.dir < 0 && min < MARGIN)) {
      f.dir *= -1;
      f.y += 14;
    }
    if (f.animFrame !== state.marchFrame) {
      state.marchFrame = f.animFrame;
      tone(MARCH[(state.wave + f.animFrame) % MARCH.length], 0.09, 'square', null, 0.035);
    }
    if (bottom >= SHELF_Y - 42) {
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
      state.bombs.push({ x: bx + bw / 2 - 2, y: by + 16, vy: 110 + state.wave * 13 });
      state.bombTimer = Math.max(0.32, 1.4 - state.wave * 0.11) + Math.random() * 0.55;
    }

    state.ufoTimer -= dt;
    if (!state.ufo && state.ufoTimer <= 0) {
      const fromLeft = Math.random() > 0.5;
      state.ufo = { x: fromLeft ? -34 : W + 2, dir: fromLeft ? 1 : -1 };
      state.ufoTimer = 16 + Math.random() * 10;
    }
    if (state.ufo) {
      state.ufo.x += state.ufo.dir * 96 * dt;
      if (Math.floor(tick * 6) % 2 === 0) tone(620, 0.08, 'triangle', 760, 0.02);
      if (state.ufo.x < -40 || state.ufo.x > W + 40) state.ufo = null;
    }

    state.bullets = state.bullets.filter((bullet) => {
      bullet.y -= 430 * dt;
      if (bullet.y < -14) return false;
      if (bunkerHit(bullet, 14)) return false;
      if (state.ufo && intersect(bullet.x, bullet.y, 4, 12, state.ufo.x, 40, 32, 14)) {
        state.score += 150;
        popup(state.ufo.x + 16, 54, '+150');
        burst(state.ufo.x + 16, 47, 18, AMBER, 130, 0.45);
        state.ufo = null;
        tone(1046.5, 0.2, 'square', 523.25);
        return false;
      }
      for (const bug of f.bugs) {
        if (!bug.alive) continue;
        const [bx, by, bw, bh] = bugRect(bug);
        if (intersect(bullet.x, bullet.y, 4, 12, bx, by, bw, bh)) {
          bug.alive = false;
          const points = BUG_TYPES[bug.type].points;
          state.score += points;
          popup(bx + bw / 2, by, `+${points}`);
          burst(bx + bw / 2, by + 8, 12, BUG_TYPES[bug.type].color, 120, 0.4);
          tone(bug.type === 2 ? 392 : 523.25, 0.1, 'square', bug.type === 2 ? 196 : 261.63);
          return false;
        }
      }
      return true;
    });

    state.bombs = state.bombs.filter((bomb) => {
      bomb.y += bomb.vy * dt;
      if (bomb.y > H) return false;
      if (bunkerHit(bomb, 10)) return false;
      if (state.invuln <= 0 && intersect(bomb.x, bomb.y, 4, 10, p.x + 3, SHELF_Y - 26, p.w - 6, 20)) {
        loseLife();
        return false;
      }
      return true;
    });

    if (alive === 0) {
      const bonus = 100 + state.wave * 25;
      state.score += bonus;
      popup(W / 2, 120, `WAVE CLEAR +${bonus}`);
      state.wave += 1;
      state.formation = buildFormation(state.wave);
      state.bombs = [];
      state.bombTimer = 1.2;
      state.banner = 1.6;
      hintBadge.textContent = `Wave ${state.wave}. They are getting faster.`;
      tone(523.25, 0.16, 'square', 1046.5);
    }

    if (Math.floor(state.score) > highScore) highScore = Math.floor(state.score);
    updateScoreHud();
  }

  function bunkerHit(shot, radius) {
    for (const bunker of state.bunkers) {
      if (!intersect(shot.x, shot.y, 4, 12, bunker.x, bunker.y, bunker.cols * bunker.cw, bunker.rows * bunker.ch)) continue;
      const cx = Math.floor((shot.x + 2 - bunker.x) / bunker.cw);
      const cy = Math.floor((shot.y - bunker.y) / bunker.ch);
      for (let dy = -1; dy <= 1; dy += 1) {
        for (let dx = -2; dx <= 2; dx += 1) {
          const x = cx + dx;
          const y = cy + dy;
          if (y >= 0 && y < bunker.rows && x >= 0 && x < bunker.cols && bunker.cells[y][x]) {
            erodeBunkers([shot.x - radius, shot.y - 4, 4 + radius * 2, 12], 2);
            burst(shot.x + 2, shot.y, 4, '#2f8f6b', 70, 0.25);
            return true;
          }
        }
      }
    }
    return false;
  }

  function drawSprite(sprite, x, y) {
    ctx.drawImage(sprite, Math.round(x), Math.round(y), sprite.width * SCALE, sprite.height * SCALE);
  }

  function render() {
    const shakeX = state.shake > 0 ? Math.round((Math.random() - 0.5) * state.shake * 16) : 0;
    const shakeY = state.shake > 0 ? Math.round((Math.random() - 0.5) * state.shake * 10) : 0;
    ctx.save();
    ctx.translate(shakeX, shakeY);
    ctx.fillStyle = NIGHT;
    ctx.fillRect(-8, -8, W + 16, H + 16);

    ctx.fillStyle = PAPER;
    for (const star of state.stars) {
      ctx.globalAlpha = 0.35 + star.layer * 0.3;
      ctx.fillRect(Math.round(star.x), Math.round(star.y), star.size, star.size);
    }
    ctx.globalAlpha = 1;

    const drift = motion.matches ? 0 : Math.floor((tick * 18) % 64);
    ctx.fillStyle = '#1b3a4a';
    for (let rx = -drift; rx < W + 64; rx += 64) {
      ctx.fillRect(rx, SHELF_Y - 30, 36, 30);
      ctx.fillRect(rx + 44, SHELF_Y - 18, 20, 18);
    }
    ctx.fillStyle = '#235044';
    ctx.fillRect(0, SHELF_Y, W, H - SHELF_Y);
    ctx.fillStyle = AMBER;
    ctx.fillRect(0, SHELF_Y, W, 4);
    ctx.fillStyle = '#183a31';
    const tiles = motion.matches ? 0 : Math.floor((tick * 36) % 32);
    for (let tx = -tiles; tx < W + 32; tx += 32) ctx.fillRect(tx, SHELF_Y + 12, 16, 6);

    for (const bunker of state.bunkers ?? []) {
      ctx.fillStyle = '#2f8f6b';
      for (let y = 0; y < bunker.rows; y += 1) {
        for (let x = 0; x < bunker.cols; x += 1) {
          if (bunker.cells[y][x]) ctx.fillRect(bunker.x + x * bunker.cw, bunker.y + y * bunker.ch, bunker.cw, bunker.ch);
        }
      }
    }

    if (mode === 'attract') {
      renderAttract();
    } else {
      if (state.ufo) drawSprite(sprites.ufo, state.ufo.x, 40);
      for (const bug of state.formation.bugs) {
        if (!bug.alive) continue;
        const [bx, by] = bugRect(bug);
        drawSprite(sprites.bugs[bug.type][state.formation.animFrame], bx, by);
      }
      ctx.fillStyle = AMBER;
      for (const bullet of state.bullets) ctx.fillRect(Math.round(bullet.x), Math.round(bullet.y), 4, 12);
      ctx.fillStyle = '#ff4d6d';
      for (const bomb of state.bombs) {
        ctx.fillRect(Math.round(bomb.x), Math.round(bomb.y), 4, 10);
        ctx.fillRect(Math.round(bomb.x) - 2, Math.round(bomb.y) + 3, 8, 2);
      }
      for (const particle of state.particles) {
        ctx.fillStyle = particle.color;
        ctx.globalAlpha = Math.min(1, particle.life / particle.max);
        ctx.fillRect(Math.round(particle.x), Math.round(particle.y), particle.size, particle.size);
      }
      ctx.globalAlpha = 1;
      if (!(state.invuln > 0 && Math.floor(tick * 12) % 2 === 0)) {
        drawSprite(sprites.ship[Math.floor(tick * 10) % 2], state.player.x, SHELF_Y - 26);
      }
      for (const item of state.popups) {
        ctx.globalAlpha = Math.min(1, item.life / 0.9);
        ctx.fillStyle = PAPER;
        ctx.font = 'bold 13px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(item.text, Math.round(item.x), Math.round(item.y));
        ctx.textAlign = 'start';
        ctx.globalAlpha = 1;
      }
      ctx.fillStyle = PAPER;
      ctx.font = 'bold 12px monospace';
      ctx.fillText(`SCORE ${String(Math.floor(state.score)).padStart(4, '0')}`, 14, 24);
      ctx.fillText(`WAVE ${state.wave}`, 14, 42);
      for (let life = 0; life < state.lives; life += 1) {
        drawSprite(sprites.ship[0], W - 40 - life * 32, 8);
      }
      if (state.banner > 0 && !state.gameOver) {
        ctx.fillStyle = 'rgba(10, 12, 24, 0.72)';
        ctx.fillRect(0, 140, W, 56);
        ctx.fillStyle = AMBER;
        ctx.font = 'bold 24px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(`WAVE ${state.wave}`, W / 2, 176);
        ctx.textAlign = 'start';
      }
    }

    if (mode === 'game' && (state.gameOver || state.paused)) {
      ctx.fillStyle = '#0c2523';
      ctx.fillRect(150, 118, 340, 96);
      ctx.strokeStyle = AMBER;
      ctx.lineWidth = 4;
      ctx.strokeRect(150, 118, 340, 96);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fff4db';
      ctx.font = 'bold 24px monospace';
      ctx.fillText(state.gameOver ? 'GAME OVER' : 'PAUSED', W / 2, 158);
      ctx.font = '14px monospace';
      ctx.fillText(state.gameOver ? `Score ${Math.floor(state.score)} \u00b7 Best ${highScore}` : 'Choose Resume to continue', W / 2, 186);
      if (state.gameOver) ctx.fillText('Fire or restart to play again', W / 2, 204);
      ctx.textAlign = 'start';
    }
    ctx.restore();
  }

  function renderAttract() {
    ctx.fillStyle = PAPER;
    ctx.font = 'bold 30px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('BACKLOG', W / 2, 92);
    ctx.fillStyle = AMBER;
    ctx.fillText('INVADERS', W / 2, 126);
    ctx.textAlign = 'start';
    const table = [[2, '= 30 PTS'], [1, '= 20 PTS'], [0, '= 10 PTS']];
    table.forEach(([type, label], index) => {
      const y = 168 + index * 34;
      drawSprite(sprites.bugs[type][Math.floor(tick * 2 + index) % 2], W / 2 - 60, y);
      ctx.fillStyle = PAPER;
      ctx.font = 'bold 13px monospace';
      ctx.fillText(label, W / 2 - 12, y + 14);
    });
    if (motion.matches || Math.floor(tick * 1.6) % 2 === 0) {
      ctx.fillStyle = PAPER;
      ctx.font = 'bold 15px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('CHOOSE PLAY TO START', W / 2, 306);
      ctx.textAlign = 'start';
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
    hintBadge.textContent = paused ? 'Game paused.' : 'Hold the line. Clear every wave before it lands.';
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
  ctx.imageSmoothingEnabled = false;
  tabAttract.addEventListener('click', () => setMode('attract'));
  tabPlay.addEventListener('click', startGame);
  canvas.addEventListener('pointerdown', fire);
  canvas.addEventListener('pointermove', (event) => {
    if (mode !== 'game' || state.gameOver || state.paused) return;
    const rect = canvas.getBoundingClientRect();
    const target = (event.clientX - rect.left) * (W / rect.width) - state.player.w / 2;
    state.player.vx = 0;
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
