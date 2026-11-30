# Kabaddi! — Mitti ka Khel (Full Match Game) — Phaser 4

This file is the complete game spec. Read it fully before every task.

---

## 0. Working rules for Claude (follow strictly)

- Use **Phaser 4 only** (latest 4.x). Before writing Phaser code, read the Phaser 4 agent skills folder
  (`node_modules/phaser/skills/` if present, otherwise the `skills/` folder from the Phaser GitHub repo).
  Do NOT use Phaser 3-only APIs.
- JavaScript ES modules + Vite. No TypeScript, no React, no other game libraries.
- **Every tunable number lives in `src/config.js`.** Never hardcode speeds, timings, sizes or scores.
- Build **one feature per task**. Do not add features that were not asked for in the current task.
- **Shapes first, art last.** Use simple circles/rectangles until the "Art" task.
- Keep files small and focused (one class per file). Prefer clear code over clever code.
- After each task: list what changed, how to test it in the browser, and any known issues.
- **No Claude API, no server, no API key.** The game runs 100% offline in the browser and must
  never make network calls that cost credits. Do not add any.

---

## 1. Tech stack

| Part | Choice |
|---|---|
| Game engine | Phaser 4 (latest 4.x), Arcade Physics |
| Language / build | JavaScript (ES modules), Vite dev server |
| Sound | WebAudio API — generated sounds, no audio files required |

There are **no Claude/AI API features** in this game (removed by the owner to save API credits):
no commentary, no AI captain, no API coach, no API match report, no server.

---

## 2. Project structure

```
kabaddi/
├── CLAUDE.md
├── index.html
├── vite.config.js            ← relative base './' so dist/ works on any static host
├── src/
│   ├── main.js               ← Phaser game config, scene list
│   ├── config.js             ← ALL tunable values
│   ├── data/
│   │   └── teams.js          ← 6 fictional teams + player rosters
│   ├── scenes/
│   │   ├── BootScene.js
│   │   ├── MenuScene.js
│   │   ├── TeamSelectScene.js
│   │   ├── TossScene.js
│   │   ├── MatchScene.js     ← the court + gameplay
│   │   ├── HUDScene.js       ← runs in parallel over MatchScene
│   │   ├── RaidResultScene.js (overlay popup)
│   │   ├── HalfTimeScene.js
│   │   ├── FullTimeScene.js
│   │   ├── PauseScene.js
│   │   └── HowToPlayScene.js
│   ├── entities/
│   │   ├── Player.js         ← base: stats, stamina, sprite, state
│   │   ├── Raider.js         ← raiding behaviour (human or AI-controlled)
│   │   └── Defender.js       ← defending behaviour (human or AI-controlled)
│   ├── systems/
│   │   ├── MatchManager.js   ← clock, halves, raid order, side switch, golden raid
│   │   ├── RaidManager.js    ← raid state machine + rule checks + scoring
│   │   ├── Rules.js          ← pure functions: points, revival, super tackle, all out, do-or-die
│   │   ├── StruggleSystem.js ← tug-of-war when raider is held
│   │   ├── RaiderAI.js
│   │   ├── DefenderAI.js
│   │   ├── TeamAI.js         ← picks AI raider + formation (rule-based)
│   │   ├── InputManager.js   ← keyboard + mobile touch controls
│   │   ├── Stats.js          ← per-match stats for both teams/players
│   │   ├── Audio.js          ← WebAudio sound effects
│   │   ├── HumanDefence.js   ← human defending controls (switch, grab, chain, mash)
│   │   ├── TouchControls.js  ← on-screen joystick + buttons (touch devices)
│   │   └── Coach.js          ← offline half-time tips + match report
│   ├── scenes/CourtView.js   ← court drawing + ` debug labels (helper, not a scene)
│   └── ui/
│       ├── ButtonList.js     ← keyboard/mouse button list for menus
│       ├── RaiderSelectPanel.js
│       ├── StatsTable.js
│       ├── Art.js            ← generated SVG players + canvas textures + court art
│       └── ui.js             ← text/panel helpers + settings storage
├── tests/                    ← `npm test`: Node unit checks for rules, struggle, match flow, stats, coach
```

---

## 3. Game overview

- **Title:** "Kabaddi! — Mitti ka Khel" (Kabaddi: Game of the Soil)
- **View:** top-down court, horizontal. Players are top-down circles/sprites.
- **Modes:**
  1. **Quick Match** (MUST) — human team vs AI team, full match.
  2. **Practice: Raid Challenge** (SHOULD) — 10 raids vs 7 AI defenders, no defending.
  3. **Local 2-Player** (NICE) — same keyboard, P1 vs P2.
- **Difficulty:** Easy / Medium / Hard (affects AI only, see §10).

---

## 4. Teams & players (all fictional — never use real league/franchise names)

Six teams, each with a colour and 7 players:

| Team | Colour |
|---|---|
| Sabarmati Sher | Saffron `#F28C28` |
| Kutch Cheetahs | Sand `#D9B26F` |
| Narmada Nag | River blue `#2E6FB7` |
| Gir Gajraj | Forest green `#2F8F4E` |
| Saurashtra Sandh | Brick red `#B33A2E` |
| Dang Dhol | Purple `#6B3FA0` |

