import { createGame } from "./game/game.js";

const game = createGame({
  canvas: document.querySelector("#game-canvas"),
  ui: {
    startScreen: document.querySelector("#start-screen"),
    startTitle: document.querySelector("#start-title"),
    startButton: document.querySelector("#start-button"),
    waveValue: document.querySelector("#wave-value"),
    coinValue: document.querySelector("#coin-value"),
    levelValue: document.querySelector("#level-value"),
    monsterValue: document.querySelector("#monster-value"),
    healthBar: document.querySelector("#health-bar"),
    hireButton: document.querySelector("#hire-button"),
    hireCost: document.querySelector("#hire-cost"),
    damageButton: document.querySelector("#damage-button"),
    damageCost: document.querySelector("#damage-cost"),
    speedButton: document.querySelector("#speed-button"),
    speedCost: document.querySelector("#speed-cost"),
    toast: document.querySelector("#toast")
  }
});

game.mount();
