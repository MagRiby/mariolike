// Super Emerald World — SNES 16-bit Mario-style Platformer Engine
(() => {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;

  const W = canvas.width;   // 800
  const H = canvas.height;  // 450
  const T = 32;             // Tile size (32px)

  // UI elements
  const overlayStart = document.getElementById('overlay-start');
  const overlayLoading = document.getElementById('overlay-loading');
  const btnPlay = document.getElementById('btn-play');
  const btnMute = document.getElementById('btn-mute');
  const btnRestart = document.getElementById('btn-restart');

  // Input state
  const keys = {};
  let jumpJustPressed = false;

  window.addEventListener('keydown', (e) => {
    const code = e.code;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
      e.preventDefault();
    }
    if (!keys[code] && (code === 'Space' || code === 'KeyZ' || code === 'ArrowUp' || code === 'KeyW')) {
      jumpJustPressed = true;
    }
    keys[code] = true;

    if (code === 'KeyM') toggleMute();
    if (code === 'KeyR' && game.state !== 'title') startGame();
    if (code === 'Enter') {
      if (game.state === 'title') startGame();
      else if (game.state === 'clear' || game.state === 'gameover') startGame();
    }
  });

  window.addEventListener('keyup', (e) => {
    keys[e.code] = false;
  });

  function toggleMute() {
    const muted = window.retroAudio.toggleMute();
    btnMute.textContent = muted ? '🔇 SOUND: OFF' : '🔊 SOUND: ON';
  }

  btnMute.addEventListener('click', toggleMute);
  btnRestart.addEventListener('click', () => {
    if (window.spriteManager.ready) startGame();
  });
  btnPlay.addEventListener('click', () => {
    if (window.spriteManager.ready) startGame();
  });

  // Solid tile check
  function isSolidChar(ch) {
    return ch === 'G' || ch === 'D' || ch === '?' || ch === 'M' ||
           ch === 'B' || ch === 'U' || ch === '[' || ch === ']' ||
           ch === '{' || ch === '}';
  }

  // Game State
  const game = {
    state: 'title', // 'title' | 'playing' | 'dying' | 'clear' | 'gameover'
    score: 0,
    coins: 0,
    lives: 3,
    time: 300,
    timeAccum: 0,
    tick: 0,
    cameraX: 0,
    grid: [],
    blockBumps: {},   // "x,y" -> { offset, vel }
    enemies: [],
    items: [],
    floatingCoins: [],
    particles: [],
    popups: [],
    goal: null,
    clearTimer: 0,
    deathTimer: 0,
    player: null
  };

  function createPlayer(x, y) {
    return {
      x,
      y,
      w: 22,
      h: 30,
      vx: 0,
      vy: 0,
      facing: 1,       // 1 right, -1 left
      onGround: false,
      big: false,
      invuln: 0,       // invulnerability frames after shrinking
      growTimer: 0,    // power-up growth animation frames
      coyote: 0,
      jumpBuf: 0,
      runCycle: 0,
      skidding: false,
      stompCombo: 0,
      dead: false
    };
  }

  function loadLevel(keepStats = false) {
    const lvl = window.LEVEL_1_1;
    game.grid = lvl.grid.map((row) => [...row]);
    game.blockBumps = {};
    game.enemies = [];
    game.items = [];
    game.floatingCoins = [];
    game.particles = [];
    game.popups = [];
    game.time = 300;
    game.timeAccum = 0;
    game.clearTimer = 0;
    game.deathTimer = 0;
    game.cameraX = 0;

    if (!keepStats) {
      game.score = 0;
      game.coins = 0;
      game.lives = 3;
    }

    let startX = 3 * T;
    let startY = 11 * T;

    for (let r = 0; r < lvl.rows; r++) {
      for (let c = 0; c < lvl.cols; c++) {
        const ch = game.grid[r][c];
        if (ch === 'P') {
          startX = c * T + 5;
          startY = r * T;
          game.grid[r][c] = '.';
        } else if (ch === 'C') {
          game.floatingCoins.push({
            x: c * T + 6,
            y: r * T + 4,
            w: 20,
            h: 24,
            collected: false,
            phase: c * 0.45
          });
          game.grid[r][c] = '.';
        } else if (ch === 'g') {
          game.enemies.push({
            type: 'goomba',
            x: c * T + 2,
            y: r * T + 2,
            w: 28,
            h: 30,
            vx: -62,
            vy: 0,
            facing: -1,
            state: 'walk', // 'walk' | 'squished' | 'flipped'
            timer: 0,
            anim: 0,
            active: false
          });
          game.grid[r][c] = '.';
        } else if (ch === 'k') {
          game.enemies.push({
            type: 'koopa',
            x: c * T + 2,
            y: r * T - 6,
            w: 28,
            h: 38,
            vx: -58,
            vy: 0,
            facing: -1,
            state: 'walk', // 'walk' | 'shell' | 'slide' | 'flipped'
            timer: 0,
            anim: 0,
            active: false,
            kickCombo: 0
          });
          game.grid[r][c] = '.';
        } else if (ch === 'F') {
          game.goal = {
            x: c * T,
            topY: 4 * T,
            bottomY: 12 * T,
            ribbonY: 7 * T,
            ribbonDir: -1,
            triggered: false,
            ribbonCut: false
          };
          game.grid[r][c] = '.';
        }
      }
    }

    game.player = createPlayer(startX, startY);
  }

  function startGame() {
    overlayStart.classList.remove('visible');
    loadLevel(false);
    game.state = 'playing';
    window.retroAudio.init();
    window.retroAudio.bgmStep = 0;
    window.retroAudio.startBGM();
  }

  function respawnAfterDeath() {
    if (game.lives > 0) {
      loadLevel(true);
      game.state = 'playing';
      window.retroAudio.bgmStep = 0;
      window.retroAudio.startBGM();
    } else {
      game.state = 'gameover';
    }
  }

  // Helpers
  function addPopup(x, y, text, color = '#fff') {
    game.popups.push({ x, y, text, color, vy: -52, life: 0.85, maxLife: 0.85 });
  }

  function spawnSparkles(x, y, count = 7, colors = ['#fde047', '#fff', '#fb923c']) {
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + Math.random() * 0.5;
      const spd = 45 + Math.random() * 90;
      game.particles.push({
        x, y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 35,
        size: 3 + Math.random() * 3,
        color: colors[i % colors.length],
        life: 0.45 + Math.random() * 0.25,
        maxLife: 0.7,
        gravity: 260
      });
    }
  }

  function spawnBrickShards(tx, ty) {
    const cx = tx * T + T / 2;
    const cy = ty * T + T / 2;
    const dirs = [
      { vx: -95, vy: -290 },
      { vx: 95, vy: -290 },
      { vx: -65, vy: -195 },
      { vx: 65, vy: -195 }
    ];
    for (const d of dirs) {
      game.particles.push({
        x: cx,
        y: cy,
        vx: d.vx,
        vy: d.vy,
        size: 10,
        color: '#b45309',
        border: '#451a03',
        life: 0.9,
        maxLife: 0.9,
        gravity: 880,
        spin: (Math.random() > 0.5 ? 1 : -1) * 12,
        angle: 0
      });
    }
  }

  function spawnDust(x, y) {
    game.particles.push({
      x: x + (Math.random() - 0.5) * 8,
      y: y - 2,
      vx: (Math.random() - 0.5) * 35,
      vy: -20 - Math.random() * 25,
      size: 5 + Math.random() * 3,
      color: 'rgba(255,255,255,0.85)',
      life: 0.28,
      maxLife: 0.28,
      gravity: -20
    });
  }

  function getTile(tx, ty) {
    if (ty < 0) return '.';
    if (ty >= game.grid.length || tx < 0 || tx >= game.grid[0].length) return '.';
    return game.grid[ty][tx];
  }

  function aabb(a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  }

  function hitBlockFromBelow(tx, ty) {
    const ch = getTile(tx, ty);
    if (!isSolidChar(ch)) return;

    const key = `${tx},${ty}`;

    // Pop any enemies standing right on top of this block!
    const blockTopBox = { x: tx * T - 2, y: ty * T - 10, w: T + 4, h: 12 };
    for (const e of game.enemies) {
      if (e.state !== 'flipped' && e.state !== 'squished' && aabb(blockTopBox, e)) {
        e.state = 'flipped';
        e.vy = -260;
        e.vx = (e.x < tx * T ? -1 : 1) * 70;
        game.score += 200;
        addPopup(e.x, e.y, '200', '#fde047');
        window.retroAudio.stomp(1);
      }
    }

    if (ch === '?' || ch === 'M') {
      game.grid[ty][tx] = 'U';
      game.blockBumps[key] = { offset: -9, vel: 0 };

      if (ch === '?') {
        game.coins++;
        game.score += 200;
        window.retroAudio.coin();
        addPopup(tx * T + 6, ty * T - 14, '200', '#fde047');
        spawnSparkles(tx * T + T / 2, ty * T - 10, 6);
        // Pop-up coin visual particle
        game.particles.push({
          type: 'coinPop',
          x: tx * T + 6,
          y: ty * T - 16,
          vx: 0,
          vy: -260,
          life: 0.45,
          maxLife: 0.45,
          gravity: 820
        });
      } else if (ch === 'M') {
        window.retroAudio.powerupAppear();
        game.items.push({
          type: 'mushroom',
          x: tx * T + 2,
          y: ty * T - 4,
          targetY: (ty - 1) * T + 2,
          w: 28,
          h: 28,
          vx: 76,
          vy: 0,
          emerging: true
        });
      }
    } else if (ch === 'B') {
      if (game.player.big) {
        game.grid[ty][tx] = '.';
        game.score += 50;
        window.retroAudio.brickBreak();
        spawnBrickShards(tx, ty);
      } else {
        game.blockBumps[key] = { offset: -7, vel: 0 };
        window.retroAudio.bump();
      }
    } else {
      window.retroAudio.bump();
    }
  }

  // Tile collision resolution (axis-separated)
  function moveWithTiles(ent, dt, onHitHead = null, onHitWall = null) {
    // Horizontal
    ent.x += ent.vx * dt;
    const topTile = Math.floor((ent.y + 2) / T);
    const botTile = Math.floor((ent.y + ent.h - 2) / T);

    if (ent.vx > 0) {
      const rightTile = Math.floor((ent.x + ent.w) / T);
      for (let ty = topTile; ty <= botTile; ty++) {
        if (isSolidChar(getTile(rightTile, ty))) {
          ent.x = rightTile * T - ent.w - 0.01;
          if (onHitWall) onHitWall(1, rightTile, ty);
          else ent.vx = 0;
          break;
        }
      }
    } else if (ent.vx < 0) {
      const leftTile = Math.floor(ent.x / T);
      for (let ty = topTile; ty <= botTile; ty++) {
        if (isSolidChar(getTile(leftTile, ty))) {
          ent.x = (leftTile + 1) * T + 0.01;
          if (onHitWall) onHitWall(-1, leftTile, ty);
          else ent.vx = 0;
          break;
        }
      }
    }

    // Vertical
    ent.y += ent.vy * dt;
    ent.onGround = false;
    const leftT = Math.floor((ent.x + 2) / T);
    const rightT = Math.floor((ent.x + ent.w - 2) / T);

    if (ent.vy >= 0) {
      const footTile = Math.floor((ent.y + ent.h) / T);
      for (let tx = leftT; tx <= rightT; tx++) {
        if (isSolidChar(getTile(tx, footTile))) {
          ent.y = footTile * T - ent.h;
          ent.vy = 0;
          ent.onGround = true;
          break;
        }
      }
    } else if (ent.vy < 0) {
      const headTile = Math.floor(ent.y / T);
      // Pick the center-most solid tile above head
      const centerTx = Math.floor((ent.x + ent.w / 2) / T);
      let hitTx = null;
      if (isSolidChar(getTile(centerTx, headTile))) {
        hitTx = centerTx;
      } else {
        for (let tx = leftT; tx <= rightT; tx++) {
          if (isSolidChar(getTile(tx, headTile))) {
            hitTx = tx;
            break;
          }
        }
      }
      if (hitTx !== null) {
        ent.y = (headTile + 1) * T + 0.01;
        ent.vy = 0;
        if (onHitHead) onHitHead(hitTx, headTile);
      }
    }
  }

  function hurtPlayer() {
    const p = game.player;
    if (p.invuln > 0 || p.dead) return;

    if (p.big) {
      // Shrink back to Small Mario with invulnerability frames
      p.big = false;
      p.y += 14;
      p.h = 30;
      p.invuln = 1.8;
      window.retroAudio.shrink();
      spawnSparkles(p.x + p.w / 2, p.y + p.h / 2, 8, ['#fff', '#f87171', '#fde047']);
    } else {
      killPlayer();
    }
  }

  function killPlayer() {
    const p = game.player;
    if (p.dead) return;
    p.dead = true;
    p.vx = 0;
    p.vy = -420;
    game.lives--;
    game.state = 'dying';
    game.deathTimer = 2.1;
    window.retroAudio.die();
  }

  function update(dt) {
    game.tick++;

    // Update block bumps
    for (const key in game.blockBumps) {
      const b = game.blockBumps[key];
      b.offset += 55 * dt;
      if (b.offset >= 0) delete game.blockBumps[key];
    }

    // Update particles
    for (let i = game.particles.length - 1; i >= 0; i--) {
      const pt = game.particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += (pt.gravity || 0) * dt;
      if (pt.spin) pt.angle += pt.spin * dt;
      pt.life -= dt;
      if (pt.life <= 0) game.particles.splice(i, 1);
    }

    // Update score popups
    for (let i = game.popups.length - 1; i >= 0; i--) {
      const pop = game.popups[i];
      pop.y += pop.vy * dt;
      pop.life -= dt;
      if (pop.life <= 0) game.popups.splice(i, 1);
    }

    if (game.state === 'dying') {
      const p = game.player;
      game.deathTimer -= dt;
      if (game.deathTimer < 1.85) {
        p.vy += 1050 * dt;
        p.y += p.vy * dt;
      }
      if (game.deathTimer <= 0) {
        respawnAfterDeath();
      }
      jumpJustPressed = false;
      return;
    }

    if (game.state === 'clear') {
      const p = game.player;
      game.clearTimer += dt;
      // Walk proudly past the goal gate
      p.facing = 1;
      if (p.x < game.goal.x + 150) {
        p.vx = 95;
        p.vy += 1250 * dt;
        moveWithTiles(p, dt);
        p.runCycle += dt * 9;
      } else {
        p.vx = 0;
      }
      // Periodic celebratory fireworks
      if (game.clearTimer < 4.5 && Math.random() < 0.08) {
        const fx = game.cameraX + 140 + Math.random() * (W - 280);
        const fy = 60 + Math.random() * 160;
        spawnSparkles(fx, fy, 12, ['#fde047', '#f43f5e', '#38bdf8', '#4ade80', '#fff']);
      }
      // Tally remaining time bonus
      if (game.time > 0 && game.clearTimer > 0.7) {
        const take = Math.min(game.time, 3);
        game.time -= take;
        game.score += take * 50;
      }
      jumpJustPressed = false;
      return;
    }

    if (game.state !== 'playing') {
      jumpJustPressed = false;
      return;
    }

    // Countdown level timer
    game.timeAccum += dt;
    if (game.timeAccum >= 1) {
      game.timeAccum -= 1;
      game.time = Math.max(0, game.time - 1);
      if (game.time === 0) killPlayer();
    }

    const p = game.player;
    if (p.invuln > 0) p.invuln = Math.max(0, p.invuln - dt);
    if (p.growTimer > 0) {
      p.growTimer = Math.max(0, p.growTimer - dt);
      jumpJustPressed = false;
      return; // classic brief freeze-frame during power-up grow!
    }

    // --- PLAYER CONTROLS & SNES MARIO PHYSICS ---
    const moveLeft = keys['ArrowLeft'] || keys['KeyA'];
    const moveRight = keys['ArrowRight'] || keys['KeyD'];
    const sprint = keys['ShiftLeft'] || keys['ShiftRight'] || keys['KeyX'];
    const jumpHeld = keys['Space'] || keys['KeyZ'] || keys['ArrowUp'] || keys['KeyW'];

    const maxSpeed = sprint ? 275 : 195;
    const accel = p.onGround ? (sprint ? 1050 : 820) : 560;
    const friction = p.onGround ? 920 : 120;

    p.skidding = false;

    if (moveRight && !moveLeft) {
      p.facing = 1;
      if (p.vx < -40 && p.onGround) {
        p.skidding = true;
        p.vx += accel * 1.9 * dt;
        if (game.tick % 4 === 0) spawnDust(p.x + p.w / 2, p.y + p.h);
      } else {
        p.vx = Math.min(maxSpeed, p.vx + accel * dt);
      }
    } else if (moveLeft && !moveRight) {
      p.facing = -1;
      if (p.vx > 40 && p.onGround) {
        p.skidding = true;
        p.vx -= accel * 1.9 * dt;
        if (game.tick % 4 === 0) spawnDust(p.x + p.w / 2, p.y + p.h);
      } else {
        p.vx = Math.max(-maxSpeed, p.vx - accel * dt);
      }
    } else {
      // Natural deceleration
      if (Math.abs(p.vx) <= friction * dt) {
        p.vx = 0;
      } else {
        p.vx -= Math.sign(p.vx) * friction * dt;
      }
    }

    // Coyote time & jump buffer
    if (p.onGround) {
      p.coyote = 0.085;
      p.stompCombo = 0;
    } else {
      p.coyote = Math.max(0, p.coyote - dt);
    }

    if (jumpJustPressed) {
      p.jumpBuf = 0.11;
    } else {
      p.jumpBuf = Math.max(0, p.jumpBuf - dt);
    }

    if (p.jumpBuf > 0 && p.coyote > 0) {
      // Faster horizontal run = slightly higher jump (classic Mario mechanic!)
      const speedBonus = Math.abs(p.vx) * 0.2;
      p.vy = -(475 + speedBonus);
      p.onGround = false;
      p.coyote = 0;
      p.jumpBuf = 0;
      window.retroAudio.jump(p.big);
      spawnDust(p.x + p.w / 2, p.y + p.h);
    }

    // Variable jump height (release jump early -> stronger gravity)
    const gravity = (!jumpHeld && p.vy < -120) ? 1950 : 1220;
    p.vy = Math.min(640, p.vy + gravity * dt);

    moveWithTiles(p, dt, (tx, ty) => hitBlockFromBelow(tx, ty));

    // Clamp to left world edge
    if (p.x < 0) {
      p.x = 0;
      p.vx = 0;
    }
    const maxWorldX = game.grid[0].length * T - p.w;
    if (p.x > maxWorldX) {
      p.x = maxWorldX;
      p.vx = 0;
    }

    // Run cycle animation speed proportional to velocity
    if (p.onGround && Math.abs(p.vx) > 15 && !p.skidding) {
      p.runCycle += dt * (6 + Math.abs(p.vx) * 0.045);
    } else if (Math.abs(p.vx) <= 15) {
      p.runCycle = 0;
    }

    // Fall into pit
    if (p.y > H + 40) {
      killPlayer();
      jumpJustPressed = false;
      return;
    }

    // --- CAMERA FOLLOW (Smooth SNES look-ahead) ---
    const targetCam = p.x - W * 0.36;
    const maxCam = game.grid[0].length * T - W;
    const clampedTarget = Math.max(0, Math.min(maxCam, targetCam));
    game.cameraX += (clampedTarget - game.cameraX) * Math.min(1, dt * 8.5);

    // --- FLOATING COINS ---
    for (const c of game.floatingCoins) {
      if (c.collected) continue;
      if (aabb(p, c)) {
        c.collected = true;
        game.coins++;
        game.score += 100;
        window.retroAudio.coin();
        spawnSparkles(c.x + c.w / 2, c.y + c.h / 2, 6);
        addPopup(c.x, c.y - 6, '100', '#fde047');
      }
    }

    // --- POWER-UP ITEMS (Super Mushroom) ---
    for (let i = game.items.length - 1; i >= 0; i--) {
      const it = game.items[i];
      if (it.emerging) {
        it.y -= 48 * dt;
        if (it.y <= it.targetY) {
          it.y = it.targetY;
          it.emerging = false;
        }
      } else {
        it.vy = Math.min(540, it.vy + 1150 * dt);
        moveWithTiles(it, dt, null, (dir) => {
          it.vx = -dir * Math.abs(it.vx);
        });
      }

      if (aabb(p, it)) {
        game.items.splice(i, 1);
        game.score += 1000;
        window.retroAudio.powerupCollect();
        addPopup(p.x, p.y - 14, '1000', '#4ade80');
        spawnSparkles(p.x + p.w / 2, p.y + p.h / 2, 12, ['#4ade80', '#fde047', '#fff']);
        if (!p.big) {
          p.big = true;
          p.y -= 14;
          p.h = 44;
          p.growTimer = 0.55;
        }
      } else if (it.y > H + 60) {
        game.items.splice(i, 1);
      }
    }

    // --- ENEMIES (Goombas & Koopa Troopas + Kickable Shells!) ---
    for (let i = game.enemies.length - 1; i >= 0; i--) {
      const e = game.enemies[i];

      // Activate when close to camera
      if (!e.active) {
        if (e.x < game.cameraX + W + 90) e.active = true;
        else continue;
      }

      if (e.state === 'squished') {
        e.timer -= dt;
        if (e.timer <= 0) game.enemies.splice(i, 1);
        continue;
      }

      if (e.state === 'flipped') {
        e.x += e.vx * dt;
        e.vy += 1100 * dt;
        e.y += e.vy * dt;
        if (e.y > H + 80) game.enemies.splice(i, 1);
        continue;
      }

      e.anim += dt * (e.state === 'slide' ? 16 : 6.5);
      e.vy = Math.min(580, e.vy + 1200 * dt);

      moveWithTiles(e, dt, null, (dir) => {
        e.vx = -dir * Math.abs(e.vx);
        e.facing = Math.sign(e.vx) || e.facing;
        if (e.state === 'slide') window.retroAudio.bump();
      });

      if (e.y > H + 80) {
        game.enemies.splice(i, 1);
        continue;
      }

      // Sliding Koopa shell bowls over other enemies!
      if (e.state === 'slide') {
        for (let j = 0; j < game.enemies.length; j++) {
          if (i === j) continue;
          const other = game.enemies[j];
          if (other.state === 'squished' || other.state === 'flipped') continue;
          if (aabb(e, other)) {
            other.state = 'flipped';
            other.vy = -270;
            other.vx = Math.sign(e.vx) * 90;
            e.kickCombo++;
            const pts = [200, 400, 800, 1000][Math.min(e.kickCombo - 1, 3)];
            game.score += pts;
            addPopup(other.x, other.y - 8, `${pts}`, '#fde047');
            spawnSparkles(other.x + other.w / 2, other.y + other.h / 2, 7);
            window.retroAudio.stomp(e.kickCombo);
          }
        }
      }

      // Player vs Enemy interaction
      if (aabb(p, e)) {
        const playerBottom = p.y + p.h;
        const enemyMid = e.y + e.h * 0.55;
        const isStomp = p.vy > 0 && playerBottom <= enemyMid + 10;

        if (e.state === 'shell') {
          // Kick stationary shell!
          const kickDir = (p.x + p.w / 2) < (e.x + e.w / 2) ? 1 : -1;
          e.state = 'slide';
          e.vx = kickDir * 330;
          e.kickCombo = 0;
          e.x += kickDir * 6;
          window.retroAudio.kick();
          addPopup(e.x, e.y - 10, 'KICK!', '#38bdf8');
          if (isStomp) p.vy = -310;
        } else if (isStomp) {
          // Bounce off enemy!
          p.vy = jumpHeld ? -450 : -320;
          p.stompCombo++;
          const pts = [100, 200, 400, 800, 1000][Math.min(p.stompCombo - 1, 4)];
          game.score += pts;
          addPopup(e.x, e.y - 8, `${pts}`, '#fff');
          window.retroAudio.stomp(p.stompCombo);
          spawnSparkles(e.x + e.w / 2, e.y + 6, 5, ['#fff', '#fde047']);

          if (e.type === 'goomba') {
            e.state = 'squished';
            e.vx = 0;
            e.y += e.h - 14;
            e.h = 14;
            e.timer = 0.55;
          } else if (e.type === 'koopa') {
            if (e.state === 'walk') {
              e.state = 'shell';
              e.vx = 0;
              e.y += e.h - 24;
              e.h = 24;
            } else if (e.state === 'slide') {
              e.state = 'shell';
              e.vx = 0;
            }
          }
        } else {
          hurtPlayer();
        }
      }
    }

    // --- GOAL GATE (SNES Super Mario World moving checkered ribbon!) ---
    if (game.goal && !game.goal.triggered) {
      const g = game.goal;
      g.ribbonY += g.ribbonDir * 85 * dt;
      if (g.ribbonY < g.topY + 18) {
        g.ribbonY = g.topY + 18;
        g.ribbonDir = 1;
      } else if (g.ribbonY > g.bottomY - 24) {
        g.ribbonY = g.bottomY - 24;
        g.ribbonDir = -1;
      }

      if (p.x + p.w >= g.x + 14) {
        g.triggered = true;
        g.ribbonCut = true;
        game.state = 'clear';
        game.clearTimer = 0;
        // Bonus points based on height when crossing!
        const heightRatio = Math.max(0, Math.min(1, (g.bottomY - (p.y + p.h)) / (g.bottomY - g.topY)));
        const bonus = Math.round((1 + heightRatio * 4)) * 1000;
        game.score += bonus;
        addPopup(g.x, p.y - 18, `GOAL +${bonus}!`, '#fde047');
        spawnSparkles(g.x + 16, g.ribbonY, 18, ['#fde047', '#fff', '#4ade80', '#38bdf8']);
        window.retroAudio.victory();
      }
    }

    jumpJustPressed = false;
  }

  // --- RENDERING ---
  function drawBackground() {
    const bg = window.spriteManager.bg;
    if (!bg) {
      ctx.fillStyle = '#5c94fc';
      ctx.fillRect(0, 0, W, H);
      return;
    }

    // Seamless mirrored parallax scrolling
    const scale = H / bg.naturalHeight;
    const drawW = Math.ceil(bg.naturalWidth * scale);
    const scrollX = Math.floor(game.cameraX * 0.32);
    const firstTile = Math.floor(scrollX / drawW);

    const flagSprites = window.spriteManager.flags;
    // Hill peaks in bg_hills.jpg (normalized u, v + pixel height for depth)
    const hillPeaks = [
      { u: 0.145, v: 0.715, h: 52, phase: 0 },   // Left foreground bright green hill
      { u: 0.655, v: 0.715, h: 52, phase: 7 },   // Right foreground bright green hill
      { u: 0.908, v: 0.545, h: 42, phase: 14 },  // Tall striped right hill
      { u: 0.105, v: 0.560, h: 34, phase: 21 }   // Distant left teal hill
    ];

    for (let t = firstTile; t <= firstTile + 2; t++) {
      const screenX = t * drawW - scrollX;
      const mirrored = t % 2 !== 0;
      ctx.save();
      if (mirrored) {
        ctx.translate(screenX + drawW, 0);
        ctx.scale(-1, 1);
        ctx.drawImage(bg, 0, 0, drawW, H);
      } else {
        ctx.drawImage(bg, screenX, 0, drawW, H);
      }
      ctx.restore();

      // Plant waving Algerian flags on the hill peaks (always upright & unflipped!)
      if (flagSprites && flagSprites.f1 && flagSprites.f2) {
        for (const peak of hillPeaks) {
          const uPos = mirrored ? (1 - peak.u) : peak.u;
          const fx = Math.floor(screenX + uPos * drawW);
          const fy = Math.floor(peak.v * H) + 3; // plant base slightly into hill crest
          const frame = Math.floor((game.tick + peak.phase) / 14) % 2 === 0
            ? flagSprites.f1
            : flagSprites.f2;
          const fh = peak.h;
          const fw = Math.round(fh * (frame.width / frame.height));
          // Align pole base (left ~10% of sprite) to hill peak center
          ctx.drawImage(frame, fx - Math.round(fw * 0.1), fy - fh, fw, fh);
        }
      }
    }
  }

  function drawTiles() {
    const tiles = window.spriteManager.tiles;
    const startCol = Math.max(0, Math.floor(game.cameraX / T) - 1);
    const endCol = Math.min(game.grid[0].length - 1, Math.ceil((game.cameraX + W) / T) + 1);

    for (let r = 0; r < game.grid.length; r++) {
      for (let c = startCol; c <= endCol; c++) {
        const ch = game.grid[r][c];
        if (ch === '.') continue;

        const key = `${c},${r}`;
        const bump = game.blockBumps[key] ? game.blockBumps[key].offset : 0;
        const dx = Math.floor(c * T - game.cameraX);
        const dy = Math.floor(r * T + bump);

        // Pipes are drawn 2 tiles wide from their left tile ('[' and '{')
        if (ch === '[' && tiles.pipeTop) {
          ctx.drawImage(tiles.pipeTop, dx - 2, dy, T * 2 + 4, T + 2);
          continue;
        }
        if (ch === '{' && tiles.pipeBody) {
          ctx.drawImage(tiles.pipeBody, dx + 2, dy, T * 2 - 4, T + 1);
          continue;
        }
        if (ch === ']' || ch === '}') continue;

        let sprite = null;
        if (ch === 'G') sprite = tiles.grass;
        else if (ch === 'D') sprite = tiles.dirt;
        else if (ch === '?' || ch === 'M') sprite = tiles.question;
        else if (ch === 'B') sprite = tiles.brick;
        else if (ch === 'U') sprite = tiles.used;

        if (sprite) {
          ctx.drawImage(sprite, dx, dy, T, T);

          // Subtle SNES shimmer on active '?' blocks
          if ((ch === '?' || ch === 'M') && Math.sin(game.tick * 0.1 + c) > 0.65) {
            ctx.fillStyle = 'rgba(255, 255, 220, 0.22)';
            ctx.fillRect(dx + 3, dy + 3, T - 6, T - 6);
          }
        }
      }
    }
  }

  function drawGoalGate() {
    const g = game.goal;
    if (!g) return;
    const dx = Math.floor(g.x - game.cameraX);
    if (dx < -120 || dx > W + 120) return;

    const postSprite = window.spriteManager.tiles.goalPost;
    const gateH = g.bottomY - g.topY;

    // Draw back & front wooden/stone pillars (SNES Super Mario World style!)
    if (postSprite) {
      // Back pillar
      ctx.save();
      ctx.globalAlpha = 0.85;
      ctx.drawImage(postSprite, dx - 12, g.topY, 44, gateH);
      ctx.restore();
      // Front pillar
      ctx.drawImage(postSprite, dx + 20, g.topY, 44, gateH);
    } else {
      ctx.fillStyle = '#d97706';
      ctx.fillRect(dx, g.topY, 12, gateH);
      ctx.fillRect(dx + 36, g.topY, 12, gateH);
    }

    // Moving checkered Goal Ribbon!
    if (!g.ribbonCut) {
      const ry = Math.floor(g.ribbonY);
      const rw = 44;
      const rh = 10;
      const sq = 5;
      ctx.fillStyle = '#000';
      ctx.fillRect(dx + 2, ry - 1, rw + 2, rh + 2);
      for (let x = 0; x < rw; x += sq) {
        for (let y = 0; y < rh; y += sq) {
          ctx.fillStyle = ((x / sq + y / sq) % 2 === 0) ? '#fff' : '#111';
          ctx.fillRect(dx + 3 + x, ry + y, Math.min(sq, rw - x), Math.min(sq, rh - y));
        }
      }
    }
  }

  function drawCoinsAndItems() {
    const sp = window.spriteManager.enemies;

    // Floating Coins (animated 3D spin via horizontal scale pulse)
    if (sp.coin) {
      for (const c of game.floatingCoins) {
        if (c.collected) continue;
        const dx = c.x - game.cameraX;
        if (dx < -40 || dx > W + 40) continue;

        const spin = Math.abs(Math.cos(game.tick * 0.09 + c.phase));
        const bob = Math.sin(game.tick * 0.08 + c.phase) * 2.5;
        const drawW = Math.max(4, Math.round(22 * spin));
        const drawH = 24;
        ctx.drawImage(sp.coin, Math.floor(dx + (c.w - drawW) / 2), Math.floor(c.y + bob), drawW, drawH);
      }
    }

    // Power-up Mushrooms
    if (sp.mushroom) {
      for (const it of game.items) {
        const dx = Math.floor(it.x - game.cameraX);
        const dy = Math.floor(it.y);
        ctx.drawImage(sp.mushroom, dx, dy, 30, 30);
      }
    }
  }

  function drawEnemies() {
    const sp = window.spriteManager.enemies;
    for (const e of game.enemies) {
      const dx = Math.floor(e.x - game.cameraX);
      if (dx < -60 || dx > W + 60) continue;

      ctx.save();
      let sprite = null;
      let drawW = e.w + 4;
      let drawH = e.h + 2;
      let flipX = false;

      if (e.type === 'goomba') {
        if (e.state === 'squished') {
          sprite = sp.goombaSquish;
          drawW = 34;
          drawH = 16;
        } else {
          const step = Math.floor(e.anim) % 2;
          sprite = step === 0 ? sp.goomba1 : sp.goomba2;
          // Classic NES/SNES Goomba waddle flip!
          flipX = step === 1;
          drawW = 32;
          drawH = 32;
        }
      } else if (e.type === 'koopa') {
        if (e.state === 'shell' || e.state === 'slide') {
          sprite = sp.shell;
          drawW = 30;
          drawH = 26;
        } else {
          const step = Math.floor(e.anim) % 2;
          sprite = step === 0 ? sp.koopa1 : sp.koopa2;
          flipX = e.facing > 0; // base sprite faces left
          drawW = 34;
          drawH = 42;
        }
      }

      if (sprite) {
        const cx = dx + e.w / 2;
        const bottomY = Math.floor(e.y + e.h);
        ctx.translate(cx, bottomY);
        if (e.state === 'flipped') {
          ctx.scale(1, -1);
          ctx.translate(0, drawH);
        } else if (flipX) {
          ctx.scale(-1, 1);
        }
        ctx.drawImage(sprite, Math.floor(-drawW / 2), -drawH, drawW, drawH);
      }
      ctx.restore();
    }
  }

  function drawPlayer() {
    const p = game.player;
    if (!p) return;

    // Blink during invulnerability
    if (p.invuln > 0 && Math.floor(game.tick / 3) % 2 === 0) return;

    const hs = window.spriteManager.hero;
    let frame = hs.idle;

    if (p.dead) {
      frame = hs.jump;
    } else if (!p.onGround) {
      frame = hs.jump;
    } else if (p.skidding) {
      frame = hs.skid;
    } else if (Math.abs(p.vx) > 15) {
      const seq = [hs.run1, hs.run2, hs.run3, hs.run2];
      frame = seq[Math.floor(p.runCycle) % seq.length] || hs.idle;
    }

    if (!frame) return;

    // Determine display height (Small vs Super Mario + growth flicker!)
    let targetH = p.big ? 54 : 40;
    if (p.growTimer > 0) {
      targetH = (Math.floor(game.tick / 3) % 2 === 0) ? 54 : 40;
    }
    const aspect = frame.width / frame.height;
    const drawW = Math.round(targetH * aspect);
    const drawH = targetH;

    const cx = Math.floor(p.x - game.cameraX + p.w / 2);
    const bottomY = Math.floor(p.y + p.h);

    ctx.save();
    ctx.translate(cx, bottomY);
    if (p.facing < 0) ctx.scale(-1, 1);
    ctx.drawImage(frame, Math.floor(-drawW / 2), -drawH, drawW, drawH);
    ctx.restore();
  }

  function drawParticlesAndPopups() {
    const coinSprite = window.spriteManager.enemies.coin;

    for (const pt of game.particles) {
      const dx = Math.floor(pt.x - game.cameraX);
      const dy = Math.floor(pt.y);

      if (pt.type === 'coinPop' && coinSprite) {
        const spin = Math.abs(Math.cos(game.tick * 0.4));
        const w = Math.max(4, Math.round(20 * spin));
        ctx.drawImage(coinSprite, dx + (20 - w) / 2, dy, w, 22);
        continue;
      }

      ctx.save();
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.translate(dx, dy);
      if (pt.angle) ctx.rotate(pt.angle);
      ctx.fillStyle = pt.color;
      ctx.fillRect(-pt.size / 2, -pt.size / 2, pt.size, pt.size);
      if (pt.border) {
        ctx.strokeStyle = pt.border;
        ctx.lineWidth = 1.5;
        ctx.strokeRect(-pt.size / 2, -pt.size / 2, pt.size, pt.size);
      }
      ctx.restore();
    }

    ctx.save();
    ctx.font = 'bold 11px "Press Start 2P", monospace';
    ctx.textAlign = 'center';
    for (const pop of game.popups) {
      const dx = Math.floor(pop.x - game.cameraX + 12);
      const dy = Math.floor(pop.y);
      ctx.globalAlpha = Math.max(0, Math.min(1, pop.life * 2));
      ctx.fillStyle = '#000';
      ctx.fillText(pop.text, dx + 2, dy + 2);
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, dx, dy);
    }
    ctx.restore();
  }

  function drawHUD() {
    // Authentic SNES Super Mario World top bar
    ctx.save();
    ctx.fillStyle = 'rgba(10, 16, 32, 0.42)';
    ctx.fillRect(0, 0, W, 44);

    ctx.font = '11px "Press Start 2P", monospace';
    const shadowText = (txt, x, y, color = '#fff', align = 'left') => {
      ctx.textAlign = align;
      ctx.fillStyle = '#000';
      ctx.fillText(txt, x + 2, y + 2);
      ctx.fillStyle = color;
      ctx.fillText(txt, x, y);
    };

    // MARIO + Lives
    shadowText('MARIO', 20, 18, '#f87171');
    shadowText(`x ${game.lives}`, 26, 35, '#fff');

    // Coins
    const coinIcon = window.spriteManager.enemies.coin;
    if (coinIcon) {
      ctx.drawImage(coinIcon, 165, 11, 16, 18);
    }
    shadowText(`x ${String(game.coins).padStart(2, '0')}`, 188, 26, '#fde047');

    // World
    shadowText('WORLD', W / 2, 18, '#38bdf8', 'center');
    shadowText('1-1', W / 2, 35, '#fff', 'center');

    // Time
    shadowText('TIME', W - 210, 18, '#fde047', 'center');
    shadowText(String(game.time).padStart(3, '0'), W - 210, 35, game.time < 60 ? '#f87171' : '#fff', 'center');

    // Score
    shadowText('SCORE', W - 22, 18, '#fff', 'right');
    shadowText(String(game.score).padStart(6, '0'), W - 22, 35, '#fff', 'right');

    // State banners (Course Clear / Game Over)
    if (game.state === 'clear') {
      ctx.fillStyle = 'rgba(10, 16, 32, 0.72)';
      ctx.fillRect(W / 2 - 230, H / 2 - 72, 460, 136);
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 4;
      ctx.strokeRect(W / 2 - 230, H / 2 - 72, 460, 136);

      ctx.font = '20px "Press Start 2P", monospace';
      shadowText('COURSE CLEAR!', W / 2, H / 2 - 22, '#fde047', 'center');
      ctx.font = '11px "Press Start 2P", monospace';
      shadowText(`FINAL SCORE: ${String(game.score).padStart(6, '0')}`, W / 2, H / 2 + 12, '#4ade80', 'center');
      shadowText('PRESS ENTER OR R TO PLAY AGAIN', W / 2, H / 2 + 44, '#e2e8f0', 'center');
    } else if (game.state === 'gameover') {
      ctx.fillStyle = 'rgba(10, 12, 24, 0.8)';
      ctx.fillRect(W / 2 - 210, H / 2 - 64, 420, 122);
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 4;
      ctx.strokeRect(W / 2 - 210, H / 2 - 64, 420, 122);

      ctx.font = '22px "Press Start 2P", monospace';
      shadowText('GAME OVER', W / 2, H / 2 - 14, '#f87171', 'center');
      ctx.font = '10px "Press Start 2P", monospace';
      shadowText('PRESS ENTER OR R TO TRY AGAIN', W / 2, H / 2 + 28, '#e2e8f0', 'center');
    }

    ctx.restore();
  }

  function render() {
    ctx.clearRect(0, 0, W, H);
    ctx.imageSmoothingEnabled = false;

    drawBackground();
    drawTiles();
    drawGoalGate();
    drawCoinsAndItems();
    drawEnemies();
    drawPlayer();
    drawParticlesAndPopups();
    drawHUD();
  }

  // Main 60fps loop
  let lastTime = performance.now();
  function loop(now) {
    const dt = Math.min(0.035, (now - lastTime) / 1000);
    lastTime = now;

    if (window.spriteManager.ready) {
      update(dt);
      render();
    }
    requestAnimationFrame(loop);
  }

  // Boot sequence
  overlayLoading.classList.add('visible');
  overlayStart.classList.remove('visible');

  window.spriteManager.loadAll().then(() => {
    loadLevel(false);
    overlayLoading.classList.remove('visible');
    overlayStart.classList.add('visible');
    requestAnimationFrame(loop);
  }).catch((err) => {
    console.error(err);
    overlayLoading.querySelector('.tagline').textContent = 'Error loading sprites: ' + err.message;
  });
})();
