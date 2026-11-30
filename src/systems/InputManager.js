import * as Phaser from 'phaser';

const K = Phaser.Input.Keyboard.KeyCodes;

// Key layouts (§8). 'solo' = one human, both WASD and arrows move.
// 'p1' / 'p2' = Local 2-Player split.
const LAYOUTS = {
  solo: {
    up: [K.W, K.UP], down: [K.S, K.DOWN], left: [K.A, K.LEFT], right: [K.D, K.RIGHT],
    chant: [K.SPACE], lunge: [K.SHIFT], grab: [K.J], chain: [K.K], switch: [K.Q, K.TAB],
  },
  p1: {
    up: [K.W], down: [K.S], left: [K.A], right: [K.D],
    chant: [K.SPACE], lunge: [K.SHIFT], grab: [K.J], chain: [K.K], switch: [K.Q],
  },
  p2: {
    up: [K.UP], down: [K.DOWN], left: [K.LEFT], right: [K.RIGHT],
    chant: [K.NUMPAD_ZERO], lunge: [K.NUMPAD_ONE], grab: [K.NUMPAD_ONE],
    chain: [K.NUMPAD_TWO], switch: [K.NUMPAD_THREE],
  },
};

const ACTIONS = ['up', 'down', 'left', 'right', 'chant', 'lunge', 'grab', 'chain', 'switch'];

// Turns keys (and later touch) into an "intent" each frame, so the human, the AI and
// player 2 all drive Raider/Defender through the same shape:
//   { mx, my, chant, lunge, grab, chain, switch, taps: { up, down, left, right } }
// mx/my are -1..1. lunge/grab/chain/switch are true only on the frame they were pressed.
// taps counts presses since the last read (for struggle mashing).
export default class InputManager {
  constructor(scene, layout = 'solo') {
    this.scene = scene;
    this.keys = {};
    this.pressed = {};
    this.virtual = null; // touch controls plug in here (Step 17)
    this.mashDir = null; // 'left' | 'right': where a touch PULL/HOLD tap counts (set by MatchScene)

    const map = LAYOUTS[layout];
    for (const action of ACTIONS) {
      this.pressed[action] = 0;
      this.keys[action] = map[action].map((code) => {
        const key = scene.input.keyboard.addKey(code, true); // capture: no page scroll / focus jump
        key.on('down', () => { this.pressed[action] += 1; });
        return key;
      });
    }
  }

  isDown(action) {
    return this.keys[action].some((k) => k.isDown) || Boolean(this.virtual?.isDown(action));
  }

  // Consume presses since the last read.
  take(action) {
    const n = this.pressed[action] + (this.virtual?.take(action) ?? 0);
    this.pressed[action] = 0;
    return n;
  }

  read() {
    let mx = (this.isDown('right') ? 1 : 0) - (this.isDown('left') ? 1 : 0);
    let my = (this.isDown('down') ? 1 : 0) - (this.isDown('up') ? 1 : 0);
    const stick = this.virtual?.stick();
    if (stick && (stick.x || stick.y)) { mx = stick.x; my = stick.y; }
    const len = Math.hypot(mx, my);
    if (len > 1) { mx /= len; my /= len; }

    return {
      mx, my,
      chant: this.isDown('chant'),
      lunge: this.take('lunge') > 0,
      grab: this.take('grab') > 0,
      chain: this.take('chain') > 0,
      switch: this.take('switch') > 0,
      taps: this.readTaps(),
    };
  }

  readTaps() {
    const taps = {
      up: this.take('up'), down: this.take('down'),
      left: this.take('left'), right: this.take('right'),
    };
    const mash = this.virtual?.take('mash') ?? 0;
    if (mash && this.mashDir) taps[this.mashDir] += mash;
    return taps;
  }

  // Drop presses made while input wasn't being read (e.g. during a popup).
  clear() {
    for (const action of ACTIONS) this.pressed[action] = 0;
    this.virtual?.clear?.();
  }
}
