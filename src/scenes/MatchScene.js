import * as Phaser from 'phaser';
import { CONFIG, courtGeometry, slotToPx } from '../config.js';
import { getTeam } from '../data/teams.js';
import Player from '../entities/Player.js';

// The court + (later) gameplay. Step 1: court + debug labels. Step 2: both teams placed.
export default class MatchScene extends Phaser.Scene {
  constructor() {
    super('MatchScene');
  }

  init() {
    this.debugOn = CONFIG.DEBUG_START_ON;
    this.debugLabels = [];
    this.teams = {};   // keyed by court side: { left: { team, players }, right: {...} }
  }

  create() {
    this.court = courtGeometry();
    this.drawCourt();
    this.createDebugLabels();
    this.createTeams();

    const key = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.BACKTICK);
    key.on('down', () => this.setDebug(!this.debugOn));
    this.setDebug(this.debugOn);
  }

  drawCourt() {
    const c = this.court;
    const g = this.add.graphics().setDepth(CONFIG.DEPTH.COURT);

    // Ground
    g.fillStyle(CONFIG.COURT_COLOR, 1);
    g.fillRect(c.left, c.top, c.width, c.height);

    // Out boxes
    for (const box of Object.values(c.outBox)) {
      g.fillStyle(CONFIG.OUTBOX_COLOR, 1);
      g.fillRect(box.x, box.y, box.w, box.h);
      g.lineStyle(CONFIG.THIN_LINE_WIDTH, CONFIG.LINE_COLOR, 1);
      g.strokeRect(box.x, box.y, box.w, box.h);
    }

    // Baulk + bonus lines (thinner), both halves
    g.lineStyle(CONFIG.THIN_LINE_WIDTH, CONFIG.LINE_COLOR, 1);
    for (const x of [c.baulk.left, c.baulk.right, c.bonus.left, c.bonus.right]) {
      g.lineBetween(x, c.top, x, c.bottom);
    }

    // Midline + boundary (end lines and side lines)
    g.lineStyle(CONFIG.LINE_WIDTH, CONFIG.LINE_COLOR, 1);
    g.lineBetween(c.midX, c.top, c.midX, c.bottom);
    g.strokeRect(c.left, c.top, c.width, c.height);
  }

  createDebugLabels() {
    const c = this.court;
    const half = CONFIG.COURT_W_M / 2;
    const y = c.top + CONFIG.DEBUG_LABEL_INSET;

    // Vertical lines, labelled inside the court near the top side line.
    // One row per line type (end / bonus / baulk) so labels never overlap.
    const lines = [
      { x: c.left, text: `End line ${half} m`, ox: 0, row: 0 },
      { x: c.bonus.left, text: `Bonus ${CONFIG.BONUS_M} m`, ox: 1, row: 1 },
      { x: c.baulk.left, text: `Baulk ${CONFIG.BAULK_M} m`, ox: 1, row: 2 },
      { x: c.midX, text: 'Midline 0 m', ox: 0.5, row: 0 },
      { x: c.baulk.right, text: `Baulk ${CONFIG.BAULK_M} m`, ox: 0, row: 2 },
      { x: c.bonus.right, text: `Bonus ${CONFIG.BONUS_M} m`, ox: 0, row: 1 },
      { x: c.right, text: `End line ${half} m`, ox: 1, row: 0 },
    ];
    for (const l of lines) {
      this.addLabel(l.x, y + l.row * CONFIG.DEBUG_LABEL_ROW_GAP, l.text, l.ox, 0);
    }

    // Side lines + court size
    this.addLabel(c.midX, c.top - CONFIG.DEBUG_LABEL_OFFSET, `Side line · court ${CONFIG.COURT_W_M} × ${CONFIG.COURT_H_M} m`, 0.5, 1);
    this.addLabel(c.midX, c.bottom + CONFIG.DEBUG_LABEL_OFFSET, 'Side line', 0.5, 0);

    // Out boxes
    for (const [side, box] of Object.entries(c.outBox)) {
      this.addLabel(box.x + box.w / 2, box.y - CONFIG.DEBUG_LABEL_OFFSET, `Out box (${side})`, 0.5, 1);
    }
  }

  addLabel(x, y, text, originX, originY) {
    const label = this.add.text(x, y, text, {
      fontFamily: 'Arial',
      fontSize: CONFIG.DEBUG_LABEL_SIZE,
      color: CONFIG.DEBUG_LABEL_COLOR,
      backgroundColor: CONFIG.DEBUG_LABEL_BG,
      padding: CONFIG.DEBUG_LABEL_PAD,
    }).setOrigin(originX, originY).setDepth(CONFIG.DEPTH.DEBUG);
    this.debugLabels.push(label);
  }

  setDebug(on) {
    this.debugOn = on;
    for (const label of this.debugLabels) label.setVisible(on);
  }

  // TEMPORARY team/side choice from config until Step 9 (Team Select / Toss).
  createTeams() {
    const defending = CONFIG.DEV_DEFENDING_SIDE;
    for (const side of ['left', 'right']) {
      const team = getTeam(side === 'left' ? CONFIG.DEV_TEAM_LEFT : CONFIG.DEV_TEAM_RIGHT);
      const players = team.players.map((entry) => new Player(this, entry, team));
      const slots = side === defending
        ? CONFIG.FORMATIONS[CONFIG.DEV_FORMATION]
        : CONFIG.WAITING_SLOTS;
      this.placeInSlots(players, slots, side);
      this.teams[side] = { team, players };
    }
  }

  // Each slot takes the first not-yet-placed player whose role matches the slot's role.
  placeInSlots(players, slots, side) {
    const free = [...players];
    for (const slot of slots) {
      const i = free.findIndex((pl) => pl.role === slot.role);
      if (i === -1) throw new Error(`No free ${slot.role} for slot`);
      const { x, y } = slotToPx(slot, side);
      free.splice(i, 1)[0].setPosition(x, y);
    }
  }
}