Each roster: 2 Raiders, 2 All-rounders, 2 Corners, 1 Cover-defender (7 on mat, no substitutes).
Use common Indian first names (fictional players).

**Player stats (1–10):** `speed`, `agility`, `strength`, `raidSkill`, `tackleSkill`
**Live values:** `stamina` (0–100), `isOut`, `role`, `jerseyNumber`.
Raiders: high speed/agility/raidSkill. Corners: high tackleSkill/speed. Cover: high strength.

---

## 5. Court (real dimensions, scaled)

- Scale: `PX_PER_M = 60` (config).
- Playing area: 13 m wide (along x) × 10 m tall (along y) → 780 × 600 px, centred in a 1280 × 720 canvas.
- **Midline** splits it into two halves, each 6.5 m deep.
- **Baulk line:** 3.75 m from the midline in each half.
- **Bonus line:** 1 m beyond the baulk line (4.75 m from the midline).
- **End lines** and **side lines** = boundary. Lobbies are not used (simplification).
- **Out box ("sitting block")** beside each team's half: out players sit there in the order they went
  out (this order is the revival order).

```
 Team A half                 |                Team B half
 end  bonus  baulk           |           baulk  bonus  end
  |     ┆      ┆             |             ┆      ┆     |
  |     ┆      ┆             |             ┆      ┆     |
  |     ┆      ┆          midline          ┆      ┆     |
```

---

## 6. Match structure

1. **Team select** → choose your team, opponent, difficulty.
2. **Toss** → animated coin. Winner chooses: raid first OR court side. (AI winner always raids first.)
3. **Two halves**, each `HALF_MINUTES` (default 4) of game clock. Clock runs only while a raid is active.
4. **Teams alternate raids.** The defending team's players stand in formation in their half.
5. **Half time** → teams switch sides; the team that raided second now raids first. Show HalfTimeScene.
6. **Full time** → higher score wins.
7. **Tie (Quick Match)** → **Golden Raid**: each team gets one raid, more points wins; repeat if still tied.

---

## 7. Rules (implement in `Rules.js` as pure functions + `RaidManager.js`)

### Raid basics
- One raider crosses the midline. They must **chant continuously** while in the opponent's half.
- **Raid clock:** `RAID_SECONDS` (30). Raider must be back across the midline before it ends.
- **Breath:** human raider has a breath bar (`BREATH_SECONDS` = 8 at full stamina; scales with
  stamina). Chanting drains it. AI raiders have the same hidden breath bar.

### Raider is OUT if (raiding team gets 0, defending team +1)
- They stop chanting (release SPACE) while in the opponent's half.
- Breath reaches 0 in the opponent's half.
- Raid clock ends while they're in the opponent's half.
- They step outside the boundary.
- They are **tackled** (held and stopped before reaching the midline — see §9).

### Defenders are OUT if
- Touched by the raider (**tag**) and the raider returns safely → each tagged defender out, +1 each.
- They hold the raider during a struggle and the raider still reaches the midline → **all holders out**,
  +1 each, plus any earlier tags.
- They step outside the boundary → out, +1 to raiding team.
- They cross the midline into the raider's half → out, +1 to raiding team.

### Bonus point
- Raider fully crosses the **bonus line** while **6 or 7 defenders** are on court, and returns safely
  (or is tackled — bonus still counts if crossed before the tackle): **+1**.
- Bonus points do **not** revive players.

### Tackle points
- Defending team stops the raider: **+1**.
- **Super tackle:** tackle made when the defending team has **3 or fewer** players on court: **+2**.

### All out
- When every player of a team is out: opponent gets **+2 bonus**, and **all 7** of the all-out team
  return immediately.

### Revival
- For each point a team scores from **tags or tackles** (not bonus, not all-out bonus), one of its out
  players returns, **first out → first back**.

### Empty raids & do-or-die
- An **empty raid** = raider returns safely with 0 points.
- After a team makes **2 consecutive empty raids**, its next raid is **Do-or-Die**: score at least
  1 point or the raider is out. Show a big "DO OR DIE" banner.

### Raid order
- Each team rotates raiders. Human picks their raider from players on court before each raid
  (default = next in rotation; one keypress to accept). AI uses `TeamAI`.
- An out player cannot raid.

---

## 8. Controls

