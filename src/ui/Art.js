import { CONFIG } from '../config.js';
import { TEAMS } from '../data/teams.js';

// All art is generated: SVG player sprites + canvas textures. Nothing is downloaded.

// Small deterministic RNG so the crowd / mud look the same every match.
export function rng(seed = CONFIG.ART.seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Top-down player facing +x: shadow, small arms, team-coloured body, hair + headband (§14).
export function playerSvg(team) {
  const A = CONFIG.ART;
  const S = A.spriteSize;
  const c = S / 2;
  const r = CONFIG.PLAYER_RADIUS;
  const head = r * 0.5;
  const hx = c + r * 0.12;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${S}" height="${S}" viewBox="0 0 ${S} ${S}">
  <ellipse cx="${c + 2}" cy="${c + 3}" rx="${r}" ry="${r * 0.9}" fill="#000" opacity="0.25"/>
  <circle cx="${c + r * 0.35}" cy="${c - r * 0.92}" r="${r * 0.3}" fill="${A.armColor}" stroke="#1a1008" stroke-width="1"/>
  <circle cx="${c + r * 0.35}" cy="${c + r * 0.92}" r="${r * 0.3}" fill="${A.armColor}" stroke="#1a1008" stroke-width="1"/>
  <circle cx="${c}" cy="${c}" r="${r}" fill="${team.color}" stroke="#1a1008" stroke-width="2"/>
  <path d="M ${c - r * 0.95} ${c} A ${r * 0.95} ${r * 0.95} 0 0 1 ${c} ${c - r * 0.95}" fill="none" stroke="#ffffff" stroke-opacity="0.25" stroke-width="2"/>
  <circle cx="${hx}" cy="${c}" r="${head}" fill="${A.hair}"/>
  <circle cx="${hx}" cy="${c}" r="${head}" fill="none" stroke="${A.headband}" stroke-width="2.4"/>
  <path d="M ${hx - head} ${c - 1.5} L ${hx - head - 5} ${c - 4} M ${hx - head} ${c + 1.5} L ${hx - head - 5} ${c + 4}" stroke="${A.headband}" stroke-width="2" stroke-linecap="round"/>
</svg>`;
}

// Turns the SVG sprites into textures (no loader, no network: SVG → data URL → <img>).
// onProgress(0..1) is called as each one finishes. Resolves when all are ready (failures are skipped,
// so the game falls back to plain circles for that team).
export function loadPlayerSprites(textures, onProgress = () => {}) {
  const S = CONFIG.ART.spriteSize;
  let done = 0;
  return Promise.all(TEAMS.map((t) => new Promise((resolve) => {
    const key = `player-${t.id}`;
    if (textures.exists(key)) { resolve(); return; }
    const img = new Image(S, S);
    const finish = () => { done += 1; onProgress(done / TEAMS.length); resolve(); };
    img.onload = () => { textures.addImage(key, img); finish(); };
    img.onerror = finish;
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(playerSvg(t))}`;
  })));
}

