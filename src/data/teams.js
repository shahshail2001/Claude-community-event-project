// Six fictional teams (CLAUDE.md §4). Pure data — no Phaser, no live state.
// Live values (stamina, isOut) live on Player objects, never here.
//
// Roster per team: 2 raiders, 2 all-rounders, 2 corners, 1 cover.
// Stats are 1–10: [speed, agility, strength, raidSkill, tackleSkill].

const p = (name, role, jerseyNumber, [speed, agility, strength, raidSkill, tackleSkill]) => ({
  name, role, jerseyNumber,
  stats: { speed, agility, strength, raidSkill, tackleSkill },
});

const RAW = [
  {
    id: 'sabarmati', name: 'Sabarmati Sher', short: 'SAB', color: '#F28C28', textColor: '#2a1608',
    players: [
      p('Arjun', 'raider', 7, [9, 9, 6, 9, 4]),
      p('Kiran', 'raider', 10, [8, 9, 5, 8, 4]),
      p('Vikram', 'allrounder', 5, [7, 7, 7, 7, 7]),
      p('Harsh', 'allrounder', 11, [7, 6, 7, 6, 7]),
      p('Dhruv', 'corner', 2, [8, 7, 7, 3, 9]),
      p('Manav', 'corner', 3, [7, 7, 6, 4, 8]),
      p('Bhavesh', 'cover', 4, [5, 5, 9, 3, 8]),
    ],
  },
  {
    id: 'kutch', name: 'Kutch Cheetahs', short: 'KUT', color: '#D9B26F', textColor: '#2a1608',
    players: [
      p('Rohan', 'raider', 9, [10, 8, 5, 8, 3]),
      p('Sameer', 'raider', 22, [9, 8, 5, 8, 4]),
      p('Jignesh', 'allrounder', 6, [8, 7, 6, 7, 6]),
      p('Paresh', 'allrounder', 14, [7, 7, 6, 6, 7]),
      p('Nilesh', 'corner', 1, [8, 8, 6, 3, 8]),
      p('Chirag', 'corner', 8, [8, 7, 6, 3, 8]),
      p('Gopal', 'cover', 12, [6, 5, 8, 3, 7]),
    ],
  },
  {
    id: 'narmada', name: 'Narmada Nag', short: 'NAR', color: '#2E6FB7', textColor: '#ffffff',
    players: [
      p('Siddharth', 'raider', 88, [8, 9, 6, 9, 4]),
      p('Aditya', 'raider', 17, [8, 8, 6, 8, 5]),
      p('Mihir', 'allrounder', 3, [7, 7, 7, 7, 7]),
      p('Tushar', 'allrounder', 21, [7, 7, 7, 6, 7]),
      p('Kunal', 'corner', 2, [7, 7, 7, 3, 9]),
      p('Yash', 'corner', 5, [8, 7, 6, 4, 8]),
      p('Ramesh', 'cover', 6, [5, 5, 10, 2, 8]),
    ],
  },
  {
    id: 'gir', name: 'Gir Gajraj', short: 'GIR', color: '#2F8F4E', textColor: '#ffffff',
    players: [
      p('Pranav', 'raider', 23, [9, 8, 7, 8, 4]),
      p('Devansh', 'raider', 4, [8, 8, 6, 8, 4]),
      p('Hitesh', 'allrounder', 10, [6, 6, 8, 6, 8]),
      p('Kartik', 'allrounder', 15, [7, 7, 7, 7, 6]),
      p('Lalit', 'corner', 1, [7, 7, 8, 3, 9]),
      p('Mahesh', 'corner', 7, [7, 6, 8, 3, 9]),
      p('Bharat', 'cover', 9, [5, 4, 10, 2, 9]),
    ],
  },
  {
    id: 'saurashtra', name: 'Saurashtra Sandh', short: 'SAU', color: '#B33A2E', textColor: '#ffffff',
    players: [
      p('Rahul', 'raider', 11, [9, 9, 6, 9, 3]),
      p('Nikhil', 'raider', 19, [9, 8, 5, 8, 4]),
      p('Jay', 'allrounder', 8, [8, 7, 6, 7, 6]),
      p('Vivek', 'allrounder', 13, [7, 6, 7, 6, 7]),
      p('Sagar', 'corner', 3, [8, 8, 6, 3, 8]),
      p('Ajay', 'corner', 6, [8, 7, 7, 4, 8]),
      p('Suresh', 'cover', 5, [6, 5, 9, 3, 8]),
    ],
  },
  {
    id: 'dang', name: 'Dang Dhol', short: 'DAN', color: '#6B3FA0', textColor: '#ffffff',
    players: [
      p('Omkar', 'raider', 27, [9, 9, 5, 9, 3]),
      p('Tejas', 'raider', 2, [8, 9, 6, 8, 4]),
      p('Ganesh', 'allrounder', 7, [7, 7, 7, 7, 7]),
      p('Kishan', 'allrounder', 12, [6, 7, 7, 6, 8]),
      p('Anil', 'corner', 4, [7, 7, 7, 3, 9]),
      p('Dinesh', 'corner', 9, [8, 7, 6, 3, 8]),
      p('Mukesh', 'cover', 1, [5, 5, 9, 3, 8]),
    ],
  },
];

// Add stable ids: "<teamId>-<jersey>" (unique across all teams).
export const TEAMS = RAW.map((t) => ({
  ...t,
  players: t.players.map((pl) => ({ ...pl, id: `${t.id}-${pl.jerseyNumber}` })),
}));

export function getTeam(id) {
  const team = TEAMS.find((t) => t.id === id);
  if (!team) throw new Error(`Unknown team id: ${id}`);
  return team;
}
