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

  // Ranges — all measured as the gap between two bodies' edges (px). Order: tag < grab < safe gap.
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

  // Draw order (higher = on top)
  DEPTH: { COURT: 0, PLAYERS: 10, DEBUG: 100 },

  // Players (plain circles until the Art step)
  PLAYER_RADIUS: 16,          // px
  PLAYER_OUTLINE_W: 2,
  PLAYER_OUTLINE_COLOR: 0x1a1008,
  JERSEY_FONT_SIZE: '14px',
  STAMINA_MAX: 100,


  // ── Movement & stats (Step 3) ──
  MAX_DT_MS: 50,              // clamp long frames so a tab switch can't teleport anyone
  STAT_FACTOR_MIN: 0.55,      // a stat of 0 → 55 % effect, stat 10 → 100 % (linear between)
  STAMINA_SPEED_MIN: 0.8,     // §11: speed/breath multiplier = 0.8 + 0.2 * stamina/100
  RAIDER_START_D: 1.0,        // m behind own side of the midline where the raider starts
  CHANT_GRACE_MS: 150,        // releasing SPACE for less than this does not count as a lost chant

  // HUD — breath bar + chant bubble (Step 3)
  DEPTH_HUD: 200,
  BREATH_BAR_W: 46, BREATH_BAR_H: 6, BREATH_BAR_OFFSET: 30,   // px above the raider's centre
  BREATH_YELLOW: 0.5, BREATH_RED: 0.25,                     // fractions where the colour changes
  BREATH_PULSE_HZ: 4, BREATH_PULSE_MIN: 0.55,   // alpha range of the low-breath pulse
  BREATH_COLORS: { green: 0x4cd964, yellow: 0xffcc00, red: 0xff3b30, back: 0x000000 },
  BUBBLE_TEXT: 'KABADDI KABADDI KABADDI…',
  BUBBLE_OFFSET: 52,          // px above the raider's centre
  BUBBLE_FONT_SIZE: '15px',
  BUBBLE_SHAKE_PX: 3,         // jitter when breath is low
  BUBBLE_COLOR: '#1a1008', BUBBLE_BG: '#fff8e1', BUBBLE_PAD: { x: 6, y: 3 },

  // ── Raid flow (Step 4) ──
  READY_MS: 900,              // pause before the whistle; raider can't move yet
  RESULT_POPUP_MS: 1800,      // how long the Raid Result popup stays up
  POPUP_W: 520, POPUP_H: 150, POPUP_Y: 300,
  POPUP_BG: 0x120c08, POPUP_BG_ALPHA: 0.88,
  POPUP_TITLE_SIZE: '40px', POPUP_SUB_SIZE: '18px',
  POPUP_TITLE_DY: -22, POPUP_SUB_DY: 30, POPUP_TEXT_PAD: 40,
  RAID_CLOCK_SIZE: '30px', RAID_CLOCK_Y: 690, RAID_CLOCK_DX: 200,   // shown below the raider's half
  RAID_CLOCK_WARN_S: 5, RAID_CLOCK_COLOR: '#ffffff', RAID_CLOCK_WARN_COLOR: '#ff6b5b',

  // ── Scoring rules (Step 5, §7) ──
  BONUS_MIN_DEFENDERS: 6,     // bonus line only counts with 6 or 7 defenders on court
  SUPER_TACKLE_MAX_DEFENDERS: 3,
  TACKLE_POINTS: 1, SUPER_TACKLE_POINTS: 2,
  RAIDER_ERROR_POINTS: 1,     // defenders' point when the raider gets themself out
  ALL_OUT_POINTS: 2,
  DO_OR_DIE_AFTER_EMPTY: 2,   // consecutive empty raids before a Do-or-Die raid
  LUNGE_REACH: 14,            // extra px of reach during a lunge (toe touch)
  OUT_WALK_MS: 600,           // tween to the out box seat
  REVIVE_RETURN_D: 6.0,       // m from midline where revived players walk back to
  TAGGED_ALPHA: 0.55,         // tagged defenders fade until the raid ends

  // HUD — score, dots, tags, banners (Step 5)
  SCORE_Y: 26, SCORE_SIZE: '28px', TEAM_NAME_DX: 150,
  DOTS_Y: 52, DOT_R: 5, DOT_GAP: 14, DOTS_DX: 150, DOT_OUT_COLOR: 0x555555,
  TAGS_SIZE: '20px', TAGS_Y: 690, BONUS_COLOR: '#7CFC8A',
  BANNER_Y: 96, BANNER_SIZE: '34px',
  BANNER_COLORS: { doOrDie: '#FF6B5B', superTackle: '#FFE066' },
  DEBUG_OVERLAY_X: 12, DEBUG_OVERLAY_Y: 600, DEBUG_OVERLAY_SIZE: '12px',

  // ── Difficulty (§10) — affects AI only ──
  DIFFICULTY: {
    easy:   { reactionMs: 700, aggression: 0.7, pull: 0.8,  chainChance: 0.10 },
    medium: { reactionMs: 450, aggression: 1.0, pull: 1.0,  chainChance: 0.25 },
    hard:   { reactionMs: 250, aggression: 1.3, pull: 1.25, chainChance: 0.45 },
  },
  DEFAULT_DIFFICULTY: 'medium',

  // ── Defender AI (Step 6) ──
  AI_DECISION_MS: 250,        // how often a defender re-thinks (plus its reaction delay)
  AI_MIDLINE_MARGIN: 30,      // AI defenders never target closer than this (px) to the midline
  AI_EDGE_MARGIN: 24,         // … or to the boundary (px, beyond their own radius)
  HOLD_MIRROR: 0.3,           // HOLD: fraction of the raider's y offset a defender mirrors
  STALK_RADIUS: 230,          // px: defenders this close to a raider past the baulk line stalk him
  RETREAT_TRIGGER_GAP: 110,   // px gap: a lunge toward a defender inside this makes him back off
  RETREAT_MS: 450,
  RETREAT_DOT: 0.6,           // how directly the lunge must point at the defender (cos of angle)
  ATTACK_RANGE: 120,          // px gap: attacks only start inside this
  ATTACK_BREATH: 0.3,         // raider breath below this → attack
  ATTACK_BACK_TURNED_DOT: -0.3, // raider facing away from the defender (cos) → attack
  SUPPORT_RANGE: 140,         // px gap: teammates this close to the raider count as support
  SUPPORT_NEEDED: 2,
  ATTACK_ROLL: 0.18,          // per decision: chance × aggression to attack anyway
  ATTACK_SPEED_MULT: 1.35,    // dash speed
  ATTACK_MAX_MS: 900,         // give up an attack after this long
  GRAB_BASE: 0.55,            // grab success = base + (tackleSkill − raider agility) × skill
  GRAB_SKILL: 0.06,
  GRAB_LUNGE_PENALTY: 0.12,   // harder to grab a lunging raider
  GRAB_CHAIN_BONUS: 0.15,
  GRAB_MIN: 0.15, GRAB_MAX: 0.9,
  GRAB_FAIL_STUN_MS: 700,     // a defender who misses is stuck (and usually tagged)
  AGGRESSION_BASE: 0.5,       // aggression = (base + tackleSkill/20) × difficulty
  REACTION_AGILITY_PIVOT: 5,  // agility at which the reaction delay is exactly the difficulty's value
  REACTION_AGILITY: 0.03,     // each agility point above 5 shaves 3 % off the reaction delay
  ARRIVE_PX: 2, ARRIVE_EASE: 8,   // AI movers stop within 2 px and slow down over the last few px

  // ── Struggle (Step 7, §9) ──
  STRUGGLE_START_NEAR: 80,    // tug meter start when grabbed right at the midline …
  STRUGGLE_START_FAR: 20,     // … and when grabbed at the end line (linear between)
  HUMAN_PULL_MULT: 1.4,       // a human raider's pull taps count this much more (makes reaching the midline in a hold easier)
  HOLD_PER_TAP: 4,            // a human holder's mash (key away from the midline) per tap
  HOLDER_GROUP_BONUS: 0.25,   // §9: × (1 + 0.25 × (holders − 1))
  PERFECT_STRENGTH_MULT: 1.5, // a PERFECT grab holds this much harder
  PERFECT_METER_BONUS: 15,    // … and starts the meter this much lower
  SLOWMO_MS: 500,             // real time of the midline slow motion
  SLOWMO_SCALE: 0.25,         // game speed during slow motion
  STRUGGLE_JOIN_RANGE: 160,   // px gap: free AI defenders this close rush in to join the hold
  ARM_COLOR: 0xffe0b0, ARM_WIDTH: 5,
  TUG_W: 120, TUG_H: 12, TUG_DY: 46,     // tug meter bar, drawn above the struggle
  TUG_COLORS: { back: 0x000000, raid: 0x7CFC8A, hold: 0xff6b5b, mark: 0xffffff },
  MIDLINE_TEXT_SIZE: '64px', MIDLINE_TEXT_COLOR: '#FFE066',

  // ── Raider AI (Step 8, §10) ──
  AI_APPROACH_D: 3.4,         // m past the midline where the AI raider settles to probe (just short of baulk)
  AI_PROBE_MS: [700, 1500],   // random probe time
  AI_PROBE_AMP: 1.6,          // m of sideways movement while probing
  AI_FEINT_CHANCE: 0.5,
  AI_FEINT_MS: 380,
  AI_FEINT_OFFSET: 1.4,       // m sideways fake
  AI_STRIKE_MAX_MS: 1400,
  AI_LUNGE_GAP: 38,           // px gap at which the AI lunges at its target
  AI_RETREAT_BREATH_DOD: 0.2, // do-or-die: braver
  AI_DANGER_GAP: 60,          // px: 2+ defenders this close → retreat
  AI_DANGER_COUNT: 2,
  AI_CLOCK_MARGIN_S: 2.5,     // retreat when the raid clock is this close to the time needed to get back
  AI_BONUS_CHANCE: 0.45,      // chance to try the bonus when it is open
  AI_BONUS_SAFE_GAP: 110,     // px: no defender this close to the bonus spot
  AI_BONUS_OVERSTEP: 0.45,    // m past the bonus line
  AI_PULL_TPS: 7,             // struggle taps/s at strength 10, medium (× strength factor × difficulty)
  AI_TARGET_W: { isolation: 1.0, tired: 0.8, corner: 0.6, outOfPos: 0.7, near: 0.3, cornerDoD: 1.2 },
  AI_ISOLATION_DEFAULT_M: 3, // a lone defender counts as this isolated (m)
  AI_ARRIVE_M: 0.3, AI_PROBE_PERIOD_MS: 300, AI_BREATH_MARGIN: 0.05, AI_STEER_DEADZONE: 8,

  // ── Human defending (Step 8, §8) ──
  AUTO_SWITCH_IDLE_MS: 600,   // with AUTO_SWITCH: no movement input this long → nearest defender
  GRAB_WHIFF_MS: 400,         // J out of range: can't grab again for this long
  CHAIN_SIDE_GAP: 36,         // px: chain partner stands this far beside you
  MARKER_COLOR: 0xffffff, MARKER_W: 3, MARKER_R: 24, CHAIN_COLOR: 0xffe066,
  PERFECT_TEXT_COLOR: '#7CFC8A', PERFECT_TEXT_SIZE: '28px', PERFECT_TEXT_MS: 700, FLOAT_TEXT_RISE: 30,

  // ── Match flow (Step 9) ──
  BOOT_MS: 700,               // loading-bar fill time
  FONT_WAIT_MS: 1500,         // max wait for the bundled font before showing the menu
  HUMAN_FORMATION: 'standard',
  FAST_RAIDER_SPEED: 9,       // TeamAI: opponent raider this fast → deep_corners
  FEW_DEFENDERS: 4,           // TeamAI: this many or fewer defenders left → deep_corners
  TEAM_AI_STAMINA_WEIGHT: 0.5, // raider pick = raidSkill × (1 − w + w × stamina/100)
  COIN_FLIP_MS: 1500, COIN_R: 70, COIN_SPINS: 9,
  HALF_TEXT_X: 330, CLOCK_X: 950, CLOCK_SIZE: '20px',  // HUD top row (y = SCORE_Y)

  // UI look (plain until the Art step)
  FONT: '"Baloo 2", Arial, sans-serif',  // bundled with @fontsource (no network)
  UI: {
    bg: 0x1a1410, panel: 0x2a1d14, panelAlpha: 0.95, stroke: 0xf2c14e,
    text: '#ffffff', dim: '#9a8a7a', accent: '#F2C14E', good: '#7CFC8A', bad: '#FF6B5B',
    btnW: 300, btnH: 48, btnGap: 14, btnFont: '22px', btnColor: 0x3a2a1c, btnFocus: 0x8a5a33,
    titleFont: '52px', headFont: '28px', bodyFont: '18px', smallFont: '14px',
  },
  CARD_W: 150, CARD_H: 180, CARD_GAP: 12, CARD_Y: 380,
  // Menu-screen layout (px)
  LAYOUT: {
    titleY: 120, subY: 180, menuY: 280, menuW: 380, footerDy: 30,
    bootBarW: 400, bootBarH: 18, bootTitleDy: -60, bootBarDy: 20,
  },
  MODES: { practice: true, twoPlayer: true },
  PRACTICE_RAIDS: 10,         // Practice: Raid Challenge length
  PRACTICE_BEST_KEY: 'kabaddi-practice-best',
  TEAM_SELECT: { rowY: [200, 340, 470], startY: 590, chipW: 150, chipH: 56, chipGap: 14, labelDy: -52, nameDy: 44 },
  TOSS: { coinY: 300, callY: 470, resultY: 430, choiceY: 520 },
  HOW_TO: { titleY: 50, textY: 100, rulesX: 60, controlsX: 680, lineSpacing: 6, backY: 660,
    demo: { x: 760, y: 420, w: 420, h: 160 }, demoR: 12, demoMs: 900 },
  PAUSE_PANEL: { w: 420, h: 330, titleDy: -110, btnDy: -40 },
  END_SCREENS: { titleY: 70, scoreY: 140, lineGap: 34, buttonsY: 670 },

  // ── Stats (Step 10) ──
  STATS_CENTRE_M: 1.5,        // |lateral| under this = the raid attacked the centre
  BIG_RAID_POINTS: 3,         // a raid worth this many points is a "key moment"
  TIPS: { gap: 14, lineH: 26, font: '17px', width: 900 },
  REPORT: { gap: 8, headFont: '22px', bodyFont: '15px', width: 1000, lineSpacing: 3, bodyDy: 30 },

  // ── Mobile touch controls (Step 17, §8) ──
  TOUCH: {
    extraPointers: 3,                 // joystick + held CHANT + one more button at the same time
    zoneW: 460,                       // left part of the screen that starts the joystick
    joyX: 150, joyY: 575, joyR: 72, knobR: 30, deadZone: 0.15,
    btnR: 40, alpha: 0.42, activeAlpha: 0.8, font: '15px',
    // right-hand buttons (x, y): raiding uses chant/dash/mash, defending uses grab/chain/switch/mash
    buttons: {
      chant: [1170, 600], dash: [1060, 640], mash: [1060, 535],
      grab: [1170, 600], chain: [1060, 640], switch: [1170, 495],
    },
    colors: { chant: 0x7cfc8a, dash: 0xffc93c, mash: 0xff6b5b, grab: 0xff6b5b, chain: 0xffe066, switch: 0x9ad0ff },
    pause: [1240, 40], pauseR: 22,
    tapPickR: 40,                     // px: tapping this close to a defender selects him
  },

  // ── Audio (Step 15) — all generated with WebAudio, no files ──
  // ── Art + juice (Step 16, §14) ──
  ART: {
    seed: 1947,                      // fixed seed: the crowd / mud look the same every match
    mudBase: '#9a6a3f', mudDark: '#7a4f2c', mudLight: '#b5835a', mudSpecks: 2600, mudPatches: 26, mudPatchAlpha: 0.045,
    limeColor: 0xf4f1e6, limePasses: 3, limeJitter: 1.2, limeAlpha: 0.55,
    neem: { x: 0.0, y: 0.0, blobs: 34, spread: 150, color: 0x16220c, alpha: 0.2 },
    crowdColors: [0x3b2a22, 0x4a3426, 0x5c3b2b, 0x2f3b4a, 0x5a2e3a, 0x3e4a2a, 0x6b4a2a],
    crowdGap: 8, crowdHeadR: [6, 9], crowdAlpha: 0.9, crowdBottomY: 668,
    rangoliColors: [0xe8336d, 0xffc93c, 0xff7b25, 0x1fb5a3, 0xffffff], rangoliR: 16, rangoliPetals: 8, rangoliInset: 22,
    skin: '#9a6338', hair: '#20140c', headband: '#ffffff', armColor: '#8a5530',
    spriteSize: 48,                  // px texture size for a player (body radius = PLAYER_RADIUS)
    turnRate: 12, turnMinSpeed: 20,   // px/s: slower than this and the sprite keeps its facing
                       // how fast a sprite turns toward its movement (per second)
    glowColor: 0xfff2a8, glowR: 30, glowAlpha: 0.75, glowPulseHz: 2, glowPulse: 0.12,
    arrowColor: 0xffffff, arrowW: 14, arrowH: 12, arrowDy: 30,
    labelStroke: '#000000', labelStrokeW: 3,
  },
  FX: {
    dustMinSpeed: 120, dustPerSec: 14, dustLifespan: 500, dustSpeed: [10, 40], dustScale: [0.6, 0], dustAlpha: [0.55, 0],
    lungeDust: 8,
    plusColor: '#7CFC8A', plusSize: '30px', plusRise: 40, plusMs: 800,
    shakeMs: 220, shakeIntensity: 0.008,
    confettiCount: 90, confettiColors: [0xe8336d, 0xffc93c, 0x1fb5a3, 0x7c4dff, 0xffffff, 0xff7b25],
    confettiLifespan: 2200, confettiSpeed: [150, 420], confettiGravity: 420, confettiDrift: 120,
  },

  AUDIO: {
    chantSlowMs: 340, chantFastMs: 130,   // beep interval at full breath → no breath
    chantLowHz: 440, chantHighHz: 820,    // pitch at full breath → no breath
    chantBeepMs: 70, chantVol: 0.18,
    whistleHz: 2300, whistleMs: 420, whistleVol: 0.22, whistleWobbleHz: 28, whistleWobble: 120,
    thudHz: 140, thudEndHz: 45, thudMs: 220, thudVol: 0.7, thudNoiseHz: 300,
    roarMs: 1300, roarVol: 0.35, roarHz: 900,
    groanMs: 1000, groanVol: 0.3, groanStartHz: 520, groanEndHz: 220,
    dholHz: 95, dholEndHz: 50, dholMs: 380, dholVol: 0.9, dholHits: [0, 160, 320],
  },
  STATS_TABLE: { y: 212, rowH: 21, labelX: 470, colA: 720, colB: 860, font: '16px', topY: 560 },
  VOLUME_STEPS: [0.25, 0.5, 0.7, 1],
  STAMINA_BAR_H: 8,
  POPUP_COLORS: { good: '#7CFC8A', bad: '#FF6B5B', neutral: '#FFE066' },

  // Formation slots (CLAUDE.md §10). Each slot, in metres, from the DEFENDERS' point of view:
  //   d   = depth behind the midline (0 = midline, 6.5 = end line)
  //   lat = sideways offset from the court's centre line; negative = defender's LEFT as they face
  //         the midline, positive = their RIGHT.
  // So the far half is a 180° rotation, not a mirror: "chain_left" is always the defenders' own left.
  // Slots run left corner → right corner; `role` decides which roster player stands there.
  FORMATIONS: {
    standard: [
      { d: 4.2, lat: -4.2, role: 'corner' },
      { d: 4.8, lat: -2.9, role: 'allrounder' },
      { d: 5.3, lat: -1.5, role: 'raider' },
      { d: 5.6, lat: 0, role: 'cover' },
      { d: 5.3, lat: 1.5, role: 'raider' },
      { d: 4.8, lat: 2.9, role: 'allrounder' },
      { d: 4.2, lat: 4.2, role: 'corner' },
    ],
    deep_corners: [
      { d: 5.7, lat: -4.3, role: 'corner' },
      { d: 5.2, lat: -2.8, role: 'allrounder' },
      { d: 5.5, lat: -1.4, role: 'raider' },
      { d: 5.9, lat: 0, role: 'cover' },
      { d: 5.5, lat: 1.4, role: 'raider' },
      { d: 5.2, lat: 2.8, role: 'allrounder' },
      { d: 5.7, lat: 4.3, role: 'corner' },
    ],
    high_press: [
      { d: 3.4, lat: -4.0, role: 'corner' },
      { d: 3.8, lat: -2.7, role: 'allrounder' },
      { d: 4.1, lat: -1.4, role: 'raider' },
      { d: 4.4, lat: 0, role: 'cover' },
      { d: 4.1, lat: 1.4, role: 'raider' },
      { d: 3.8, lat: 2.7, role: 'allrounder' },
      { d: 3.4, lat: 4.0, role: 'corner' },
    ],
    chain_left: [ // left corner + left in stand linked, ready to chain
      { d: 4.4, lat: -3.6, role: 'corner' },
      { d: 4.4, lat: -2.9, role: 'allrounder' },
      { d: 5.0, lat: -1.6, role: 'raider' },
      { d: 5.5, lat: 0, role: 'cover' },
      { d: 5.2, lat: 1.6, role: 'raider' },
      { d: 4.9, lat: 2.9, role: 'allrounder' },
      { d: 4.3, lat: 4.2, role: 'corner' },
    ],
    chain_right: [ // exact lateral mirror of chain_left
      { d: 4.3, lat: -4.2, role: 'corner' },
      { d: 4.9, lat: -2.9, role: 'allrounder' },
      { d: 5.2, lat: -1.6, role: 'raider' },
      { d: 5.5, lat: 0, role: 'cover' },
      { d: 5.0, lat: 1.6, role: 'raider' },
      { d: 4.4, lat: 2.9, role: 'allrounder' },
      { d: 4.4, lat: 3.6, role: 'corner' },
    ],
    bait_center: [ // cover steps forward as bait, the rest sit deep to trap
      { d: 4.4, lat: -4.3, role: 'corner' },
      { d: 5.2, lat: -3.0, role: 'allrounder' },
      { d: 5.6, lat: -1.8, role: 'raider' },
      { d: 3.6, lat: 0, role: 'cover' },
      { d: 5.6, lat: 1.8, role: 'raider' },
      { d: 5.2, lat: 3.0, role: 'allrounder' },
      { d: 4.4, lat: 4.3, role: 'corner' },
    ],
  },

  // Which formation slots to keep, in order, when fewer than 7 players are on court
  // (cover in the centre, then corners, then ins, then covers).
  SLOT_PRIORITY: [3, 0, 6, 1, 5, 2, 4],

  // Raiding team waits in a line in its own half (same slot format as formations)
  WAITING_SLOTS: [
    { d: 5.5, lat: -3.6, role: 'corner' },
    { d: 5.5, lat: -2.4, role: 'allrounder' },
    { d: 5.5, lat: -1.2, role: 'raider' },
    { d: 5.5, lat: 0, role: 'cover' },
    { d: 5.5, lat: 1.2, role: 'raider' },
    { d: 5.5, lat: 2.4, role: 'allrounder' },
    { d: 5.5, lat: 3.6, role: 'corner' },
  ],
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

