import * as Phaser from 'phaser';
// Bundled font files (served by Vite with the game — no Google Fonts request).
import '@fontsource/baloo-2/400.css';
import '@fontsource/baloo-2/700.css';
import { CONFIG } from './config.js';

import BootScene from './scenes/BootScene.js';
import MenuScene from './scenes/MenuScene.js';
import TeamSelectScene from './scenes/TeamSelectScene.js';
import TossScene from './scenes/TossScene.js';
import MatchScene from './scenes/MatchScene.js';
import HUDScene from './scenes/HUDScene.js';
import RaidResultScene from './scenes/RaidResultScene.js';
import HalfTimeScene from './scenes/HalfTimeScene.js';
import FullTimeScene from './scenes/FullTimeScene.js';
import PauseScene from './scenes/PauseScene.js';
import HowToPlayScene from './scenes/HowToPlayScene.js';

// Only the first scene (BootScene) starts automatically.
const config = {
  type: Phaser.AUTO,
  parent: 'game',
  scale: {
    mode: Phaser.Scale.FIT,                 // fit any screen, keep 16:9 (Step 17)
    autoCenter: Phaser.Scale.CENTER_BOTH,
    width: CONFIG.GAME_W,
    height: CONFIG.GAME_H,
  },
  input: { activePointers: 1 + CONFIG.TOUCH.extraPointers },
  backgroundColor: CONFIG.BG_COLOR,
  title: 'Kabaddi! — Mitti ka Khel',
  physics: {
    default: 'arcade',
    arcade: { gravity: { x: 0, y: 0 } },
  },
  scene: [
    BootScene,
    MenuScene,
    TeamSelectScene,
    TossScene,
    MatchScene,
    HUDScene,
    RaidResultScene,
    HalfTimeScene,
    FullTimeScene,
    PauseScene,
    HowToPlayScene,
  ],
};

const game = new Phaser.Game(config);

// Dev-only hook for automated browser checks (stripped from production builds).
if (import.meta.env.DEV) window.__game = game;