// BootScene.create(): canvas textures (mud, glow, dust, confetti).
export function makeTextures(textures, geo) {
  const A = CONFIG.ART;
  if (!textures.exists('mud')) {
    const tex = textures.createCanvas('mud', geo.width, geo.height);
    const g = tex.getContext();
    const rand = rng();
    const grad = g.createRadialGradient(geo.width / 2, geo.height / 2, 50, geo.width / 2, geo.height / 2, geo.width * 0.7);
    grad.addColorStop(0, A.mudLight);
    grad.addColorStop(0.6, A.mudBase);
    grad.addColorStop(1, A.mudDark);
    g.fillStyle = grad;
    g.fillRect(0, 0, geo.width, geo.height);
    for (let i = 0; i < A.mudPatches; i++) {
      g.fillStyle = rand() < 0.5 ? `rgba(60,35,15,${A.mudPatchAlpha})` : `rgba(255,220,170,${A.mudPatchAlpha * 0.7})`;
      g.beginPath();
      g.ellipse(rand() * geo.width, rand() * geo.height, 20 + rand() * 70, 12 + rand() * 40, rand() * Math.PI, 0, Math.PI * 2);
      g.fill();
    }
    for (let i = 0; i < A.mudSpecks; i++) {
      const v = rand();
      g.fillStyle = v < 0.5 ? `rgba(40,22,8,${0.15 + rand() * 0.2})` : `rgba(255,230,190,${0.08 + rand() * 0.12})`;
      g.fillRect(rand() * geo.width, rand() * geo.height, 1 + rand() * 2, 1 + rand() * 2);
    }
    tex.refresh();
  }
  const radial = (key, size, stops) => {
    if (textures.exists(key)) return;
    const t = textures.createCanvas(key, size, size);
    const g = t.getContext();
    const gr = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    for (const [o, col] of stops) gr.addColorStop(o, col);
    g.fillStyle = gr;
    g.fillRect(0, 0, size, size);
    t.refresh();
  };
  radial('glow', A.glowR * 2, [[0, 'rgba(255,255,255,0.9)'], [0.5, 'rgba(255,255,255,0.35)'], [1, 'rgba(255,255,255,0)']]);
  radial('dust', 16, [[0, 'rgba(200,160,110,0.9)'], [1, 'rgba(200,160,110,0)']]);
  if (!textures.exists('confetti')) {
    const t = textures.createCanvas('confetti', 6, 10);
    const g = t.getContext();
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, 6, 10);
    t.refresh();
  }
}

// Lime-powder line: a few soft, slightly jittered passes.
function limeLine(g, x1, y1, x2, y2, width, rand) {
  const A = CONFIG.ART;
  for (let i = 0; i < A.limePasses; i++) {
    const j = () => (rand() - 0.5) * 2 * A.limeJitter;
    g.lineStyle(width + i * 0.8, A.limeColor, A.limeAlpha / (i + 1) + 0.25);
    g.lineBetween(x1 + j(), y1 + j(), x2 + j(), y2 + j());
  }
}

// The court art is static, so it is drawn once into a texture ('courtArt') and shown as one image —
// Phaser re-builds Graphics geometry every frame, which hundreds of crowd shapes would make costly.
export function drawArtCourt(scene, geo) {
  const D = CONFIG.DEPTH.COURT;
  scene.add.image(geo.left, geo.top, 'mud').setOrigin(0).setDepth(D);
  if (!scene.textures.exists('courtArt')) {
    const g = scene.make.graphics({}, false);
    paintCourt(g, g, geo);
    g.generateTexture('courtArt', CONFIG.GAME_W, CONFIG.GAME_H);
    g.destroy();
  }
  scene.add.image(0, 0, 'courtArt').setOrigin(0).setDepth(D);
}

