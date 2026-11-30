import { CONFIG } from '../config.js';

// Small text/panel helpers shared by the menu scenes.
export function text(scene, x, y, str, size = CONFIG.UI.bodyFont, color = CONFIG.UI.text, bold = false) {
  return scene.add.text(x, y, str, {
    fontFamily: CONFIG.FONT, fontStyle: bold ? 'bold' : 'normal', fontSize: size, color, align: 'center',
  }).setOrigin(0.5);
}

export function title(scene, x, y, str, size = CONFIG.UI.titleFont, color = CONFIG.UI.accent) {
  return text(scene, x, y, str, size, color, true).setStroke('#000000', 6);
}

export function panel(scene, x, y, w, h) {
  return scene.add.rectangle(x, y, w, h, CONFIG.UI.panel, CONFIG.UI.panelAlpha).setStrokeStyle(2, CONFIG.UI.stroke, 0.8);
}

// Settings live in the game registry, saved to localStorage when possible.
const SETTINGS_KEY = 'kabaddi-settings';
export const SETTING_DEFAULTS = { soundOn: true, volume: 0.7, autoSwitch: CONFIG.AUTO_SWITCH };

export function loadSettings(registry) {
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}'); } catch { saved = {}; }
  for (const [k, v] of Object.entries(SETTING_DEFAULTS)) registry.set(k, saved[k] ?? v);
}

export function saveSettings(registry) {
  const out = {};
  for (const k of Object.keys(SETTING_DEFAULTS)) out[k] = registry.get(k);
  try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(out)); } catch { /* private mode etc. */ }
}
