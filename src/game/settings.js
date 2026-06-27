export const GAME_CONFIG = {
  scene: {
    columns: 24,
    rows: 15,
    tileSize: 48,
    seed: 1076218
  },
  player: {
    radius: 18,
    speed: 205,
    maxHp: 100
  },
  soldier: {
    radius: 10,
    followDistance: 58,
    speed: 260,
    attackRange: 118,
    attackCooldown: 0.45,
    baseDamage: 5
  },
  monster: {
    radius: 15,
    speed: 56,
    baseHp: 16,
    contactDamage: 10,
    spawnEvery: 1.4
  },
  economy: {
    startCoins: 8,
    coinReward: 4,
    levelReward: 8
  },
  waveSeconds: 18
};

export const COLORS = {
  ground: "#17251d",
  groundAlt: "#20352a",
  grid: "rgba(255, 255, 255, 0.055)",
  player: "#f3c969",
  playerCore: "#fff5c2",
  soldier: "#69d2ff",
  soldierCore: "#d9f6ff",
  monster: "#ef5d60",
  monsterCore: "#ffc4c4",
  slash: "#f7f2a7",
  coin: "#ffd166",
  text: "#f8fbf6"
};
