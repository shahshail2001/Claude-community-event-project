import { CONFIG } from '../config.js';

// On-screen controls for touch devices (§8): left virtual joystick, CHANT (hold), DASH,
// GRAB, CHAIN, SWITCH, and a rapid-tap PULL/HOLD button for struggles; tap a defender to pick him.
// Plugs into InputManager as `virtual`, so touch drives the same intents as the keyboard.
export default class TouchControls {
  constructor(hud, match) {
    this.hud = hud;
    this.match = match;
    this.held = {};
    this.pressed = {};
    this.vec = { x: 0, y: 0 };
    this.joyPointer = null;
    const T = CONFIG.TOUCH;
    hud.input.addPointer(T.extraPointers);

    // Joystick
    this.base = hud.add.circle(T.joyX, T.joyY, T.joyR, 0xffffff, T.alpha * 0.4).setStrokeStyle(3, 0xffffff, T.alpha);
    this.knob = hud.add.circle(T.joyX, T.joyY, T.knobR, 0xffffff, T.activeAlpha);
    hud.input.on('pointerdown', (p) => this.onDown(p));
    hud.input.on('pointermove', (p) => this.onMove(p));
    hud.input.on('pointerup', (p) => this.onUp(p));

    // Buttons
    this.buttons = {};
    const label = { chant: 'CHANT', dash: 'DASH', mash: 'PULL', grab: 'GRAB', chain: 'CHAIN', switch: 'SWITCH' };
    for (const [action, [x, y]] of Object.entries(T.buttons)) {
      const c = hud.add.circle(x, y, T.btnR, T.colors[action], T.alpha).setStrokeStyle(3, 0xffffff, T.activeAlpha)
        .setInteractive();
      const t = hud.add.text(x, y, label[action], {
        fontFamily: CONFIG.FONT, fontStyle: 'bold', fontSize: T.font, color: '#ffffff', stroke: '#000000', strokeThickness: 3,
      }).setOrigin(0.5);
      const down = () => { this.held[action] = true; this.pressed[action] = (this.pressed[action] ?? 0) + 1; c.setAlpha(T.activeAlpha); };
      const up = () => { this.held[action] = false; c.setAlpha(T.alpha); };
      c.on('pointerdown', down);
      c.on('pointerup', up);
      c.on('pointerout', up);
      this.buttons[action] = { c, t };
    }
    const [px, py] = T.pause;
    this.pauseBtn = hud.add.circle(px, py, T.pauseR, 0x000000, T.alpha).setStrokeStyle(2, 0xffffff, T.activeAlpha).setInteractive();
    this.pauseText = hud.add.text(px, py, 'II', { fontFamily: CONFIG.FONT, fontStyle: 'bold', fontSize: T.font, color: '#ffffff' }).setOrigin(0.5);
    this.pauseBtn.on('pointerdown', () => match.pauseMatch());
  }

  hitsButton(p) {
    const T = CONFIG.TOUCH;
    return Object.values(T.buttons).some(([x, y]) => Math.hypot(p.x - x, p.y - y) <= T.btnR);
  }

  onDown(p) {
    const T = CONFIG.TOUCH;
    if (this.hitsButton(p)) return;
    if (this.pickDefender(p)) return;   // a tap on a defender selects him, even inside the joystick zone
    if (p.x < T.zoneW && this.joyPointer === null && p.y > CONFIG.GAME_H / 3) {
      this.joyPointer = p.id;
      this.onMove(p);
    }
  }

  onMove(p) {
    if (p.id !== this.joyPointer) return;
    const T = CONFIG.TOUCH;
    let dx = p.x - T.joyX;
    let dy = p.y - T.joyY;
    const d = Math.hypot(dx, dy);
    if (d > T.joyR) { dx = (dx / d) * T.joyR; dy = (dy / d) * T.joyR; }
    this.knob.setPosition(T.joyX + dx, T.joyY + dy);
    const nx = dx / T.joyR;
    const ny = dy / T.joyR;
    this.vec = Math.hypot(nx, ny) < T.deadZone ? { x: 0, y: 0 } : { x: nx, y: ny };
  }

  onUp(p) {
    if (p.id !== this.joyPointer) return;
    const T = CONFIG.TOUCH;
    this.joyPointer = null;
    this.vec = { x: 0, y: 0 };
    this.knob.setPosition(T.joyX, T.joyY);
  }

  // Tap a defender to control him (when the human team defends).
  pickDefender(p) {
    const hd = this.match.humanDefence;
    if (!hd?.defenders?.length || this.match.isHumanRaid?.()) return false;
    const d = hd.free().find((x) => Math.hypot(x.x - p.x, x.y - p.y) <= CONFIG.TOUCH.tapPickR);
    if (d) hd.setControlled(d);
    return Boolean(d);
  }

  // Only the buttons that matter right now are shown.
  update() {
    const raiding = this.match.isHumanRaid?.();
    const live = Boolean(this.match.activeRaider?.());
    const struggle = this.match.raid?.state === 'STRUGGLE';
    const show = {
      chant: raiding, dash: raiding, mash: struggle,
      grab: !raiding && live, chain: !raiding && live, switch: !raiding && live,
    };
    // chant and grab share a spot (only one is shown at a time), dash and chain too
    for (const [a, b] of Object.entries(this.buttons)) { b.c.setVisible(show[a]); b.t.setVisible(show[a]); }
    this.buttons.mash.t.setText(raiding ? 'PULL' : 'HOLD');
  }

  // ── InputManager "virtual" interface ──
  isDown(action) {
    return Boolean(this.held[action === 'lunge' ? 'dash' : action]);
  }

  take(action) {
    const key = action === 'lunge' ? 'dash' : action;
    const n = this.pressed[key] ?? 0;
    this.pressed[key] = 0;
    return n;
  }

  stick() {
    return this.vec;
  }

  clear() {
    this.pressed = {};
  }
}
