import { CONFIG, isOutOfBounds } from '../config.js';
import Raider from '../entities/Raider.js';

export const RAID = {
  READY: 'READY',       // players set, whistle about to blow
  APPROACH: 'APPROACH', // raid clock running, raider still in own half
  IN_RAID: 'IN_RAID',   // raider in the opponent's half
  STRUGGLE: 'STRUGGLE', // raider held by defenders
  RESOLVE: 'RESOLVE',   // raid over, result being shown
};

// Reasons a raider is out without being tackled (§7).
export const RAIDER_OUT = {
  CHANT: 'Stopped chanting',
  BREATH: 'Out of breath',
  CLOCK: 'Raid time up',
  BOUNDARY: 'Stepped out',
};

// One raid at a time: state machine, raid clock and the raider-out checks.
// The scene supplies the intent each frame and receives the result via onResolve(result).
export default class RaidManager {
  constructor(scene) {
    this.scene = scene;
    this.state = null;
    this.raider = null;
  }

  // opts: { raidingTeam, defendingTeam, raiderPlayer, onResolve }
  start(opts) {
    this.opts = opts;
    this.raider = new Raider(opts.raiderPlayer, opts.raidingTeam.side);
    this.clockS = CONFIG.RAID_SECONDS;
    this.readyMs = CONFIG.READY_MS;
    this.noChantMs = 0;
    this.result = null;
    this.state = RAID.READY;
  }

  isActive() {
    return this.state === RAID.APPROACH || this.state === RAID.IN_RAID || this.state === RAID.STRUGGLE;
  }

  update(dtS, intent) {
    if (!this.state || this.state === RAID.RESOLVE) return;

    if (this.state === RAID.READY) {
      this.raider.player.stop();
      this.readyMs -= dtS * 1000;
      if (this.readyMs <= 0) this.state = RAID.APPROACH;
      return;
    }

    this.clockS = Math.max(0, this.clockS - dtS);
    this.raider.update(dtS, intent);
    const r = this.raider;

    if (isOutOfBounds(r.x, r.y)) return this.raiderOut(RAIDER_OUT.BOUNDARY);

    if (this.state === RAID.APPROACH) {
      if (r.isInEnemyHalf()) this.state = RAID.IN_RAID;
      // Never crossed before the clock ran out: nothing happened → empty raid.
      else if (this.clockS === 0) return this.finish({ outcome: 'safe', reason: 'Never crossed' });
      return;
    }

    if (this.state === RAID.IN_RAID) {
      if (!r.isInEnemyHalf()) return this.finish({ outcome: 'safe', reason: 'Back safely' });
      this.noChantMs = r.chanting ? 0 : this.noChantMs + dtS * 1000;
      if (this.noChantMs > CONFIG.CHANT_GRACE_MS) return this.raiderOut(RAIDER_OUT.CHANT);
      if (r.breath <= 0) return this.raiderOut(RAIDER_OUT.BREATH);
      if (this.clockS === 0) return this.raiderOut(RAIDER_OUT.CLOCK);
    }
  }

  raiderOut(reason) {
    this.finish({ outcome: 'raider_out', reason });
  }

  finish(partial) {
    this.state = RAID.RESOLVE;
    this.raider.player.stop();
    this.result = {
      ...partial,
      raiderId: this.raider.player.id,
      raidingTeamId: this.opts.raidingTeam.team.id,
      defendingTeamId: this.opts.defendingTeam.team.id,
      breathLeft: this.raider.breath,
      clockLeft: this.clockS,
    };
    this.opts.onResolve(this.result);
  }
}
