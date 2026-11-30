# Kabaddi! — Mitti ka Khel · Build Guide

Install steps + every prompt to paste into Claude Code, in order.
`CLAUDE.md` (the full game spec) goes in the project root — Claude Code reads it automatically.

---

## PART A — Install on your PC (one time)

| # | Tool | Why | Get it |
|---|---|---|---|
| 1 | **Node.js (LTS)** | Runs the Vite dev server | https://nodejs.org → LTS installer |
| 2 | **Git** | Save after every step, roll back if something breaks | https://git-scm.com (Windows: "Git for Windows" — also lets Claude Code use Bash) |
| 3 | **VS Code** | Editor | https://code.visualstudio.com |
| 4 | **Claude Code** | Builds the game | see commands below |
| 5 | **Claude Code VS Code extension** | Inline diffs inside VS Code | VS Code → Extensions → search "Claude Code" |
| 6 | **Google Chrome** | Run + debug (F12 DevTools) | https://google.com/chrome |

**Install Claude Code**

- Windows (PowerShell):
  ```powershell
  irm https://claude.ai/install.ps1 | iex
  ```
- macOS / Linux / WSL:
  ```bash
  curl -fsSL https://claude.ai/install.sh | bash
  ```
- Then open a **new** terminal and check: `claude --version`

**Check everything works**
```bash
node -v
npm -v
git --version
claude --version
```

**Optional tools**
- Piskel (free, browser) or Aseprite — draw your own sprites
- jsfxr (browser) — extra retro sound effects
- Kenney.nl — free CC0 art/sound packs

---

## PART B — Create the project (10 minutes)

```bash
# 1. Create the Phaser 4 project (choose: JavaScript + Vite template)
npm create @phaserjs/game@latest kabaddi
cd kabaddi
npm install

# 2. Make sure Phaser is the latest 4.x
npm install phaser@latest

# 3. Git
git init
git add .
git commit -m "Empty Phaser 4 project"
```

Now copy **CLAUDE.md** into the `kabaddi/` folder (project root).

Start Claude Code:
```bash
claude
```

---

## PART C — The prompts (paste one at a time)

**Golden rule:** after every step → test in the browser (`npm run dev`) → if it works:
`git add . && git commit -m "step N"` → next prompt. If something breaks, paste the
exact console error to Claude.

Priority labels: **MUST** = core full match · **SHOULD** = makes it great · **NICE** = if time allows.

---

### Step 0 — Kickoff (MUST)
```
Read CLAUDE.md completely, then read the Phaser 4 skills folder (node_modules/phaser/skills/
or the skills/ folder from the Phaser GitHub repo). Don't write game code yet.
1) Summarise the game in 5 bullet points so I know you understood it.
2) Set up the project structure from CLAUDE.md §2 with empty files and the scene list in main.js.
3) Create src/config.js with the defaults from §17.
Then tell me how to run it.
```
✅ Check: `npm run dev` shows a blank Phaser canvas, no console errors.

---

