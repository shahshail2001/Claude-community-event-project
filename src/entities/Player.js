import { CONFIG } from '../config.js';

// Base player: roster data (copied, never mutated) + live state + a plain-shape view.
// The view is a circle with the jersey number moved alongside it — not a Container,
// because Arcade physics bodies misbehave on Container children (added in later steps).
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
    this.label = scene.add.text(0, 0, String(this.jerseyNumber), {
      fontFamily: 'Arial',
      fontStyle: 'bold',
      fontSize: CONFIG.JERSEY_FONT_SIZE,
      color: team.textColor,
    }).setOrigin(0.5).setDepth(CONFIG.DEPTH.PLAYERS);
  }

  get x() { return this.circle.x; }
  get y() { return this.circle.y; }

  setPosition(x, y) {
    this.circle.setPosition(x, y);
    this.label.setPosition(x, y);
    return this;
  }
}
