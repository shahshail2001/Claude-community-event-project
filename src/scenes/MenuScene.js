import * as Phaser from 'phaser';
import { CONFIG } from '../config.js';
import ButtonList from '../ui/ButtonList.js';
import { title, text, saveSettings } from '../ui/ui.js';

export default class MenuScene extends Phaser.Scene {
  constructor() {
    super('MenuScene');
  }

  create() {
    const cx = CONFIG.GAME_W / 2;
    const L = CONFIG.LAYOUT;
    title(this, cx, L.titleY, 'KABADDI!');
    text(this, cx, L.subY, 'Mitti ka Khel — the Game of the Soil', CONFIG.UI.headFont, CONFIG.UI.text);

    this.main = new ButtonList(this, [
      { label: 'QUICK MATCH', onSelect: () => this.scene.start('TeamSelectScene', { mode: 'quick' }) },
      { label: 'PRACTICE: RAID CHALLENGE', onSelect: () => this.scene.start('TeamSelectScene', { mode: 'practice' }), enabled: CONFIG.MODES.practice },
      { label: 'LOCAL 2-PLAYER', onSelect: () => this.scene.start('TeamSelectScene', { mode: 'twoPlayer' }), enabled: CONFIG.MODES.twoPlayer },
      { label: 'HOW TO PLAY', onSelect: () => this.scene.start('HowToPlayScene') },
      { label: 'SETTINGS', onSelect: () => this.showSettings(true) },
    ], { x: cx, y: L.menuY, width: L.menuW });

    const onOff = (v) => (v ? 'ON' : 'OFF');
    const r = this.registry;
    this.settings = new ButtonList(this, [
      { label: '', onSelect: () => this.toggle('soundOn') },
      { label: '', onSelect: () => this.cycleVolume() },
      { label: '', onSelect: () => this.toggle('autoSwitch') },
      { label: 'BACK', onSelect: () => this.showSettings(false) },
    ], { x: cx, y: L.menuY, width: L.menuW });
    this.labels = [
      () => `SOUND: ${onOff(r.get('soundOn'))}`,
      () => `VOLUME: ${Math.round(r.get('volume') * 100)}%`,
      () => `AUTO-SWITCH DEFENDER: ${onOff(r.get('autoSwitch'))}`,
    ];
    this.refreshSettings();
    this.showSettings(false);
    this.input.keyboard.on('keydown-ESC', () => this.showSettings(false));

    text(this, cx, CONFIG.GAME_H - L.footerDy, 'Arrow keys + ENTER, or click', CONFIG.UI.smallFont, CONFIG.UI.dim);
  }

  showSettings(on) {
    this.main.setVisible(!on);
    this.settings.setVisible(on);
  }

  toggle(key) {
    this.registry.set(key, !this.registry.get(key));
    saveSettings(this.registry);
    this.refreshSettings();
  }

  cycleVolume() {
    const steps = CONFIG.VOLUME_STEPS;
    const v = this.registry.get('volume');
    const i = steps.findIndex((s) => Math.abs(s - v) < 0.01);
    this.registry.set('volume', steps[(i + 1) % steps.length]);
    saveSettings(this.registry);
    this.refreshSettings();
  }

  refreshSettings() {
    this.labels.forEach((f, i) => this.settings.setLabel(i, f()));
  }
}
