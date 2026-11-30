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
};