function paintCourt(g, crowd, geo) {
  const A = CONFIG.ART;
  const rand = rng();
  // Out boxes: darker trodden earth with a lime outline
  for (const box of Object.values(geo.outBox)) {
    g.fillStyle(CONFIG.OUTBOX_COLOR, 0.9);
    g.fillRoundedRect(box.x, box.y, box.w, box.h, 8);
  }
  // Neem tree shadow in the top-left corner (soft leafy blobs)
  const N = A.neem;
  for (let i = 0; i < N.blobs; i++) {
    const a = rand() * Math.PI * 2;
    const d = Math.sqrt(rand()) * N.spread;
    g.fillStyle(N.color, N.alpha * (0.5 + rand() * 0.6));
    g.fillCircle(geo.left + N.x * geo.width + Math.cos(a) * d, geo.top + N.y * geo.height + Math.sin(a) * d * 0.8, 14 + rand() * 26);
  }
  // Lines
  for (const x of [geo.baulk.left, geo.baulk.right, geo.bonus.left, geo.bonus.right]) limeLine(g, x, geo.top, x, geo.bottom, CONFIG.THIN_LINE_WIDTH, rand);
  limeLine(g, geo.midX, geo.top, geo.midX, geo.bottom, CONFIG.LINE_WIDTH, rand);
  limeLine(g, geo.left, geo.top, geo.right, geo.top, CONFIG.LINE_WIDTH, rand);
  limeLine(g, geo.left, geo.bottom, geo.right, geo.bottom, CONFIG.LINE_WIDTH, rand);
  limeLine(g, geo.left, geo.top, geo.left, geo.bottom, CONFIG.LINE_WIDTH, rand);
  limeLine(g, geo.right, geo.top, geo.right, geo.bottom, CONFIG.LINE_WIDTH, rand);
  for (const box of Object.values(geo.outBox)) {
    g.lineStyle(CONFIG.THIN_LINE_WIDTH, A.limeColor, 0.7);
    g.strokeRoundedRect(box.x, box.y, box.w, box.h, 8);
  }

  // Rangoli at the four court corners
  const corners = [[geo.left, geo.top, -1, -1], [geo.right, geo.top, 1, -1], [geo.left, geo.bottom, -1, 1], [geo.right, geo.bottom, 1, 1]];
  for (const [cx0, cy0, sx, sy] of corners) {
    const cx = cx0 + sx * A.rangoliInset;
    const cy = cy0 + sy * A.rangoliInset;
    const R = A.rangoliR;
    for (let p = 0; p < A.rangoliPetals; p++) {
      const a = (p / A.rangoliPetals) * Math.PI * 2;
      g.fillStyle(A.rangoliColors[p % 2 === 0 ? 0 : 1], 0.95);
      g.fillCircle(cx + Math.cos(a) * R * 0.62, cy + Math.sin(a) * R * 0.62, R * 0.32);
      g.fillStyle(A.rangoliColors[3], 0.9);
      g.fillCircle(cx + Math.cos(a + Math.PI / A.rangoliPetals) * R, cy + Math.sin(a + Math.PI / A.rangoliPetals) * R, R * 0.14);
    }
    g.fillStyle(A.rangoliColors[2], 1).fillCircle(cx, cy, R * 0.34);
    g.fillStyle(A.rangoliColors[4], 1).fillCircle(cx, cy, R * 0.12);
  }

  // Crowd silhouettes on both sides (beyond the out boxes) and along the bottom
  const person = (x, y) => {
    const [r0, r1] = A.crowdHeadR;
    const r = r0 + rand() * (r1 - r0);
    crowd.fillStyle(A.crowdColors[Math.floor(rand() * A.crowdColors.length)], A.crowdAlpha);
    crowd.fillEllipse(x, y + r * 1.4, r * 3.2, r * 2);
    crowd.fillStyle(0x24170f, A.crowdAlpha);
    crowd.fillCircle(x, y, r);
  };
  const leftEdge = geo.outBox.left.x - A.crowdGap;
  const rightEdge = geo.outBox.right.x + geo.outBox.right.w + A.crowdGap;
  for (let y = 20; y < CONFIG.GAME_H - 10; y += 26) {
    for (let x = 14 + (y % 52 ? 12 : 0); x < leftEdge - 10; x += 30) person(x + rand() * 6, y + rand() * 6);
    for (let x = rightEdge + 14 + (y % 52 ? 12 : 0); x < CONFIG.GAME_W - 8; x += 30) person(x + rand() * 6, y + rand() * 6);
  }
  for (let x = leftEdge + 20; x < rightEdge - 10; x += 28) person(x + rand() * 8, A.crowdBottomY + 14 + rand() * 6);
}

// Confetti burst from the top of the screen (all out / win).
export function confetti(scene, depth = CONFIG.DEPTH.DEBUG) {
  if (!scene.textures.exists('confetti')) return;
  const F = CONFIG.FX;
  const e = scene.add.particles(0, 0, 'confetti', {
    x: { min: 0, max: CONFIG.GAME_W }, y: -10,
    speedY: { min: F.confettiSpeed[0], max: F.confettiSpeed[1] }, speedX: { min: -F.confettiDrift, max: F.confettiDrift },
    gravityY: F.confettiGravity, rotate: { min: 0, max: 360 }, lifespan: F.confettiLifespan,
    tint: F.confettiColors, emitting: false,
  }).setDepth(depth);
  e.explode(F.confettiCount);
  scene.time.delayedCall(F.confettiLifespan + 200, () => e.destroy());
}