### Human raiding
| Action | Keyboard | Mobile |
|---|---|---|
| Move | WASD / Arrow keys | Left virtual joystick |
| Chant (hold) | SPACE | Hold CHANT button |
| Lunge / toe-touch | SHIFT (short burst, costs breath, 1.2 s cooldown) | DASH button |
| Struggle pull | Mash the key pointing toward the midline | Tap PULL rapidly |

### Human defending
| Action | Keyboard | Mobile |
|---|---|---|
| Move controlled defender | WASD / Arrow keys | Joystick |
| Switch defender | Q / TAB (cycles); auto-switch to nearest if `AUTO_SWITCH` on | Tap a defender |
| Grab / tackle | J (only within `GRAB_RANGE`; 0.25 s timing window gives a "PERFECT" stronger hold) | GRAB button |
| Call chain | K — nearest teammate links hands and moves with you | CHAIN button |
| Struggle hold | Mash the key pointing AWAY from the midline | Tap HOLD rapidly |

Other uninvolved defenders on the human team are controlled by `DefenderAI`.

### General
- ESC = pause. ENTER = confirm in menus.
- **Local 2-Player (NICE):** P1 = WASD + SPACE + SHIFT + J/K/Q; P2 = Arrows + Numpad0 + Numpad1/2/3.

---

## 9. Struggle system (`StruggleSystem.js`)

Starts when a defender successfully grabs the raider in the defenders' half.

- A **tug meter** from 0 (raider stopped → tackled) to 100 (raider touches midline → escapes).
- Starting value = based on the raider's distance to the midline (closer = higher).
- Each frame: `meter -= HOLD_DRAIN * holdersStrength * dt`
- Raider pull taps: `meter += PULL_PER_TAP * raiderStrengthFactor`
- More holders join if they reach the raider during the struggle (chain partners join instantly).
- `holdersStrength = sum(holder.strength/10) * (1 + 0.25 * (holders - 1))`
- Visually: the raider + holders slide together toward/away from the midline; raider's arm stretches.
- If meter hits 100 → **0.5 s slow-motion**, "MIDLINE!" text, all holders out, tags count.
- If meter hits 0 or raider's breath ends → **tackled**.
- **Human defending vs AI raider:** human mashes HOLD; AI raider pulls at a rate based on its
  strength + difficulty.

---

## 10. AI

### RaiderAI (AI team raiding, or AI practice)
States: `APPROACH → PROBE → FEINT → STRIKE → RETREAT`, plus `BONUS_ATTEMPT`, `STRUGGLE`.
- **APPROACH:** walk to the baulk line area.
- **PROBE:** move along y, reading defender positions; pick a **target** (isolated / tired /
  out-of-position defender, preferably a corner).
- **FEINT:** fake toward one side, then switch.
- **STRIKE:** lunge at the target for a touch (hand or toe-touch).
- **RETREAT:** run to midline after a tag, or when breath < `AI_RETREAT_BREATH`, or when 2+ defenders
  close in.
- **BONUS_ATTEMPT:** if 6+ defenders and no one near the bonus line corner, step over it then retreat.
- Do-or-die raid: raider takes more risk (lower retreat threshold, targets corners).

### DefenderAI (AI team defending, and human team's uncontrolled defenders)
States: `HOLD → STALK → ATTACK / CHAIN / RETREAT → HOLDING → OUT`.
- **HOLD:** stay in formation slot; mirror raider's y movement.
- **STALK:** raider past baulk line → close the gap carefully, keep `SAFE_GAP`.
- **RETREAT:** raider lunges toward you → back off (avoid tags).
- **ATTACK:** dash to grab when any is true: raider's back turned while close; raider breath < 30%;
  2+ teammates within reach; random roll vs `aggression`.
- **CHAIN:** two neighbouring defenders link and attack together (+strength in struggle).
- Defenders avoid the midline and boundaries (stepping out = out).
- Personality per defender: `aggression`, `reactionDelayMs`, from stats + difficulty.

### Formations (enum)
`standard`, `deep_corners`, `high_press`, `chain_left`, `chain_right`, `bait_center`.
Each formation = 7 slot positions (in metres from midline) defined in `config.js`.

### TeamAI (rule-based)
- Pick raider: best available `raidSkill` weighted by stamina; do-or-die → best raider.
- Pick formation: if opponent raider is fast → `deep_corners`; if few defenders left → `deep_corners`;
  else `standard`.

### Difficulty
| Setting | Easy | Medium | Hard |
|---|---|---|---|
| Defender reaction delay | 700 ms | 450 ms | 250 ms |
| Defender aggression × | 0.7 | 1.0 | 1.3 |
| AI raider pull strength × | 0.8 | 1.0 | 1.25 |
| Chain attack chance | 10% | 25% | 45% |

---

## 11. Stamina

