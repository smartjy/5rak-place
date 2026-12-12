'use strict';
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
    if (left < cropX - 22 || left > cropX + viewWidth + 22) continue;
    orb(left, GROUND - 1, 16, 3, '#33252c66');
    drawCutout(oasisCactus, left - 16, GROUND - 28, 32, 29);
  }
}
function checkHazard() {
  const area = region(),
    p = player;
  if (p.inv > 0 || p.y < GROUND - 22 || !area.traps.some((x) => Math.abs(p.x - x) < 16)) return;
  p.hp--;
  p.inv = 1.6;
  effect(p.x, p.y - 44, '−1', '#ff967e');
  tone(140, 0.12, 'triangle');
  if (!p.hp) {
    resetPlayer(150);
    offerRecord();
    notify('체력을 회복했어요. ' + area.hazard + ' 위로 점프해 보세요.');
  }
}
