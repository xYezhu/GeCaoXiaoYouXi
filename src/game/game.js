import { COLORS, GAME_CONFIG } from "./settings.js";
import { createInput } from "./input.js";

const TAU = Math.PI * 2;

export function createGame({ canvas, ui }) {
  const ctx = canvas.getContext("2d");
  const input = createInput(canvas);
  let state = createInitialState(getCanvasSize());
  let frameId = 0;
  let lastFrame = 0;
  let toastTimer = 0;

  function mount() {
    syncCanvasSize();
    draw();
    updateUi();

    window.addEventListener("resize", () => {
      syncCanvasSize();
      draw();
    });

    ui.startButton.addEventListener("click", startRun);
    ui.hireButton.addEventListener("click", () => buyUpgrade("hire"));
    ui.damageButton.addEventListener("click", () => buyUpgrade("damage"));
    ui.speedButton.addEventListener("click", () => buyUpgrade("speed"));
  }

  function startRun() {
    cancelAnimationFrame(frameId);
    state = createInitialState(getCanvasSize());
    addSoldier();
    addSoldier();
    ui.startScreen.hidden = true;
    ui.startTitle.textContent = "Grass Squad";
    ui.startButton.textContent = "Start Run";
    lastFrame = performance.now();
    frameId = requestAnimationFrame(tick);
    updateUi();
  }

  function tick(now) {
    const dt = Math.min((now - lastFrame) / 1000, 0.033);
    lastFrame = now;

    update(dt);
    draw();
    frameId = requestAnimationFrame(tick);
  }

  function update(dt) {
    if (state.gameOver) {
      return;
    }

    state.elapsed += dt;
    state.wave = Math.max(1, Math.floor(state.elapsed / GAME_CONFIG.waveSeconds) + 1);
    state.spawnTimer -= dt;
    toastTimer = Math.max(0, toastTimer - dt);

    if (toastTimer === 0) {
      ui.toast.textContent = "";
      ui.toast.classList.remove("is-visible");
    }

    movePlayer(dt);
    updateSoldiers(dt);
    updateMonsters(dt);
    updateParticles(dt);
    maybeSpawnMonster(dt);
    collectProgress();
    updateUi();

    if (state.player.hp <= 0) {
      endRun();
    }
  }

  function movePlayer(dt) {
    const move = input.movement();
    const speed = GAME_CONFIG.player.speed * state.speedMultiplier;

    state.player.x += move.x * speed * dt;
    state.player.y += move.y * speed * dt;
    state.player.x = clamp(state.player.x, 28, state.width - 28);
    state.player.y = clamp(state.player.y, 28, state.height - 28);
  }

  function updateSoldiers(dt) {
    const count = Math.max(1, state.soldiers.length);

    for (let index = 0; index < state.soldiers.length; index += 1) {
      const soldier = state.soldiers[index];
      const orbit = state.elapsed * 0.75 + (index / count) * TAU;
      const anchor = {
        x: state.player.x + Math.cos(orbit) * GAME_CONFIG.soldier.followDistance,
        y: state.player.y + Math.sin(orbit) * GAME_CONFIG.soldier.followDistance
      };
      const target = nearestMonster(soldier.x, soldier.y, GAME_CONFIG.soldier.attackRange);

      soldier.cooldown = Math.max(0, soldier.cooldown - dt);

      if (target) {
        const distanceToTarget = distance(soldier, target);
        const preferred = Math.max(42, distanceToTarget - 32);
        const towardTarget = normalize(target.x - soldier.x, target.y - soldier.y);

        soldier.x += towardTarget.x * Math.min(preferred, GAME_CONFIG.soldier.speed * dt);
        soldier.y += towardTarget.y * Math.min(preferred, GAME_CONFIG.soldier.speed * dt);

        if (distanceToTarget <= GAME_CONFIG.soldier.attackRange && soldier.cooldown === 0) {
          hitMonster(target, soldier);
          soldier.cooldown = GAME_CONFIG.soldier.attackCooldown;
        }
      } else {
        soldier.x += (anchor.x - soldier.x) * Math.min(1, dt * 6);
        soldier.y += (anchor.y - soldier.y) * Math.min(1, dt * 6);
      }
    }
  }

  function updateMonsters(dt) {
    for (const monster of state.monsters) {
      const toPlayer = normalize(state.player.x - monster.x, state.player.y - monster.y);
      const waveSpeed = GAME_CONFIG.monster.speed + state.wave * 4;

      monster.x += toPlayer.x * waveSpeed * dt;
      monster.y += toPlayer.y * waveSpeed * dt;
      monster.hitCooldown = Math.max(0, monster.hitCooldown - dt);

      if (distance(monster, state.player) <= monster.radius + state.player.radius && monster.hitCooldown === 0) {
        state.player.hp -= GAME_CONFIG.monster.contactDamage;
        monster.hitCooldown = 0.75;
        monster.x -= toPlayer.x * 18;
        monster.y -= toPlayer.y * 18;
        burst(state.player.x, state.player.y, "#ff8f87", 5);
      }
    }

    for (let index = state.monsters.length - 1; index >= 0; index -= 1) {
      const monster = state.monsters[index];

      if (monster.hp <= 0) {
        state.monsters.splice(index, 1);
        state.coins += GAME_CONFIG.economy.coinReward + Math.floor(state.wave * 0.8);
        state.xp += 8 + state.wave * 2;
        burst(monster.x, monster.y, COLORS.coin, 8);
      }
    }
  }

  function updateParticles(dt) {
    for (const particle of state.particles) {
      particle.life -= dt;
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.radius += particle.growth * dt;
    }

    state.particles = state.particles.filter((particle) => particle.life > 0);
  }

  function maybeSpawnMonster() {
    if (state.spawnTimer > 0) {
      return;
    }

    const spawnEvery = Math.max(0.28, GAME_CONFIG.monster.spawnEvery - state.wave * 0.075);
    state.spawnTimer = spawnEvery;
    spawnMonster();

    if (state.wave >= 4 && Math.random() < 0.28) {
      spawnMonster();
    }
  }

  function spawnMonster() {
    const side = Math.floor(Math.random() * 4);
    const margin = 34;
    let x = 0;
    let y = 0;

    if (side === 0) {
      x = Math.random() * state.width;
      y = -margin;
    } else if (side === 1) {
      x = state.width + margin;
      y = Math.random() * state.height;
    } else if (side === 2) {
      x = Math.random() * state.width;
      y = state.height + margin;
    } else {
      x = -margin;
      y = Math.random() * state.height;
    }

    state.monsters.push({
      x,
      y,
      radius: GAME_CONFIG.monster.radius + Math.random() * 4,
      hp: GAME_CONFIG.monster.baseHp + state.wave * 5,
      maxHp: GAME_CONFIG.monster.baseHp + state.wave * 5,
      hitCooldown: 0
    });
  }

  function hitMonster(monster, soldier) {
    monster.hp -= GAME_CONFIG.soldier.baseDamage * state.damageMultiplier;

    state.particles.push({
      x: (monster.x + soldier.x) / 2,
      y: (monster.y + soldier.y) / 2,
      vx: 0,
      vy: 0,
      radius: 8,
      growth: 42,
      life: 0.18,
      color: COLORS.slash,
      ring: true
    });
  }

  function collectProgress() {
    let needed = xpNeeded();

    while (state.xp >= needed) {
      state.xp -= needed;
      state.level += 1;
      state.coins += GAME_CONFIG.economy.levelReward;
      state.player.maxHp += 8;
      state.player.hp = Math.min(state.player.maxHp, state.player.hp + 26);
      showToast("Level up");
      needed = xpNeeded();
    }
  }

  function addSoldier() {
    const angle = (state.soldiers.length / Math.max(1, state.soldiers.length + 1)) * TAU;

    state.soldiers.push({
      x: state.player.x + Math.cos(angle) * GAME_CONFIG.soldier.followDistance,
      y: state.player.y + Math.sin(angle) * GAME_CONFIG.soldier.followDistance,
      cooldown: 0
    });
  }

  function buyUpgrade(type) {
    if (state.gameOver || ui.startScreen.hidden === false) {
      return;
    }

    if (type === "hire") {
      const cost = hireCost();

      if (spend(cost)) {
        addSoldier();
        showToast("New ally");
      }
    }

    if (type === "damage") {
      const cost = damageCost();

      if (spend(cost)) {
        state.damageLevel += 1;
        state.damageMultiplier += 0.24;
        showToast("Blade up");
      }
    }

    if (type === "speed") {
      const cost = speedCost();

      if (spend(cost)) {
        state.speedLevel += 1;
        state.speedMultiplier += 0.1;
        showToast("Boots up");
      }
    }

    updateUi();
  }

  function spend(cost) {
    if (state.coins < cost) {
      showToast("Need coins");
      return false;
    }

    state.coins -= cost;
    return true;
  }

  function draw() {
    ctx.clearRect(0, 0, state.width, state.height);
    drawGround();
    drawParticles(false);
    drawMonsters();
    drawPlayer();
    drawSoldiers();
    drawParticles(true);
  }

  function drawGround() {
    const grid = 44;
    const offset = (state.elapsed * 18) % grid;

    ctx.fillStyle = COLORS.ground;
    ctx.fillRect(0, 0, state.width, state.height);

    ctx.fillStyle = COLORS.groundAlt;
    for (let x = -grid; x < state.width + grid; x += grid) {
      for (let y = -grid; y < state.height + grid; y += grid) {
        if (((x + y) / grid) % 2 === 0) {
          ctx.fillRect(x + offset, y, grid, grid);
        }
      }
    }

    ctx.strokeStyle = COLORS.grid;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = -offset; x < state.width; x += grid) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, state.height);
    }
    for (let y = -offset; y < state.height; y += grid) {
      ctx.moveTo(0, y);
      ctx.lineTo(state.width, y);
    }
    ctx.stroke();
  }

  function drawPlayer() {
    drawDisc(state.player.x, state.player.y, state.player.radius + 9, "rgba(243, 201, 105, 0.15)");
    drawDisc(state.player.x, state.player.y, state.player.radius, COLORS.player);
    drawDisc(state.player.x, state.player.y, state.player.radius * 0.45, COLORS.playerCore);
  }

  function drawSoldiers() {
    for (const soldier of state.soldiers) {
      drawDisc(soldier.x, soldier.y, GAME_CONFIG.soldier.radius + 6, "rgba(105, 210, 255, 0.14)");
      drawDisc(soldier.x, soldier.y, GAME_CONFIG.soldier.radius, COLORS.soldier);
      drawDisc(soldier.x, soldier.y, GAME_CONFIG.soldier.radius * 0.42, COLORS.soldierCore);
    }
  }

  function drawMonsters() {
    for (const monster of state.monsters) {
      const hpRatio = clamp(monster.hp / monster.maxHp, 0, 1);

      drawDisc(monster.x, monster.y, monster.radius + 5, "rgba(239, 93, 96, 0.14)");
      drawDisc(monster.x, monster.y, monster.radius, COLORS.monster);
      drawDisc(monster.x, monster.y, monster.radius * 0.36, COLORS.monsterCore);

      ctx.fillStyle = "rgba(0, 0, 0, 0.38)";
      ctx.fillRect(monster.x - 17, monster.y - monster.radius - 13, 34, 4);
      ctx.fillStyle = "#77d686";
      ctx.fillRect(monster.x - 17, monster.y - monster.radius - 13, 34 * hpRatio, 4);
    }
  }

  function drawParticles(foreground) {
    for (const particle of state.particles) {
      if (Boolean(particle.ring) !== foreground) {
        continue;
      }

      ctx.globalAlpha = clamp(particle.life * 5, 0, 1);
      ctx.strokeStyle = particle.color;
      ctx.fillStyle = particle.color;

      if (particle.ring) {
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(particle.x, particle.y, particle.radius, 0, TAU);
        ctx.stroke();
      } else {
        drawDisc(particle.x, particle.y, particle.radius, particle.color);
      }

      ctx.globalAlpha = 1;
    }
  }

  function endRun() {
    state.gameOver = true;
    cancelAnimationFrame(frameId);
    ui.startTitle.textContent = "Run Ended";
    ui.startButton.textContent = "Restart";
    ui.startScreen.hidden = false;
    updateUi();
    draw();
  }

  function updateUi() {
    ui.waveValue.textContent = state.wave.toString();
    ui.coinValue.textContent = Math.floor(state.coins).toString();
    ui.levelValue.textContent = state.level.toString();
    ui.monsterValue.textContent = state.monsters.length.toString();
    ui.hireCost.textContent = hireCost().toString();
    ui.damageCost.textContent = damageCost().toString();
    ui.speedCost.textContent = speedCost().toString();
    ui.healthBar.style.transform = `scaleX(${clamp(state.player.hp / state.player.maxHp, 0, 1)})`;

    ui.hireButton.disabled = state.coins < hireCost() || state.gameOver;
    ui.damageButton.disabled = state.coins < damageCost() || state.gameOver;
    ui.speedButton.disabled = state.coins < speedCost() || state.gameOver;
  }

  function syncCanvasSize() {
    const size = getCanvasSize();
    const ratioX = state.width > 0 ? size.width / state.width : 1;
    const ratioY = state.height > 0 ? size.height / state.height : 1;
    const dpr = window.devicePixelRatio || 1;

    canvas.width = Math.floor(size.width * dpr);
    canvas.height = Math.floor(size.height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    state.width = size.width;
    state.height = size.height;
    state.player.x *= ratioX;
    state.player.y *= ratioY;

    for (const collection of [state.soldiers, state.monsters, state.particles]) {
      for (const item of collection) {
        item.x *= ratioX;
        item.y *= ratioY;
      }
    }
  }

  function getCanvasSize() {
    const rect = canvas.getBoundingClientRect();

    return {
      width: Math.max(320, rect.width || 1280),
      height: Math.max(240, rect.height || 720)
    };
  }

  function showToast(message) {
    ui.toast.textContent = message;
    ui.toast.classList.add("is-visible");
    toastTimer = 1.2;
  }

  function hireCost() {
    return Math.floor(10 + state.soldiers.length * 7 + state.soldiers.length ** 1.55);
  }

  function damageCost() {
    return Math.floor(16 * state.damageLevel ** 1.45);
  }

  function speedCost() {
    return Math.floor(14 * state.speedLevel ** 1.5);
  }

  function xpNeeded() {
    return 24 + state.level * 12;
  }

  function nearestMonster(x, y, maxDistance) {
    let nearest = null;
    let nearestDistance = maxDistance;

    for (const monster of state.monsters) {
      const currentDistance = Math.hypot(monster.x - x, monster.y - y);

      if (currentDistance < nearestDistance) {
        nearest = monster;
        nearestDistance = currentDistance;
      }
    }

    return nearest;
  }

  function burst(x, y, color, amount) {
    for (let index = 0; index < amount; index += 1) {
      const angle = Math.random() * TAU;
      const speed = 36 + Math.random() * 76;

      state.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        radius: 2 + Math.random() * 3,
        growth: -1,
        life: 0.3 + Math.random() * 0.25,
        color,
        ring: false
      });
    }
  }

  return {
    mount
  };
}

function createInitialState(size) {
  return {
    width: size.width,
    height: size.height,
    elapsed: 0,
    wave: 1,
    level: 1,
    xp: 0,
    coins: GAME_CONFIG.economy.startCoins,
    spawnTimer: 0.45,
    soldiers: [],
    monsters: [],
    particles: [],
    damageLevel: 1,
    speedLevel: 1,
    damageMultiplier: 1,
    speedMultiplier: 1,
    gameOver: false,
    player: {
      x: size.width / 2,
      y: size.height / 2,
      radius: GAME_CONFIG.player.radius,
      hp: GAME_CONFIG.player.maxHp,
      maxHp: GAME_CONFIG.player.maxHp
    }
  };
}

function drawDisc(x, y, radius, color) {
  const context = document.querySelector("#game-canvas").getContext("2d");

  context.fillStyle = color;
  context.beginPath();
  context.arc(x, y, radius, 0, TAU);
  context.fill();
}

function normalize(x, y) {
  const length = Math.hypot(x, y) || 1;

  return {
    x: x / length,
    y: y / length
  };
}

function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}
