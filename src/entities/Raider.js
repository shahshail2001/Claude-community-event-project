import { CONFIG, courtGeometry, sideOfX, otherSide } from '../config.js';

// Raiding behaviour attached to a Player for one raid. Driven by an intent
// (from InputManager for a human, from RaiderAI for the computer) — same rules for both.
export default class Raider {
  constructor(player, ownSide) {
    this.player = player;
    this.ownSide = ownSide;
    this.enemySide = otherSide(ownSide);
    this.geo = courtGeometry();

    this.breath = 1;            // 0..1
    this.chanting = false;
    this.facing = { x: ownSide === 'left' ? 1 : -1, y: 0 };
    this.lungeLeftMs = 0;
    this.lungeCooldownMs = 0;
    this.lungeDir = { x: 0, y: 0 };
    this.frozen = false;        // true while held in a struggle
  }

  get x() { return this.player.x; }
  get y() { return this.player.y; }

  isInEnemyHalf() {
    return sideOfX(this.player.x, this.geo) === this.enemySide;
  }

  isLunging() {
    return this.lungeLeftMs > 0;
  }

  // Breath lasts BREATH_SECONDS at full stamina, scaled like speed (§11).
  breathDurationS() {
    return CONFIG.BREATH_SECONDS * this.player.staminaFactor();
  }

  // dtS = scaled game seconds. Breath drains only while chanting in the enemy half (§7).
  update(dtS, intent) {
    const ms = dtS * 1000;
    this.chanting = Boolean(intent.chant);
    this.lungeCooldownMs = Math.max(0, this.lungeCooldownMs - ms);
    this.lungeLeftMs = Math.max(0, this.lungeLeftMs - ms);

    if (this.isInEnemyHalf() && this.chanting) {
      this.breath = Math.max(0, this.breath - dtS / this.breathDurationS());
    }

    if (this.frozen) {
      this.player.stop();
      return;
    }

    if (intent.mx || intent.my) {
      const len = Math.hypot(intent.mx, intent.my);
      this.facing = { x: intent.mx / len, y: intent.my / len };
    }

    if (intent.lunge && this.lungeCooldownMs === 0) this.startLunge();

    if (this.isLunging()) {
      const s = CONFIG.LUNGE_SPEED;
      this.player.setVelocity(this.lungeDir.x * s, this.lungeDir.y * s);
    } else {
      const s = this.player.moveSpeed(CONFIG.RAIDER_SPEED);
      this.player.setVelocity(intent.mx * s, intent.my * s);
    }
  }

  startLunge() {
    this.lungeDir = { ...this.facing };
    this.lungeLeftMs = CONFIG.LUNGE_MS;
    this.lungeCooldownMs = CONFIG.LUNGE_COOLDOWN_MS;
    if (this.isInEnemyHalf()) this.breath = Math.max(0, this.breath - CONFIG.LUNGE_BREATH_COST);
  }
}
