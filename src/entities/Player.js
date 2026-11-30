import { CONFIG, statFactor, staminaFactor } from '../config.js';

// Base player: roster data (copied, never mutated) + live state + a plain-shape view.
// The view is a circle (with an Arcade Physics body) and a jersey-number label that is
// moved onto the circle every frame — not a Container, because physics bodies misbehave
// on Container children.
export default class Player {
  constructor(scene, rosterEntry, team) {
    this.scene = scene;
    this.id = rosterEntry.id;
    this.name = rosterEntry.name;
    this.role = rosterEntry.role;
    this.jerseyNumber = rosterEntry.jerseyNumber;
    this.stats = { ...rosterEntry.stats };
    this.team = team;

    // Live values (fresh every match)
    this.stamina = CONFIG.STAMINA_MAX;
    this.isOut = false;

    const fill = parseInt(team.color.slice(1), 16);
    this.circle = scene.add.circle(0, 0, CONFIG.PLAYER_RADIUS, fill)
      .setStrokeStyle(CONFIG.PLAYER_OUTLINE_W, CONFIG.PLAYER_OUTLINE_COLOR)
      .setDepth(CONFIG.DEPTH.PLAYERS);
    scene.physics.add.existing(this.circle);
    this.body = this.circle.body;
    this.body.setCircle(CONFIG.PLAYER_RADIUS);

    this.label = scene.add.text(0, 0, String(this.jerseyNumber), {
      fontFamily: 'Arial',
      fontStyle: 'bold',
      fontSize: CONFIG.JERSEY_FONT_SIZE,
      color: team.textColor,
    }).setOrigin(0.5).setDepth(CONFIG.DEPTH.PLAYERS);
  }

  get x() { return this.circle.x; }
  get y() { return this.circle.y; }

  // Teleport (also resets the physics body so it doesn't fight the new position).
  setPosition(x, y) {
    this.circle.setPosition(x, y);
    this.body.reset(x, y);
    this.syncView();
    return this;
  }

  setAlpha(a) {
    this.circle.setAlpha(a);
    this.label.setAlpha(a);
    return this;
  }

  // Tween to a spot (used for walking to / from the out box). Body follows the circle.
  walkTo(x, y, ms) {
    this.stop();
    this.scene.tweens.add({
      targets: this.circle, x, y, duration: ms,
      onUpdate: () => this.body.reset(this.circle.x, this.circle.y),
    });
  }

  setVelocity(vx, vy) {
    this.body.setVelocity(vx, vy);
  }

  stop() {
    this.body.setVelocity(0, 0);
  }

  // Called after physics each frame so the label follows the circle.
  syncView() {
    this.label.setPosition(this.circle.x, this.circle.y);
  }

  staminaFactor() {
    return staminaFactor(this.stamina);
  }

  // base px/s × speed stat × stamina (§11)
  moveSpeed(base) {
    return base * statFactor(this.stats.speed) * this.staminaFactor();
  }

  distanceTo(other) {
    return Math.hypot(other.x - this.x, other.y - this.y);
  }

  // Gap between the two bodies' edges (what TAG_RANGE, GRAB_RANGE and SAFE_GAP measure).
  gapTo(other) {
    return this.distanceTo(other) - 2 * CONFIG.PLAYER_RADIUS;
  }
}