- Each raid costs the raider `RAID_STAMINA_COST` (12); each struggle costs everyone involved 8.
- Players on court not raiding recover `RECOVER_PER_RAID` (4) per raid; out players recover 8.
- Speed multiplier = `0.8 + 0.2 * stamina/100`. Breath duration scales the same way.
- Show stamina in the raider-select panel so the human chooses wisely.

---

## 12. Screens

1. **Boot** — loading bar.
2. **Menu** — Quick Match, Practice, How to Play, Settings (sound on/off, auto-switch defender on/off).
3. **Team Select** — pick your team + opponent + difficulty.
4. **Toss** — coin flip animation, choose raid/side.
5. **Match** — court + HUD.
6. **Raider Select panel** (before each human raid) — 7 player cards with stamina bars.
7. **Raid Result popup** — "SUCCESSFUL RAID +2", "SUPER TACKLE!", "ALL OUT!".
8. **Half Time** — score, key stats, **coach tips** (3 bullet points, picked from the stats by simple rules), "Switch sides" button.
9. **Full Time** — winner banner, scoreboard, stats table, **match report** (template filled from the stats), Play Again / Menu.
10. **Pause** — Resume, Restart, Quit.
11. **How to Play** — rules summary + controls, short animated example.

---

## 13. HUD (`HUDScene`)

- Top centre: **TEAM A 18 – 15 TEAM B**, half indicator (1st/2nd), match clock (mm:ss).
- Raid clock (30 → 0) near the raider's side.
- **Breath bar** above the human raider (green → yellow → red; pulse under 25%).
- "KABADDI KABADDI KABADDI…" speech bubble while chanting (shakes when breath is low).
- Players-on-court dots for each team (7 dots; grey = out).
- Tags this raid: "TAGS: 2", bonus icon when earned.
- Banners: "DO OR DIE", "SUPER TACKLE CHANCE" (≤3 defenders), "ALL OUT!".
- Struggle: tug meter bar between raider and midline.

---

## 14. Art direction (do this only in the Art task)

- **Village mud court:** warm brown ground with subtle noise texture, white lime-powder lines,
  a neem tree shadow in one corner, simple crowd silhouettes on both sides, a few rangoli-style
  decorations at the corners.
- **Players:** top-down SVG — body circle in team colour, headband, jersey number, small arms.
  Raider gets a glow ring. Controlled defender gets an arrow marker.
- **Effects:** dust particles when running/diving, floating "+1" on tags, screen shake on tackles,
  slow-motion on midline escapes, confetti on all out / win.
- Font: "Baloo 2", **bundled** via the `@fontsource/baloo-2` npm package (never load Google Fonts —
  the game makes no network requests).

---

## 15. Audio (`Audio.js`, WebAudio, no files)

- Chant beeps in rhythm; tempo and pitch rise as breath drops.
- Whistle at raid start and end.
- Thud on grab; crowd roar on success; crowd "ohhh" on tackle; drum (dhol) hit on all out.
- Master volume + mute in settings.

---

## 16. Claude features — REMOVED

All Claude API features and the Express server were removed by the owner (limited API credits).
What stays, fully offline and free:
- AI team decisions → `TeamAI` (rule-based, §10).
- Half-time tips → 3 short tips picked from first-half stats (e.g. "Your raids fail on the left side").
- Match report → a short template-filled report with a headline on the Full Time screen.

---

## 17. Config defaults (`src/config.js`)

```js
export const CONFIG = {
  PX_PER_M: 60,
  COURT_W_M: 13, COURT_H_M: 10,
  BAULK_M: 3.75, BONUS_M: 4.75,
  HALF_MINUTES: 4,
  RAID_SECONDS: 30,
  BREATH_SECONDS: 8,
  RAIDER_SPEED: 220,          // px/s at stamina 100, speed stat 10 → scale by stat
  DEFENDER_SPEED: 190,
  LUNGE_SPEED: 480, LUNGE_MS: 180, LUNGE_COOLDOWN_MS: 1200, LUNGE_BREATH_COST: 0.06,
  GRAB_RANGE: 34, PERFECT_WINDOW_MS: 250,
  TAG_RANGE: 30,
  SAFE_GAP: 70,
  AI_RETREAT_BREATH: 0.35,
  PULL_PER_TAP: 6, HOLD_DRAIN: 18,
  RAID_STAMINA_COST: 12, STRUGGLE_STAMINA_COST: 8,
  RECOVER_PER_RAID: 4, RECOVER_OUT: 8,
  AUTO_SWITCH: true,
};
```

---

## 18. Definition of done (check before saying a task is finished)

- No console errors. Runs at 60 fps in Chrome.
- The feature works with keyboard; mobile controls work once the mobile task is done.
- All new numbers are in `config.js`.
- Game makes no network/API calls and works fully offline.
- Rules match §7 exactly (write small unit-style checks in `Rules.js` comments or a test page).