### Step 1 — Court (MUST)
```
Build MatchScene with the court from CLAUDE.md §5: boundary, midline, baulk lines and bonus lines
for both halves, and the two out-box areas. Use plain coloured shapes, positions computed from
config.js in metres × PX_PER_M. Add a debug toggle (key `) that labels each line.
```
✅ Check: lines are symmetric; debug labels show correct distances.

---

### Step 2 — Teams & players on court (MUST)
```
Create src/data/teams.js with the 6 fictional teams and 7-player rosters from §4 (stats 1–10,
roles, jersey numbers, Indian first names). Create entities/Player.js (stats, stamina, isOut,
role) and place both teams on court: the defending team in the `standard` formation slots
(define all formations from §10 in config.js), the raiding team waiting in its own half.
Plain circles in team colours with jersey numbers.
```
✅ Check: 14 players visible, correct colours, defenders in formation.

---

### Step 3 — Human raider movement + chant + breath (MUST)
```
Implement InputManager.js (keyboard only for now) and Raider.js for the human-controlled raider:
movement (speed from stats × stamina), hold SPACE to chant, breath bar that drains only while in
the opponent's half and chanting (§7), lunge on SHIFT with cooldown and breath cost (§8).
Add HUDScene with the breath bar above the raider and the "KABADDI KABADDI…" bubble (§13).
No scoring yet.
```
✅ Check: chant only matters in enemy half; breath drains; lunge works.

---

### Step 4 — Raid state machine + raider-out rules (MUST)
```
Implement RaidManager.js with raid states (READY, APPROACH, IN_RAID, STRUGGLE, RESOLVE) and the
raid clock. Implement all "Raider is OUT" conditions from §7 except tackling (lost chant,
breath 0, raid clock ends, out of bounds). Show a simple RaidResult popup with the outcome,
then reset for the next raid.
```
✅ Check: each OUT condition triggers correctly; a safe return = empty raid.

---

### Step 5 — Tagging + scoring + bonus + revival + all out (MUST)
```
Implement Rules.js as pure functions and use them in RaidManager:
tagging (TAG_RANGE), points only on safe return, bonus point rule (6+ defenders, crossed bonus
line), out players moving to the out box in order, revival (first out → first back, not for
bonus points), all out (+2 and full revival), empty-raid counter and Do-or-Die (§7).
Show score in the HUD. Add a debug overlay listing each team's out-box order.
```
✅ Check: score correct in every case listed in §7. Test all out and do-or-die on purpose.

---

### Step 6 — Defender AI + tackles (MUST)
```
Implement DefenderAI.js with HOLD, STALK, RETREAT, ATTACK and OUT states (§10) using each
defender's stats and the difficulty table. Defenders must avoid the midline and boundaries.
When an attacking defender reaches the raider in the defenders' half → tackle (no struggle yet):
defending team +1, or +2 super tackle if they had 3 or fewer players on court.
```
✅ Check: defenders feel alive, not robotic; super tackle works.

---

### Step 7 — Struggle system (MUST — the signature mechanic)
```
Implement StruggleSystem.js exactly as CLAUDE.md §9: tug meter, raider mashes toward the
midline, holders drain the meter, more holders can join, holders + raider slide together.
Success → 0.5s slow motion, "MIDLINE!" text, all holders out + tags count. Fail → tackle.
Show the tug meter in the HUD. Replace the instant tackle from Step 6 with this.
```
✅ Check: escaping with 1 holder is possible; with 3 holders it's very hard.

---

### Step 8 — AI raider + human defending (MUST)
```
Implement RaiderAI.js (APPROACH, PROBE, FEINT, STRIKE, RETREAT, BONUS_ATTEMPT, STRUGGLE from §10)
for the AI team's raids. Implement human defending controls from §8: control one highlighted
defender, Q/TAB to switch, auto-switch to nearest if AUTO_SWITCH, J to grab (with PERFECT timing
window), K to call a chain partner, and mashing to hold during a struggle against the AI raider.
Other human-team defenders use DefenderAI.
```
✅ Check: you can defend and tackle the AI raider; AI raider sometimes tags and escapes.

---

### Step 9 — Full match flow (MUST)
```
Implement MatchManager.js and the scenes from §12: Menu → Team Select → Toss → Match →
Half Time (switch sides, raid order swap) → Full Time, plus Pause (ESC). Teams alternate raids,
match clock runs only during raids (HALF_MINUTES), Golden Raid on a tie (§6).
Add the Raider Select panel before each human raid (§12.6) and TeamAI.js for AI raider/formation
choice. Implement stamina from §11.
```
✅ Check: a full match can be played start to finish; sides switch at half time.
**🎉 At this point you have a complete Kabaddi game.**

---

### Step 10 — Stats (SHOULD)
```
Implement Stats.js: per team and per player — raid points, tackle points, bonus, successful /
failed / empty raids, super tackles, all outs, struggles won/lost, which side of the court each
raid attacked. Show a stats table on Half Time and Full Time screens.
```

---

### Step 11 — Claude server — REMOVED
No server and no API (saves credits). Skip this step.

---

### Step 12 — Commentator — REMOVED
Live commentary was dropped. Skip this step (the number is kept so later steps don't shift).

---

### Step 13 — AI Captain — REMOVED
The AI team uses the rule-based TeamAI from Step 9. Skip this step.

---

### Step 14 — Half-time tips + Match report, offline (SHOULD)
```
On HalfTimeScene show 3 short tips picked from the first-half stats by simple rules. On
FullTimeScene show a short template-filled match report with a headline. No API calls.
```

---

### Step 15 — Audio (SHOULD)
```
Implement Audio.js from §15 using WebAudio only: chant rhythm that speeds up as breath drops,
whistle, grab thud, crowd roar, crowd groan, dhol hit on all out. Add mute + volume in Settings.
```

---

### Step 16 — Art + juice (SHOULD)
```
Apply the art direction from §14: village mud court with texture, lime lines, neem shadow,
crowd silhouettes, rangoli corners, top-down SVG players with headbands and numbers, raider glow,
controlled-defender arrow, dust particles, floating +1, screen shake on tackles, confetti on all
out / win, Baloo 2 font. Keep gameplay unchanged.
```

---

### Step 17 — Mobile controls (NICE)
```
Add touch controls from §8: left virtual joystick, CHANT, DASH, GRAB, CHAIN buttons, tap a
defender to select, rapid-tap PULL/HOLD during struggles. Show them only on touch devices.
Make the canvas scale to fit any screen (Phaser Scale FIT, landscape).
```

---

### Step 18 — Practice mode + 2-player (NICE)
```
Add Practice: Raid Challenge (10 raids vs 7 AI defenders, best score saved in localStorage
with try/catch) and Local 2-Player mode with the key layout from §8.
```

---

### Step 19 — Final check + build (MUST before demo)
```
Go through CLAUDE.md §18 Definition of Done for the whole game. Fix any console errors, check
every rule in §7, then create a production build and tell me how to deploy the game (static files).
```

---

## PART D — Time plan

| When | Steps |
|---|---|
| **Before the event (home)** | Part A + Part B + Steps 0–2 (practice run) |
| **Event hour 1** | Steps 3–6 |
| **Event hour 2** | Steps 7–9 → full playable match ✅ |
| **Event hour 3** | Steps 10 and 14 (stats, tips, report) |
| **Event hour 4** | Steps 15–16, Step 19, demo rehearsal |
| Later | Steps 17, 18 |

**If you fall behind, cut in this order:** 18 → 17 → 14 → 10 → 15.
**Never cut:** Step 7 (struggle) — it's your demo moment.

---

## PART E — When things go wrong

- **Bug:** "Here's the console error: [paste]. Fix only this, don't change anything else."
- **AI feels dumb/too strong:** "Defenders tackle too easily on Medium. Tune only config.js
  values, explain what you changed."
- **Claude changed too much:** `git checkout .` (undo uncommitted changes) or
  `git reset --hard HEAD~1` (undo last commit — careful).
- **Context getting long:** run `/clear` in Claude Code, then: "Read CLAUDE.md. We finished Steps
  0–N. Continue with Step N+1."

---

## PART F — 2-minute demo script

1. **Hook (15s):** "Kabaddi is India's own sport, born in village mitti — and there's no good game of
   it. We built a full one with Claude."
2. **Play live (45s):** raid → chant → tag two → grabbed → STRUGGLE to the midline → slow-motion.
3. **Defend (20s):** switch defenders, chain, super tackle.
4. **Close (20s):** built with Claude Code + Phaser 4. Show the QR code so the room can play.