// Converts a slot {d, lat} (metres, defenders' view) to pixels for a team on `side` ('left'|'right').
// Left-side team faces +x (their right hand points down the screen); right-side team faces -x.
export function slotToPx(slot, side, c = CONFIG, geo = courtGeometry(c)) {
  const m = c.PX_PER_M;
  const cy = geo.top + geo.height / 2;
  if (side === 'left') return { x: geo.midX - slot.d * m, y: cy + slot.lat * m };
  return { x: geo.midX + slot.d * m, y: cy - slot.lat * m };
}

// ── Pure court tests (shared by rules, AI and raid logic) ──
// A player is "in" a half by the position of their centre.
export function sideOfX(x, geo = courtGeometry()) {
  return x < geo.midX ? 'left' : 'right';
}

export function otherSide(side) {
  return side === 'left' ? 'right' : 'left';
}

// Outside the boundary once the centre passes a side line or end line.
export function isOutOfBounds(x, y, geo = courtGeometry()) {
  return x < geo.left || x > geo.right || y < geo.top || y > geo.bottom;
}

// True when the whole body (centre ± radius) is beyond the bonus line of `defendingSide`.
export function isFullyPastBonus(x, radius, defendingSide, geo = courtGeometry()) {
  return defendingSide === 'right' ? x - radius > geo.bonus.right : x + radius < geo.bonus.left;
}

// True when the centre is past the baulk line of `defendingSide` (deeper than the baulk line).
export function isPastBaulk(x, defendingSide, geo = courtGeometry()) {
  return defendingSide === 'right' ? x > geo.baulk.right : x < geo.baulk.left;
}

// Linear stat scaling: stat 0 → STAT_FACTOR_MIN, stat 10 → 1.
export function statFactor(stat, c = CONFIG) {
  return c.STAT_FACTOR_MIN + (1 - c.STAT_FACTOR_MIN) * (stat / 10);
}

// §11: 0.8 + 0.2 * stamina/100 (used for speed and breath duration).
export function staminaFactor(stamina, c = CONFIG) {
  return c.STAMINA_SPEED_MIN + (1 - c.STAMINA_SPEED_MIN) * (stamina / c.STAMINA_MAX);
}
