'use strict';
const rewardFrames = [
  [[132, 82, 438, 310], 48, 34],
  [[668, 0, 452, 392], 48, 42],
  [[54, 475, 338, 350], 30, 31],
  [[409, 485, 438, 355], 36, 29],
  [[882, 427, 349, 415], 28, 33],
];
// The painted rim extends past the part that pulls the player under.
const PIT_RADIUS = 38, PIT_WIDTH = 108, PIT_HEIGHT = 28;
const pitFrames = [
  [0, 45, 560, 132],
  [0, 209, 560, 132],
  [0, 369, 560, 132],
  [0, 534, 560, 132],
];
function drawReward(i, x, bottom) {
  const [box, w, h] = rewardFrames[i];
  drawCutout(box, Math.round(x - w / 2), Math.round(bottom - h), w, h);
}
function drawChest() {
  const open = openedChest?.stage === profile.stage && t - openedChest.time < 2;
  const worldX = open ? openedChest.x : profile.chests[profile.stage];
  if (worldX == null) return;
  const x = worldX - cam;
  orb(x, GROUND, 25, 4, '#4526117f');
  drawReward(open ? 1 : 0, x, GROUND + 1);
  g.save();
  if (open) {
    const age = t - openedChest.time;
    g.globalAlpha = Math.min(1, (2 - age) * 3);
    drawReward(2 + treasures.findIndex(item => item.key === profile.treasure), x,
      GROUND - 48 - 27 * Math.min(1, age * 3) + 2 * Math.sin(t * 5));
  } else {
    const y = GROUND - 74 + 2 * Math.sin(t * 4);
    const center = Math.max(cropX + 44, Math.min(cropX + viewWidth - 44, x));
    g.fillStyle = '#322229';
    g.strokeStyle = '#ffda78';
    g.beginPath();
    g.roundRect(center - 40, y - 13, 80, 21, 6);
    g.fill();
    g.stroke();
    g.font = 'bold 12px system-ui';
    g.textAlign = 'center';
    g.fillStyle = '#fff0b9';
    g.fillText(x < center - 40 ? '◀ 보물상자' : x > center + 40 ? '보물상자 ▶' : '상자 베기', center, y + 2);
  }
  g.restore();
}
function safeGround(x, margin = 12) {
  const area = region();
  const gap = PIT_RADIUS + margin;
  const pit = area.traps.find(center => Math.abs(x - center) < gap);
  return pit == null ? x : pit + (x < pit ? -gap : gap);
}
function drawPit(x, center) {
  const colors = region().sandColors;
  drawCutout(pitFrames[profile.stage - 1], x - PIT_WIDTH / 2, GROUND - PIT_HEIGHT / 2,
    PIT_WIDTH, PIT_HEIGHT);
  // Grains of sand spiral down into the opening.
  for (let i = 0; i < 12; i++) {
    const phase = (t * 0.68 + i / 12 + center * 0.013) % 1;
    const angle = 8 * phase + i * 2.4 + center;
    const radius = PIT_RADIUS * (1 - phase);
    orb(x + Math.cos(angle) * radius, GROUND + 3 + Math.sin(angle) * radius * 0.25,
      1.5 - phase, 0.9, colors[i % 2]);
  }
}
function advanceQuicksand(dt) {
  const sink = player.sinking;
  sink.age += dt;
  const progress = Math.min(1, sink.age / 0.95);
  player.x = sink.center + (sink.from - sink.center) * (1 - progress) ** 3;
  player.y = GROUND + 64 * progress ** 1.4;
  if (sink.age < 1.25) return;
  resetPlayer(150);
  cam = 0;
  offerRecord();
  notify('모래늪에서 쓰러졌어요. 다시 출발해요! 늪 앞에서 점프하세요.', 3.6);
}
function drawSinkingHero() {
  g.save();
  g.beginPath();
  g.rect(0, 0, W, GROUND + 5);
  g.clip();
  drawOasisHero(player.x - cam);
  g.restore();
}
function orb(x, y, rx, ry, color) {
  g.fillStyle = color;
  g.beginPath();
  g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  g.fill();
}
function fieldTerrain() {
  const area = region();
  for (const [i, [x, y, w]] of area.ledges.entries()) {
    if (x + w < cam + cropX || x > cam + cropX + viewWidth) continue;
    drawCutout(oasisLedges[i % 2], Math.round(x - cam), y - 1, w, 23);
  }
  for (const x of area.traps) {
    const left = Math.round(x - cam);
    if (left < cropX - PIT_WIDTH / 2 || left > cropX + viewWidth + PIT_WIDTH / 2) continue;
    drawPit(left, x);
  }
}
function checkHazard() {
  const p = player;
  if (p.sinking || p.y < GROUND || !p.ground) return;
  const center = region().traps.find(x => Math.abs(p.x - x) < PIT_RADIUS);
  if (center == null) return;
  p.sinking = { center, from: p.x, age: 0 };
  p.hp = p.inv = p.swing = p.vy = 0;
  p.ground = p.moving = false;
  clearInput();
  effects = [];
  tone(115, 0.35, 'triangle');
  tone(68, 0.5, 'triangle', 0.25);
  notify('모래늪에 빠졌어요!', 1.25);
}
