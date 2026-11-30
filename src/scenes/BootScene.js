import * as Phaser from 'phaser';

// TEMPORARY routing: jumps straight to the court so each step can be tested.
// Step 9 replaces this with the loading bar → Menu → Team Select → Toss flow.
export default class BootScene extends Phaser.Scene {
  constructor() {
    super('BootScene');
  }

  create() {
    this.scene.start('MatchScene');
  }
}
