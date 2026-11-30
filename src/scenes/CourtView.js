import { CONFIG } from '../config.js';
import { drawArtCourt } from '../ui/Art.js';

// Draws the village mud court (§14) + the ` debug labels.
export default class CourtView {
  constructor(scene, geo) {
    this.scene = scene;
    this.geo = geo;
    this.labels = [];
    this.draw();
    this.createLabels();
  }

  draw() {
    if (this.scene.textures.exists('mud')) { drawArtCourt(this.scene, this.geo); return; }
    const c = this.geo; // plain fallback
    const g = this.scene.add.graphics().setDepth(CONFIG.DEPTH.COURT);
    g.fillStyle(CONFIG.COURT_COLOR, 1);
    g.fillRect(c.left, c.top, c.width, c.height);
    for (const box of Object.values(c.outBox)) {
      g.fillStyle(CONFIG.OUTBOX_COLOR, 1);
      g.fillRect(box.x, box.y, box.w, box.h);
      g.lineStyle(CONFIG.THIN_LINE_WIDTH, CONFIG.LINE_COLOR, 1);
      g.strokeRect(box.x, box.y, box.w, box.h);
    }
    g.lineStyle(CONFIG.THIN_LINE_WIDTH, CONFIG.LINE_COLOR, 1);
    for (const x of [c.baulk.left, c.baulk.right, c.bonus.left, c.bonus.right]) g.lineBetween(x, c.top, x, c.bottom);
    g.lineStyle(CONFIG.LINE_WIDTH, CONFIG.LINE_COLOR, 1);
    g.lineBetween(c.midX, c.top, c.midX, c.bottom);
    g.strokeRect(c.left, c.top, c.width, c.height);
  }

  createLabels() {
    const c = this.geo;
    const half = CONFIG.COURT_W_M / 2;
    const y = c.top + CONFIG.DEBUG_LABEL_INSET;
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
    for (const l of lines) this.addLabel(l.x, y + l.row * CONFIG.DEBUG_LABEL_ROW_GAP, l.text, l.ox, 0);
    this.addLabel(c.midX, c.top - CONFIG.DEBUG_LABEL_OFFSET, `Side line · court ${CONFIG.COURT_W_M} × ${CONFIG.COURT_H_M} m`, 0.5, 1);
    this.addLabel(c.midX, c.bottom + CONFIG.DEBUG_LABEL_OFFSET, 'Side line', 0.5, 0);
    for (const [side, box] of Object.entries(c.outBox)) {
      this.addLabel(box.x + box.w / 2, box.y - CONFIG.DEBUG_LABEL_OFFSET, `Out box (${side})`, 0.5, 1);
    }
  }

  addLabel(x, y, str, originX, originY) {
    this.labels.push(this.scene.add.text(x, y, str, {
      fontFamily: CONFIG.FONT, fontSize: CONFIG.DEBUG_LABEL_SIZE, color: CONFIG.DEBUG_LABEL_COLOR,
      backgroundColor: CONFIG.DEBUG_LABEL_BG, padding: CONFIG.DEBUG_LABEL_PAD,
    }).setOrigin(originX, originY).setDepth(CONFIG.DEPTH.DEBUG));
  }

  setDebug(on) {
    for (const l of this.labels) l.setVisible(on);
  }
}
