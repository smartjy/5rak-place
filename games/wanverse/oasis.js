'use strict';

// Transparent atlas rectangles in source pixels, ordered by pose.
const oasisHeroes = [
  [
    [46, 12, 260, 339],
    [383, 16, 307, 324],
    [775, 12, 237, 338],
    [1091, 26, 333, 318],
  ],
  [
    [54, 369, 258, 343],
    [392, 367, 307, 332],
    [790, 373, 220, 338],
    [1087, 388, 335, 320],
  ],
  [
    [42, 730, 274, 346],
    [383, 728, 316, 337],
    [766, 730, 243, 344],
    [1079, 743, 344, 333],
  ],
];
const oasisCreatures = {
  boar: [
    [95, 26, 242, 256],
    [475, 23, 280, 251],
    [857, 35, 342, 254],
  ],
  crow: [
    [55, 314, 273, 284],
    [419, 397, 423, 173],
    [888, 386, 313, 229],
  ],
  jumper: [
    [55, 635, 273, 255],
    [433, 648, 334, 240],
    [852, 627, 340, 228],
  ],
  guardian: [
    [39, 918, 334, 309],
    [428, 911, 348, 299],
    [823, 918, 409, 313],
  ],
};
const oasisGear = [
  [148, 59, 331, 145],
  [685, 43, 469, 169],
  [82, 283, 489, 86],
  [746, 234, 348, 180],
  [177, 458, 269, 127],
  [755, 430, 320, 189],
  [83, 661, 468, 93],
  [659, 625, 519, 166],
  [178, 834, 267, 128],
  [734, 803, 362, 196],
  [52, 1044, 534, 97],
  [647, 1000, 556, 186],
];
const oasisLedges = [
  [34, 129, 1187, 147],
  [34, 349, 1187, 156],
];
const oasisCactus = [89, 842, 374, 341],
  oasisGate = [598, 550, 587, 637];

function oasisPortrait(index) {
  const [x, y, w, h] = oasisHeroes[index][0];
  const style =
    'aspect-ratio:' +
    w +
    '/' +
    h +
    ';background-size:' +
    (100 * 1448) / w +
    '% auto;' +
    'background-position:' +
    (100 * x) / (1448 - w) +
    '% ' +
    (100 * y) / (1086 - h) +
    '%';
  return '<span class="oasis-portrait" aria-hidden="true" style="' + style + '"></span>';
}

const gearLengths = [32, 43, 58, 37, 24, 38, 65, 49, 31, 44, 74, 55];
function shopIcon(index) {
  const [x, y, w, h] = oasisGear[index];
  const size = 1254;
  // Use the same part of the equipment sheet as the character's held item.
  const style =
    'aspect-ratio:' +
    w +
    '/' +
    h +
    ';background-size:' +
    (100 * size) / w +
    '% auto;' +
    'background-position:' +
    (100 * x) / (size - w) +
    '% ' +
    (100 * y) / (size - h) +
    '%';
  return '<span class="shop-art" aria-hidden="true"><i style="' + style + '"></i></span>';
}

function drawOasisHero(x) {
  const p = player;
  const running = p.moving && p.ground;
  const frame = p.swing > 0 ? 3 : !p.ground ? 1 : running ? 1 + (Math.floor(t * 10) % 2) : 0;
  const pose = oasisHeroes[profile.hero][frame];
  const lift = running ? Math.abs(Math.sin(t * 16)) * 2 : 0;
  const height = [55, 52, 54, 51][frame];
  const width = (height * pose[2]) / pose[3];
  // Offsets keep the center of the torso on the collision point, independent of the scarf.
  const anchor = [0.58, 0.62, 0.63, 0.56][frame];
  const handX = [0.88, 0.86, 0.85, 0.94][frame];
  const handY = [0.55, 0.46, 0.52, 0.46][frame];
  if (p.ground) orb(x, p.y, 16, 3, '#70412846');
  g.save();
  g.translate(Math.round(x), Math.round(p.y - lift));
  g.scale(p.face, 1);
  drawCutout(pose, -width * anchor, -height, width, height);
  g.translate(width * (handX - anchor), height * (handY - 1));
  const progress = 1 - Math.max(0, p.swing) / 0.2;
  if (p.swing > 0) {
    g.save();
    g.scale(weapons[profile.weapon].reach / 58, 1);
    g.lineWidth = 4;
    g.strokeStyle = '#fff4c8bc';
    g.lineCap = 'round';
    g.beginPath();
    g.arc(0, 0, 42, -1.25 + progress * 0.6, 0.15 + progress * 0.62);
    g.stroke();
    g.restore();
  }
  const item = oasisGear[profile.weapon];
  const length = gearLengths[profile.weapon];
  const thickness = (length * item[3]) / item[2];
  g.rotate(p.swing > 0 ? -1.05 + progress * 1.53 : -0.67);
  drawCutout(item, -length * 0.16, -thickness / 2, length, thickness);
  g.restore();
}

function drawOasisMonster(m, x, bob) {
  const frames = oasisCreatures[m.kind];
  let frame = 0,
    scale,
    offsetY = 0;
  switch (m.kind) {
    case 'boar':
      frame = m.charge > 0.52 ? 1 : m.charge > 0 ? 2 : 0;
      scale = 36 / 256;
      break;
    case 'crow':
      frame = [0, 1, 2, 1][Math.floor(t * 8 + m.phase) % 4];
      scale = 39 / 284;
      // Pin the breast in place while the wingtips move above and below it.
      offsetY = [3, 0, 10][frame];
      break;
    case 'jumper':
      frame = m.base - m.y > 12 ? 2 : m.base - m.y > 1 ? 1 : 0;
      scale = 38 / 255;
      break;
    case 'guardian':
      frame = m.flash > 0 ? 2 : m.pulse < 0.8 ? 1 : 0;
      scale = 78 / 309;
      break;
  }
  const rect = frames[frame];
  const w = rect[2] * scale,
    h = rect[3] * scale;

  const shadowY = m.kind === 'crow' ? m.base + 10 : m.base;
  orb(x, shadowY + 1, m.kind === 'guardian' ? 35 : 15, 3, '#52382d42');
  g.save();
  g.translate(Math.round(x), Math.round(m.y - bob + offsetY));
  g.scale(m.dir, 1);
  drawCutout(rect, -w / 2, -h, w, h);
  g.restore();
}

function drawOasisPortal(x) {
  orb(x, GROUND + 1, 39, 5, '#4c3a3440');
  drawCutout(oasisGate, x - 40, GROUND - 86, 80, 87);
  g.save();
  g.strokeStyle = '#cbfff6';
  g.lineWidth = 1.5;
  for (let i = 0; i < 2; i++) {
    const phase = (t * 0.53 + i / 2) % 1;
    g.globalAlpha = 0.8 * (1 - phase);
    g.beginPath();
    g.ellipse(x, GROUND - 34, 4 + phase * 15, 6 + phase * 20, 0, 0, Math.PI * 2);
    g.stroke();
  }
  g.restore();
}
