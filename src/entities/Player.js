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

    // Art (§14): top-down SVG sprite; the circle stays as the (hidden) physics body.
    const key = `player-${team.id}`;
    this.sprite = null;
    if (scene.textures.exists(key)) {
      this.sprite = scene.add.image(0, 0, key).setDepth(CONFIG.DEPTH.PLAYERS);
      this.circle.setVisible(false);
    }

    this.label = scene.add.text(0, 0, String(this.jerseyNumber), {
      fontFamily: CONFIG.FONT,
      fontStyle: 'bold',
      fontSize: CONFIG.JERSEY_FONT_SIZE,
      color: '#ffffff',
      stroke: CONFIG.ART.labelStroke,
      strokeThickness: CONFIG.ART.labelStrokeW,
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
    this.sprite?.setAlpha(a);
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

  // Called after physics each frame so the label + sprite follow the circle.
  // dtS: frame time, used to turn the sprite smoothly toward where the player is moving.
  syncView(dtS = 0) {
    const { x, y } = this.circle;
    this.label.setPosition(x, y);
    if (!this.sprite) return;
    this.sprite.setPosition(x, y);
    const v = this.body.velocity;
    if (dtS > 0 && Math.hypot(v.x, v.y) > CONFIG.ART.turnMinSpeed) {
      const target = Math.atan2(v.y, v.x);
      const diff = Math.atan2(Math.sin(target - this.sprite.rotation), Math.cos(target - this.sprite.rotation));
      this.sprite.rotation += diff * Math.min(1, CONFIG.ART.turnRate * dtS);
    }
  }

  // Face a direction instantly (e.g. raiders face the midline at raid start).
  face(angle) {
    if (this.sprite) this.sprite.rotation = angle;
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
