// ALL tunable values live here (CLAUDE.md §17). Never hardcode numbers elsewhere.
export const CONFIG = {
  // Canvas
  GAME_W: 1280, GAME_H: 720,
  BG_COLOR: '#1a1410',

  // Court (metres, scaled by PX_PER_M)
  PX_PER_M: 60,
  COURT_W_M: 13, COURT_H_M: 10,
  BAULK_M: 3.75, BONUS_M: 4.75,

  // Match
  HALF_MINUTES: 4,
  RAID_SECONDS: 30,
  BREATH_SECONDS: 8,

  // Movement
  RAIDER_SPEED: 220,          // px/s at stamina 100, speed stat 10 → scale by stat
  DEFENDER_SPEED: 190,
  LUNGE_SPEED: 480, LUNGE_MS: 180, LUNGE_COOLDOWN_MS: 1200, LUNGE_BREATH_COST: 0.06,

  // Ranges
  GRAB_RANGE: 34, PERFECT_WINDOW_MS: 250,
  TAG_RANGE: 30,
  SAFE_GAP: 70,

  // AI
  AI_RETREAT_BREATH: 0.35,

  // Struggle
  PULL_PER_TAP: 6, HOLD_DRAIN: 18,

  // Stamina
  RAID_STAMINA_COST: 12, STRUGGLE_STAMINA_COST: 8,
  RECOVER_PER_RAID: 4, RECOVER_OUT: 8,

  // Settings
  AUTO_SWITCH: true,

  // Out box ("sitting block") beyond each end line — 7 seats in a column, first out at the top
  OUTBOX_GAP_M: 1,            // distance from the end line
  OUTBOX_W_M: 1.2,
  OUTBOX_SEAT_M: 1,           // vertical space per seated player
  OUTBOX_PAD_M: 0.3,          // padding above the first and below the last seat
  OUTBOX_SEATS: 7,

  // Court drawing (plain shapes until the Art step)
  COURT_COLOR: 0x8a5a33,
  OUTBOX_COLOR: 0x5e3d22,
  LINE_COLOR: 0xffffff,
  LINE_WIDTH: 3,
  THIN_LINE_WIDTH: 2,         // baulk + bonus lines, out-box outline
  DEBUG_LABEL_SIZE: '13px',
  DEBUG_LABEL_COLOR: '#ffe066',
  DEBUG_LABEL_BG: '#000000aa',
  DEBUG_LABEL_PAD: { x: 3, y: 1 },
  DEBUG_LABEL_INSET: 8,       // px inside the top side line for line labels
  DEBUG_LABEL_ROW_GAP: 22,    // px between label rows (end / bonus / baulk)
  DEBUG_LABEL_OFFSET: 4,      // px gap between a label and the line/box it names
  DEBUG_START_ON: false,
};

// Derived court geometry in pixels. Pure (no Phaser) so rules/AI can reuse it.
// Every x for a line is measured from the midline, mirrored for both halves.
export function courtGeometry(c = CONFIG) {
  const m = c.PX_PER_M;
  const w = c.COURT_W_M * m;
  const h = c.COURT_H_M * m;
  const left = (c.GAME_W - w) / 2;
  const top = (c.GAME_H - h) / 2;
  const right = left + w;
  const bottom = top + h;
  const midX = left + w / 2;

  const boxW = c.OUTBOX_W_M * m;
  const boxH = (c.OUTBOX_SEATS * c.OUTBOX_SEAT_M + 2 * c.OUTBOX_PAD_M) * m;
  const boxY = top + (h - boxH) / 2;
  const gap = c.OUTBOX_GAP_M * m;

  return {
    left, right, top, bottom, midX,
    width: w, height: h,
    baulk: { left: midX - c.BAULK_M * m, right: midX + c.BAULK_M * m },
    bonus: { left: midX - c.BONUS_M * m, right: midX + c.BONUS_M * m },
    // Keyed by court side, not team — teams swap sides at half time.
    outBox: {
      left: { x: left - gap - boxW, y: boxY, w: boxW, h: boxH },
      right: { x: right + gap, y: boxY, w: boxW, h: boxH },
    },
  };
}
