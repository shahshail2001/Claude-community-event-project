import { CONFIG } from '../config.js';

const ROWS = [
  ['Raid points', (t) => t.raidPoints],
  ['Tackle points', (t) => t.tacklePoints],
  ['Bonus points', (t) => t.bonusPoints],
  ['All-out points', (t) => t.allOutPoints],
  ['Other (fouls / raider errors)', (t) => t.otherPoints],
  ['Raids: successful / failed / empty', (t) => `${t.successful} / ${t.failed} / ${t.empty}`],
  ['Super tackles', (t) => t.superTackles],
  ['All outs inflicted', (t) => t.allOuts],
  ['Struggles won / lost', (t) => `${t.strugglesWon} / ${t.strugglesLost}`],
  ['Raids attacked L / C / R', (t) => `${t.sides.left.raids} / ${t.sides.centre.raids} / ${t.sides.right.raids}`],
];

// Two-column team stats table + top scorers. byTeam: { id: teamStats }, teams: [{ id, short, color }]
export function drawStatsTable(scene, byTeam, teams, top, y0 = CONFIG.STATS_TABLE.y) {
  const S = CONFIG.STATS_TABLE;
  const style = (color, bold = false) => ({ fontFamily: CONFIG.FONT, fontSize: S.font, color, fontStyle: bold ? 'bold' : 'normal' });
  const [a, b] = teams;
  scene.add.text(S.colA, y0, a.short, style(a.color, true)).setOrigin(0.5, 0);
  scene.add.text(S.colB, y0, b.short, style(b.color, true)).setOrigin(0.5, 0);
  ROWS.forEach(([label, f], i) => {
    const y = y0 + (i + 1) * S.rowH;
    scene.add.text(S.labelX, y, label, style(CONFIG.UI.dim)).setOrigin(1, 0);
    scene.add.text(S.colA, y, String(f(byTeam[a.id])), style(CONFIG.UI.text)).setOrigin(0.5, 0);
    scene.add.text(S.colB, y, String(f(byTeam[b.id])), style(CONFIG.UI.text)).setOrigin(0.5, 0);
  });
  if (!top) return y0 + (ROWS.length + 1) * S.rowH;
  const y = y0 + (ROWS.length + 1.5) * S.rowH;
  const line = (t) => `${t.short} top: ${top[t.id].filter((p) => p.points > 0).map((p) => `${p.name} ${p.points}`).join(', ') || '—'}`;
  scene.add.text(CONFIG.GAME_W / 2, y, `${line(a)}     ${line(b)}`, style(CONFIG.UI.accent)).setOrigin(0.5, 0);
  return y + S.rowH;
}
