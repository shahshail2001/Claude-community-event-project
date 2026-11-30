import { CONFIG } from '../config.js';

// A vertical (or horizontal) list of text buttons. Arrow keys / W-S (A-D when horizontal)
// move the focus, ENTER or SPACE presses it; the mouse / touch also works.
// items: [{ label, onSelect, enabled = true }]
export default class ButtonList {
  constructor(scene, items, { x, y, horizontal = false, width = CONFIG.UI.btnW, keys = true } = {}) {
    this.scene = scene;
    this.items = items;
    this.focus = items.findIndex((it) => it.enabled !== false);
    this.buttons = [];
    const U = CONFIG.UI;
    const step = horizontal ? width + U.btnGap : U.btnH + U.btnGap;
    const total = step * (items.length - 1);

    items.forEach((it, i) => {
      const bx = horizontal ? x - total / 2 + i * step : x;
      const by = horizontal ? y : y + i * step;
      const rect = scene.add.rectangle(bx, by, width, U.btnH, U.btnColor).setStrokeStyle(2, U.stroke, 0.6);
      const text = scene.add.text(bx, by, it.label, {
        fontFamily: CONFIG.FONT, fontStyle: 'bold', fontSize: U.btnFont, color: U.text,
      }).setOrigin(0.5);
      rect.setInteractive({ useHandCursor: true });
      rect.on('pointerover', () => this.setFocus(i));
      rect.on('pointerdown', () => this.press(i));
      this.buttons.push({ rect, text });
    });
    this.refresh();

    if (keys) {
      const kb = scene.input.keyboard;
      const prev = horizontal ? ['LEFT', 'A'] : ['UP', 'W'];
      const next = horizontal ? ['RIGHT', 'D'] : ['DOWN', 'S'];
      // Each key press is handled by one list only: a list that becomes visible because of a press
      // (e.g. MENU → SETTINGS) must not also act on that same press.
      const once = (fn) => (event) => {
        if (!this.active() || event?.__kabaddiHandled) return;
        if (event) event.__kabaddiHandled = true;
        fn();
      };
      this.handlers = [
        ...prev.map((k) => [`keydown-${k}`, once(() => this.move(-1))]),
        ...next.map((k) => [`keydown-${k}`, once(() => this.move(1))]),
        ['keydown-ENTER', once(() => this.press(this.focus))],
        ['keydown-SPACE', once(() => this.press(this.focus))],
      ];
      for (const [ev, fn] of this.handlers) kb.on(ev, fn);
      scene.events.once('shutdown', () => this.destroy());
    }
  }

  move(d) {
    if (!this.active()) return;
    const n = this.items.length;
    let i = this.focus;
    for (let k = 0; k < n; k++) {
      i = (i + d + n) % n;
      if (this.items[i].enabled !== false) break;
    }
    this.setFocus(i);
  }

  setFocus(i) {
    if (this.items[i]?.enabled === false) return;
    this.focus = i;
    this.refresh();
  }

  press(i) {
    if (!this.active()) return;
    const it = this.items[i];
    if (!it || it.enabled === false) return;
    it.onSelect?.();
  }

  setLabel(i, label) {
    this.items[i].label = label;
    this.buttons[i].text.setText(label);
  }

  // Only the visible list reacts (lets a scene swap lists without stray key handlers).
  active() {
    return !this.dead && this.buttons[0]?.rect.visible;
  }

  setVisible(v) {
    for (const b of this.buttons) { b.rect.setVisible(v); b.text.setVisible(v); }
  }

  refresh() {
    const U = CONFIG.UI;
    this.buttons.forEach((b, i) => {
      const enabled = this.items[i].enabled !== false;
      b.rect.setFillStyle(i === this.focus ? U.btnFocus : U.btnColor, enabled ? 1 : 0.4);
      b.text.setColor(enabled ? U.text : U.dim);
    });
  }

  destroy() {
    if (this.dead) return;
    this.dead = true;
    if (this.handlers) for (const [ev, fn] of this.handlers) this.scene.input.keyboard?.off(ev, fn);
    for (const b of this.buttons) { b.rect.destroy(); b.text.destroy(); }
  }
}
