'use strict';
const $ = (id) => document.getElementById(id),
  cv = $('game'),
  g = cv.getContext('2d');
const W = 960,
  H = 420,
  GROUND = 346,
  FIELD = 2240,
  BELL_INTERVAL = 32;
const MAX_LEVEL = 50;
const HP_PER_LEVEL = 2;
const REGEN_SECONDS = 15;
const RESPAWN_SECONDS = 3;
const FIELD_SPAWN_X = 150;
const GATE_PREP_SECONDS = 3;
const GATE_SECONDS = 40;
const GATE_BONUS = 20;
const heroes = [
  {
    name: '로아',
    trait: '씩씩한 성문지기',
    hair: '#8f4e2f',
    cape: '#cb4035',
    line: '모래전갈아, 다시 만나자!',
  },
  {
    name: '핀',
    trait: '호기심 많은 견습생',
    hair: '#533728',
    cape: '#398a71',
    line: '이 무기는 어디까지 닿을까?',
  },
  {
    name: '미루',
    trait: '재치 있는 떠돌이 악사',
    hair: '#bc8542',
    cape: '#885da7',
    line: '검은 반짝, 무릎은 달달!',
  },
];
const weapons = [
  { name: '낡은 철검', cost: 0, damage: 2, reach: 49, delay: 0.34, desc: '빠르고 가볍게 한 번 베기' },
  {
    name: '기사단 장검',
    cost: 30,
    damage: 3,
    reach: 77,
    delay: 0.36,
    desc: '긴 칼날로 멀리 있는 적까지',
  },
  {
    name: '성벽 경비창',
    cost: 60,
    damage: 5,
    reach: 103,
    delay: 0.43,
    desc: '머리 위의 적까지 닿는 창',
  },
  {
    name: '종지기 대망치',
    cost: 90,
    damage: 8,
    reach: 86,
    delay: 0.57,
    desc: '묵직한 한 방으로 주변을 공격',
  },
  {
    name: '매의 단검',
    cost: 115,
    damage: 5,
    reach: 43,
    delay: 0.19,
    style: 'knife',
    desc: '짧고 빠른 연속 베기',
  },
  {
    name: '초승달 도끼',
    cost: 150,
    damage: 11,
    reach: 80,
    delay: 0.49,
    style: 'axe',
    desc: '넓은 도끼날로 앞뒤를 공격',
  },
  {
    name: '수정 장창',
    cost: 190,
    damage: 12,
    reach: 132,
    delay: 0.44,
    style: 'pike',
    desc: '긴 수정 촉으로 높은 적까지 찌르기',
  },
  {
    name: '여명 대검',
    cost: 250,
    damage: 16,
    reach: 105,
    delay: 0.48,
    style: 'great',
    desc: '황금빛 칼날로 넓게 베기',
  },
  {
    name: '서리송곳',
    cost: 285,
    damage: 12,
    reach: 59,
    delay: 0.22,
    style: 'knife',
    tint: '#87f1ff',
    desc: '서리빛 날로 빠른 근접 연타',
  },
  {
    name: '용광로 전투도끼',
    cost: 335,
    damage: 22,
    reach: 96,
    delay: 0.53,
    style: 'axe',
    tint: '#ff9362',
    desc: '불꽃 도끼날로 앞뒤를 크게 베기',
  },
  {
    name: '구름 관통창',
    cost: 400,
    damage: 21,
    reach: 165,
    delay: 0.41,
    style: 'pike',
    tint: '#d0ddff',
    desc: '긴 구름빛 창으로 높은 적 찌르기',
  },
  {
    name: '별조각 대검',
    cost: 480,
    damage: 28,
    reach: 119,
    delay: 0.46,
    style: 'great',
    tint: '#ffc4ff',
    desc: '넓고 강한 별빛 참격',
  },
];
const armors = [
  { name: '작은 방어구', cost: 150, guard: 2 },
  { name: '기본 방어구', cost: 300, guard: 3 },
  { name: '큰 방어구', cost: 500, guard: 5 },
];
const profileKey = 'wanverse-5rak-desert-v1';
const legacyKey = 'wanverse-5rak-oasis-v1';
const launch = new URLSearchParams(location.search);
const desertPreview = launch.get('preview') === 'desert';
const startOasis = !desertPreview && launch.get('stage') === '1';
const treasures = [
  { key: 'speed', name: '바람 장화', label: '이동 속도 +25%' },
  { key: 'jump', name: '날개 용수철', label: '점프력 +20%' },
  { key: 'attack', name: '불꽃 검', label: '공격력 ×1.5' },
];
let profile = {
  hero: -1,
  coins: 0,
  level: 1,
  owned: [0],
  weapon: 0,
  guard: 0,
  armor: -1,
  wins: 0,
  stage: 1,
  cleared: 0,
  defeated: [],
  replays: {},
  chests: {},
  treasure: '',
};
try {
  const current = localStorage.getItem(profileKey);
  const s = JSON.parse(
    current ?? localStorage.getItem(legacyKey),
  );
  if (
    s &&
    Number.isInteger(s.hero) &&
    heroes[s.hero] &&
    Number.isSafeInteger(s.level) &&
    s.level > 0 &&
    Number.isFinite(s.coins) &&
    s.coins >= 0 &&
    Array.isArray(s.owned) &&
    s.owned.includes(s.weapon) &&
    Number.isInteger(s.weapon) &&
    weapons[s.weapon]
  ) {
    for (const key of ['hero', 'coins', 'level', 'owned', 'weapon', 'wins'])
      if (s[key] != null) profile[key] = s[key];
    // Guard is a consumable balance. A scene change must never restore it.
    if (Number.isInteger(s.armor) && armors[s.armor] &&
        Number.isInteger(s.guard) && s.guard > 0 && s.guard <= armors[s.armor].guard) {
      profile.armor = s.armor;
      profile.guard = s.guard;
    }
    if (current) {
      profile.cleared = Number.isInteger(s.cleared) ? Math.min(lastStage, Math.max(0, s.cleared)) : 0;
      profile.stage = Math.min(lastStage, profile.cleared + 1);
      if (s.replays && typeof s.replays === 'object') profile.replays = s.replays;
      if (treasures.some(item => item.key === s.treasure)) profile.treasure = s.treasure;
      for (let n = 1; n <= lastStage; n++) {
        const x = s.chests?.[n];
        if (Number.isFinite(x) && x >= 0 && x <= FIELD) profile.chests[n] = x;
      }
    } else if (s.cleared === 1) {
      // The old desert ended at the first portal. Later biomes were unrelated.
      profile.cleared = 1;
      profile.stage = 2;
      if (Array.isArray(s.defeated)) profile.replays[1] = s.defeated;
    }
    if ((current || s.cleared !== 1) && Array.isArray(s.defeated)) profile.defeated = s.defeated;
  }
} catch {}
if (desertPreview) {
  const stage = Number(launch.get('stage'));
  profile.stage = Number.isInteger(stage) && stage >= 1 && stage <= lastStage ? stage : 1;
  profile.cleared = profile.stage - 1;
  profile.defeated = [];
  profile.chests = {};
  if (profile.hero < 0) profile.hero = 0;
}
let returnField = null;
function save() {
  if (desertPreview) return;
  const data = returnField
    ? {
        ...profile,
        stage: returnField.stage,
        defeated: returnField.defeated,
        replays: { ...profile.replays, [profile.stage]: profile.defeated },
      }
    : profile;
  try {
    localStorage.setItem(profileKey, JSON.stringify(data));
  } catch {}
}
const hero = () => heroes[profile.hero] || heroes[0],
  maxHP = () => 5 + (profile.level - 1) * HP_PER_LEVEL,
  maxGuard = () => armors[profile.armor]?.guard ?? 0,
  levelCost = () => 100 * profile.level;
const canLevelUp = () => profile.level < MAX_LEVEL && profile.coins >= levelCost();
const needsPrevious = (i) => i > 0 && !profile.owned.includes(i - 1);
const player = {
  x: 180,
  y: GROUND,
  vy: 0,
  face: 1,
  hp: maxHP(),
  regenElapsed: 0,
  ground: true,
  inv: 0,
  cool: 0,
  swing: 0,
  moving: false,
  sinking: null,
  respawn: null,
};
const keys = new Set();
let scene = 'lobby',
  modal = '',
  monsters = [],
  effects = [],
  cam = 0,
  t = 0,
  bell = BELL_INTERVAL,
  invited = false,
  wave = 0,
  roundGap = 0,
  toastTime = 0,
  jump = false,
  gatePrep = 0,
  gateTime = 0,
  sound = true,
  audioCtx,
  hillMonsters = [];
const DOOR_X = 265,
  DOOR_HALF = 24;
const GUARDIAN_ID = 2190,
  PORTAL_X = FIELD - 60;
const hillSpawns = {
  boar: [340, 555, 820, 1070, 1240, 1530, 1830, 2100, 445, 930, 1390, 1700],
  jumper: [690, 1450, 1960, 765, 1280, 2030],
};
const stageEnemyCount =
  hillSpawns.boar.length + desertStages[0].birds.length + hillSpawns.jumper.length + 1;
let insideDoor = false;
function visitDoor() {
  const inside = Math.abs(player.x - DOOR_X) <= DOOR_HALF && player.y >= GROUND - 12;
  if (inside && !insideDoor) {
    insideDoor = true;
    shop();
    return;
  }
  insideDoor = inside;
}
function goLobby() {
  if (modal || player.respawn || scene === 'lobby' || profile.hero < 0) return;
  window.FiveRak?.play?.exit();
  if (returnField) {
    profile.replays[profile.stage] = profile.defeated;
    profile.stage = returnField.stage;
    profile.defeated = returnField.defeated;
    ({ hillMonsters, bell, invited } = returnField);
    returnField = null;
  } else if (scene === 'hill') {
    hillMonsters = monsters;
  } else if (scene === 'gate') {
    bell = BELL_INTERVAL;
    invited = false;
  }
  scene = 'lobby';
  insideDoor = false;
  monsters = [];
  cam = 0;
  resetPlayer(440);
  notify('종탑 광장에 도착했어요. 체력을 회복했어요.');
  updateHUD();
}
function goField() {
  if (modal || player.respawn || scene === 'hill' || profile.hero < 0) return;
  if (scene === 'gate') {
    backHill('전장으로 돌아왔어요.');
    return;
  }
  scene = 'hill';
  window.FiveRak?.play?.start(profile.stage);
  monsters = hillMonsters;
  hillMonsters = [];
  resetPlayer(FIELD_SPAWN_X);
  cam = 0;
  notifyStage();
  updateHUD();
}
function enterStage(number) {
  if (
    modal ||
    scene !== 'lobby' ||
    profile.hero < 0 ||
    !Number.isInteger(number) ||
    number < 1 ||
    number > profile.stage
  )
    return;
  if (number === profile.stage) return goField();
  returnField = {
    stage: profile.stage,
    defeated: profile.defeated,
    hillMonsters,
    bell,
    invited,
  };
  profile.stage = number;
  profile.defeated = Array.isArray(profile.replays[number]) ? profile.replays[number] : [];
  bell = BELL_INTERVAL;
  invited = false;
  populateHill();
  hillMonsters = monsters;
  goField();
}
$('map').onclick = openMap;
$('toLobby').onclick = goLobby;
$('toField').onclick = goField;
// Keep a single player across stage changes, including on touch devices.
const musicPlayer = new Audio();
musicPlayer.loop = true;
const musicVolume = 0.48;
musicPlayer.volume = musicVolume;
const bossVictory = new Audio('music/Boss-Victory.mp3');
bossVictory.volume = 0.85;
bossVictory.onplaying = () => { musicPlayer.volume = musicVolume * 0.5; };
bossVictory.onpause = bossVictory.onended = bossVictory.onerror = () => {
  musicPlayer.volume = musicVolume;
};
function playBossVictory() {
  if (!sound || document.hidden || modal) return;
  bossVictory.currentTime = 0;
  bossVictory.play().catch((error) => {
    if (error.name !== 'AbortError') console.warn('보스 처치음 재생 실패', error.name);
  });
}
let musicTrack;
function syncMusic() {
  const track = scene === 'gate' ? 'music/07-Gatewardens.mp3'
    : scene === 'hill' ? region().music : undefined;
  if (!sound || modal || document.hidden || !track) {
    bossVictory.pause();
    musicPlayer.pause();
    return;
  }
  if (musicTrack !== track) {
    musicPlayer.src = track;
    musicTrack = track;
  }
  if (!musicPlayer.paused) return;
  musicPlayer.play().catch((error) => {
    // A direct stage link may be opened before the first user gesture.
    if (error.name !== 'AbortError' && error.name !== 'NotAllowedError')
      console.warn('배경음악을 재생할 수 없어요.', error.name);
  });
}
function unlockMusic() {
  if (musicPlayer.paused && scene !== 'lobby') syncMusic();
}
document.addEventListener('click', unlockMusic);
document.addEventListener('keydown', unlockMusic);

function tone(f, d = 0.12, type = 'sine', delay = 0) {
  if (!sound) return;
  try {
    audioCtx ??= new AudioContext();
    audioCtx.resume();
    const o = audioCtx.createOscillator(),
      v = audioCtx.createGain(),
      n = audioCtx.currentTime + delay;
    o.type = type;
    o.frequency.value = f;
    v.gain.setValueAtTime(0.075, n);
    v.gain.exponentialRampToValueAtTime(0.001, n + d);
    o.connect(v);
    v.connect(audioCtx.destination);
    o.start(n);
    o.stop(n + d);
  } catch {}
}
function notify(msg, secs = 2.6, result = null) {
  wake();
  const notice = $('notice');
  notice.textContent = msg;
  delete notice.dataset.result;
  if (result) {
    notice.dataset.result = result.kind;
    if (result.detail) {
      const detail = document.createElement('small');
      detail.textContent = result.detail;
      notice.append(detail);
    }
  }
  toastTime = secs;
}
const heldControls = new Map();
const stick = $('stick');
let stickPointer = null;
function clearInput() {
  resetStick();
  heldControls.clear();
  for (const button of document.querySelectorAll('.touch .held')) button.classList.remove('held');
  keys.clear();
  jump = false;
}
function openPanel(kind, html) {
  clearInput();
  resetTiming();
  modal = kind;
  window.FiveRak?.play?.pause(true);
  syncMusic();
  $('panel').innerHTML = html;
  $('overlay').hidden = false;
  $('panel').querySelector('button:not(:disabled)')?.focus({ preventScroll: true });
}
function closePanel() {
  if (profile.hero < 0) return;
  if (modal === 'shop' && scene === 'lobby' && insideDoor) {
    player.x = DOOR_X + DOOR_HALF + 16;
    insideDoor = false;
  }
  modal = '';
  window.FiveRak?.play?.pause(!readyToPlay);
  syncMusic();
  $('overlay').hidden = true;
  document.body.classList.remove('choosing');
  clearInput();
  document.activeElement?.blur();
  resetTiming();
  wake();
}
function updateHUD() {
  syncScene();
  paintStatus();
}
function creature(kind, x, y, patrol) {
  const gate = scene === 'gate';
  const area = region();
  const bonus = gate ? (wave - 1) * 2 : 0;
  const hp = area.hp - (kind === 'crow' ? 1 : 0) + bonus + (gate ? Math.min(20, profile.wins * 2) : 0);
  const silver = area.coins + (kind === 'crow' ? 2 : 0) + bonus;
  return {
    kind,
    silver,
    x,
    y,
    home: x,
    base: y,
    dir: Math.random() < 0.5 ? -1 : 1,
    patrol,
    hp,
    max: hp,
    power: area.damage,
    armor: 0,
    hit: 0,
    phase: Math.random() * 5,
    charge: 0,
    wait: 0,
  };
}
function populateHill() {
  // An already defeated guardian marks a completed stage, including older saves.
  if (profile.defeated.includes(GUARDIAN_ID)) {
    // Older saves can have an unopened chest where a new pit now lies.
    const x = profile.chests[profile.stage];
    if (x != null) profile.chests[profile.stage] = safeGround(x, 22);
    monsters = [];
    return;
  }
  const boars = hillSpawns.boar.map((x) => creature('boar', x, GROUND, 74));
  const crows = region().birds.map(([i, x]) => creature('crow', x, region().ledges[i][1] - 10, 45));
  const jumpers = hillSpawns.jumper.map((x) => creature('jumper', x, GROUND, 62));
  monsters = [...boars, ...crows, ...jumpers].filter((m) => !profile.defeated.includes(m.home));
  summonGuardian();
}
function summonGuardian() {
  if (monsters.length || profile.defeated.includes(GUARDIAN_ID)) return;
  const boss = creature('guardian', GUARDIAN_ID, GROUND, 150);
  const stats = region().guardian;
  boss.max = boss.hp = stats.hp;
  boss.silver = stats.coins;
  boss.power = stats.power;
  boss.armor = stats.armor;
  boss.pulse = stats.period - 0.4;
  boss.radius = stats.radius;
  boss.flash = 0;
  resetBolt(boss);
  monsters.push(boss);
}
function notifyStage() {
  notify(stageName() + ' · 모래늪에 빠지면 즉사해요! 점프로 건너세요.', 3.6);
}
function portalOpen() {
  return scene === 'hill' && !monsters.length && profile.defeated.includes(GUARDIAN_ID);
}
function insidePortal(x, y) {
  return Math.abs(x - PORTAL_X) <= 20 && y >= GROUND - 64;
}
function enterPortal() {
  if (modal || !portalOpen() || !insidePortal(player.x, player.y) || profile.hero < 0) return;
  const cleared = profile.stage;
  window.FiveRak?.play?.pass(!!returnField || cleared === lastStage);
  delete profile.chests[cleared];
  openedChest = null;
  tone(620, 0.16);
  tone(930, 0.24, 'sine', 0.1);
  if (returnField) {
    goLobby();
    delete profile.replays[cleared];
    save();
    notify('1-' + cleared + ' 재도전 성공! ' + stageName() + '에서 이어갈 수 있어요.', 4);
    return;
  }
  profile.cleared = cleared;
  profile.defeated = [];
  bell = BELL_INTERVAL;
  invited = false;
  if (cleared === lastStage) {
    // Keep the final stage replayable. Never increment past world 1.
    resetPlayer(FIELD_SPAWN_X);
    populateHill();
    goLobby();
    save();
    showVictory();
    offerRecord(true);
    return;
  }
  profile.stage++;
  window.FiveRak?.play?.start(profile.stage);
  save();
  resetPlayer(FIELD_SPAWN_X);
  cam = 0;
  populateHill();
  notifyStage();
  updateHUD();
}
function addWave() {
  wave++;
  monsters = [];
  for (let i = 0; i < 2 + wave; i++)
    monsters.push(creature('boar', Math.min(925, 600 + i * 65), GROUND, 50));
  roundGap = 0;
  notify(wave === 1 ? '' : '성문 전투 · ' + wave + '번째 무리');
}
function enterGate() {
  if (modal || player.respawn || !invited || scene !== 'hill') return;
  hillMonsters = monsters;
  scene = 'gate';
  window.FiveRak?.play?.action('gate');
  wave = 0;
  gatePrep = GATE_PREP_SECONDS;
  gateTime = GATE_SECONDS;
  invited = false;
  cam = 0;
  resetPlayer(125);
  addWave();
  updateHUD();
}
function resetPlayer(x) {
  Object.assign(player, {
    x,
    y: GROUND,
    vy: 0,
    hp: maxHP(),
    regenElapsed: 0,
    ground: true,
    inv: 1.3,
    cool: 0,
    swing: 0,
    sinking: null,
    respawn: null,
  });
  clearInput();
  effects = [];
  // A suspended encounter must never resume with a shot on top of the hero.
  for (const m of monsters) if (m.kind === 'guardian') resetBolt(m);
}
function backHill(msg, result = null) {
  scene = 'hill';
  bell = BELL_INTERVAL;
  invited = false;
  resetPlayer(FIELD_SPAWN_X);
  monsters = hillMonsters;
  hillMonsters = [];
  cam = 0;
  notify(msg, 4, result);
  updateHUD();
}
function rewardWin() {
  profile.coins += GATE_BONUS;
  profile.wins++;
  save();
  backHill('승리!', { kind: 'win', detail: '보너스 은화 +' + GATE_BONUS + '닢' });
  tone(660, 0.3);
  tone(880, 0.5, 'sine', 0.19);
}
function shop() {
  if (scene !== 'lobby' || profile.hero < 0 || modal) return;
  const weaponRows = weapons.map((weapon, i) =>
    `<div class="row item">
      ${shopIcon(i)}
      <div><b>${weapon.name}</b><small id="weaponInfo${i}"></small></div>
      <button id="weaponBuy${i}" data-buy="${i}"></button>
    </div>`).join('');
  const armorRows = armors.map((armor, i) =>
    `<div class="row item armor-item">
      ${armorIcon(i)}
      <div><b>${armor.name}</b><small>방어 ${armor.guard} · 일회용</small><small id="armorInfo${i}"></small></div>
      <button id="armorBuy${i}" data-armor="${i}"></button>
    </div>`).join('');
  openPanel('shop', `
    <div class="emporium">
      <div class="merchant" aria-hidden="true"></div>
      <div class="inventory">
        <div class="row shop-heading">
          <div><h2>종탑 아래 상점</h2><p class="wallet" id="shopWallet" aria-live="polite"></p></div>
          <button data-close>돌아가기</button>
        </div>
        <div class="shop-tabs" role="group" aria-label="상품 종류">
          <button data-category="weapons" aria-pressed="true">무기</button>
          <button data-category="level" aria-pressed="false">레벨업</button>
          <button data-category="armor" aria-pressed="false">방어구</button>
        </div>
        <div class="stock" id="shopStock">
          <section data-stock="weapons">${weaponRows}</section>
          <section data-stock="level" hidden>
            <div class="level-card">
              <span class="level-star" aria-hidden="true">✦</span>
              <b id="levelStats"></b><span id="nextHP"></span>
            </div>
            <div class="row item">
              <span class="shop-art star" aria-hidden="true">✦</span>
              <div><b id="levelOffer"></b><small id="levelInfo"></small></div>
              <button id="levelBuy" data-level></button>
            </div>
          </section>
          <section data-stock="armor" hidden>
            ${armorRows}
            <p class="armor-note">방어구는 한 번에 하나만 쓸 수 있어요. 로비에 다녀와도 남은 방어는 그대로예요. 다 쓰면 다시 살 수 있어요.</p>
          </section>
        </div>
      </div>
    </div>`);
  updateShop();
}
function selectCategory(category) {
  for (const button of $('panel').querySelectorAll('[data-category]'))
    button.setAttribute('aria-pressed', String(button.dataset.category === category));
  for (const section of $('shopStock').children)
    section.hidden = section.dataset.stock !== category;
  $('shopStock').scrollTop = 0;
}
function buyArmor(i) {
  const item = armors[i];
  if (!item || profile.guard > 0 || profile.coins < item.cost) return;
  profile.coins -= item.cost;
  profile.armor = i;
  profile.guard = item.guard;
  save();
  tone(740);
  updateShop();
}
function updateShop() {
  $('shopWallet').textContent = '보유 은화 ' + profile.coins + '닢 · Lv.' + profile.level;
  weapons.forEach((weapon, i) => {
    const owned = profile.owned.includes(i),
      equipped = profile.weapon === i,
      locked = !owned && needsPrevious(i),
      button = $('weaponBuy' + i);
    button.className = equipped ? 'equipped' : '';
    $('weaponInfo' + i).textContent =
      (locked ? weapons[i - 1].name + ' 먼저 구매' : weapon.desc) + ' · 공격 ' + attackPower(weapon);
    button.textContent = equipped ? '장착 중' : owned ? '장착' : weapon.cost + '닢';
    button.disabled = equipped || locked || (!owned && profile.coins < weapon.cost);
  });
  armors.forEach((item, i) => {
    const active = profile.armor === i;
    const button = $('armorBuy' + i);
    button.className = active ? 'equipped' : '';
    button.disabled = profile.guard > 0 || profile.coins < item.cost;
    button.textContent = active ? '사용 중' : item.cost + '닢';
    $('armorInfo' + i).textContent = active ? '남은 방어 ' + profile.guard + ' / ' + item.guard
      : !profile.guard && button.disabled ? (item.cost - profile.coins) + '닢 부족' : '';
  });
  const capped = profile.level >= MAX_LEVEL;
  $('levelStats').textContent = 'Lv.' + profile.level + (capped ? '' : ' → Lv.' + (profile.level + 1));
  $('nextHP').textContent = '최대 체력 ' + maxHP() + (capped ? '' : ' → ' + (maxHP() + HP_PER_LEVEL));
  $('levelOffer').textContent = capped ? '최고 레벨 달성' : '레벨 ' + (profile.level + 1) + ' 올리기';
  $('levelInfo').textContent = capped
    ? '최대 체력 ' + maxHP()
    : '최대 체력 +' + HP_PER_LEVEL + ' · 레벨 ' + MAX_LEVEL + '까지';
  $('levelBuy').textContent = capped ? '최대' : levelCost().toLocaleString('ko-KR') + '닢';
  $('levelBuy').disabled = !canLevelUp();
}
$('panel').onclick = (e) => {
  const b = e.target.closest('button');
  if (!b || b.disabled) return;
  if (b.hasAttribute('data-record')) return offerRecord(true);
  if (b.hasAttribute('data-close')) return closePanel();
  if (b.dataset.stage) {
    closePanel();
    enterStage(Number(b.dataset.stage));
    return;
  }
  if (b.hasAttribute('data-map')) {
    closePanel();
    openMap();
    return;
  }
  if (b.dataset.hero !== undefined) {
    profile.hero = +b.dataset.hero;
    save();
    closePanel();
    notify(hero().line);
    tone(600);
    if (startOasis) enterStage(1);
    else warm(fieldAssets());
  }
  if (modal === 'shop' && b.dataset.category) return selectCategory(b.dataset.category);
  if (modal === 'shop' && b.dataset.armor !== undefined) buyArmor(+b.dataset.armor);
  if (b.dataset.buy !== undefined) {
    const i = +b.dataset.buy,
      w = weapons[i];
    if (!profile.owned.includes(i)) {
      if (needsPrevious(i) || profile.coins < w.cost) return;
      profile.coins -= w.cost;
      profile.owned.push(i);
    }
    profile.weapon = i;
    save();
    tone(740);
    updateShop();
    notify(hero().line);
  }
  if (b.hasAttribute('data-level') && canLevelUp()) {
    profile.coins -= levelCost();
    profile.level++;
    player.hp = maxHP();
    player.regenElapsed = 0;
    save();
    tone(820);
    updateShop();
  }
  updateHUD();
};
$('pause').onclick = pause;
$('join').onclick = enterGate;
$('leave').onclick = () => {
  if (!modal && !player.respawn) backHill('모은 은화를 챙겨 전장으로 돌아왔어요.');
};
// Track fingers, mouse and keyboard separately. Releasing one must not stop the others.
function holdControl(id, code) {
  if (heldControls.get(id) === code || modal || player.respawn || !readyToPlay) return;
  releaseControl(id);
  heldControls.set(id, code);
  press(code);
  document.querySelector('[data-key="' + code + '"]')?.classList.add('held');
}
function releaseControl(id) {
  const code = heldControls.get(id);
  if (!code) return;
  heldControls.delete(id);
  if ([...heldControls.values()].includes(code)) return;
  keys.delete(code);
  document.querySelector('[data-key="' + code + '"]')?.classList.remove('held');
}
function bindControl(button, code) {
  button.onpointerdown = (e) => {
    if (e.button !== 0 || (button === cv && e.pointerType === 'touch')) return;
    e.preventDefault();
    button.setPointerCapture(e.pointerId);
    holdControl(e.pointerId, code);
  };
  button.onpointerup = button.onpointercancel = button.onlostpointercapture =
    (e) => releaseControl(e.pointerId);
  button.oncontextmenu = (e) => e.preventDefault();
}
// Only the horizontal axis changes movement. Keep the same running speed as the keyboard.
function positionStick(offset, direction) {
  stick.style.setProperty('--offset', offset + 'px');
  stick.setAttribute('aria-valuenow', direction);
  stick.setAttribute('aria-valuetext', ['왼쪽', '정지', '오른쪽'][direction + 1]);
}
function resetStick() {
  if (stickPointer === null) return;
  releaseControl(stickPointer);
  stickPointer = null;
  stick.classList.remove('grabbed');
  positionStick(0, 0);
}
function steer(e) {
  if (e.pointerId !== stickPointer) return;
  const box = stick.getBoundingClientRect();
  const limit = (box.width - box.height) / 2;
  const offset = Math.max(-limit, Math.min(limit, e.clientX - box.left - box.width / 2));
  const direction = Math.abs(offset) < 9 ? 0 : Math.sign(offset);
  positionStick(offset, direction);
  if (!direction) releaseControl(stickPointer);
  else holdControl(stickPointer, direction < 0 ? 'ArrowLeft' : 'ArrowRight');
}
stick.onpointerdown = (e) => {
  if (e.button !== 0 || stickPointer !== null || modal || player.respawn || !readyToPlay) return;
  e.preventDefault();
  stick.setPointerCapture(e.pointerId);
  stickPointer = e.pointerId;
  stick.classList.add('grabbed');
  steer(e);
};
stick.onpointermove = steer;
stick.onpointerup = stick.onpointercancel = stick.onlostpointercapture = (e) => {
  if (e.pointerId === stickPointer) resetStick();
};
stick.oncontextmenu = (e) => e.preventDefault();
window.addEventListener('resize', resetStick);
bindControl(cv, 'Attack');
for (const button of document.querySelectorAll('[data-key]')) bindControl(button, button.dataset.key);
function preparingGate() {
  return scene === 'gate' && gatePrep > 0;
}
function press(code) {
  if (modal || player.respawn || !readyToPlay || preparingGate()) return;
  wake();
  if (code === 'Attack' && player.cool <= 0) attack();
  if (code === 'Space' && !keys.has(code)) jump = true;
  keys.add(code);
}
const control = new Set(['ArrowLeft', 'ArrowRight', 'KeyA', 'KeyD', 'Space', 'KeyJ']);
onkeydown = (e) => {
  if (modal === 'record' || e.target.closest?.('dialog')) return;
  if (modal === 'choose') {
    selectWithKeys(e);
    return;
  }
  if (e.code === 'Space' && modal) return;
  if (control.has(e.code)) {
    e.preventDefault();
    if (!e.repeat) holdControl(e.code, e.code === 'KeyJ' ? 'Attack' : e.code);
  }
  if (e.repeat) return;
  if (e.code === 'KeyE') {
    modal === 'shop' ? closePanel() : shop();
  }
  if (e.code === 'Escape') {
    if (modal && modal !== 'pause') closePanel();
    else pause();
  }
};
onkeyup = (e) => releaseControl(e.code);
onblur = clearInput;
document.addEventListener('visibilitychange', () => {
  clearInput();
  resetTiming();
  if (document.hidden && !modal) pause();
  syncMusic();
  if (!document.hidden) wake();
});
function effect(x, y, text, color) {
  effects.push({ x, y, text, color, life: 0.85 });
}
const attackPower = w => w.damage * (profile.treasure === 'attack' ? 1.5 : 1);
let openedChest = null;
function strikeChest(w) {
  const x = profile.chests[profile.stage];
  if (!portalOpen() || x == null || player.y < GROUND - 34) return;
  const dx = (x - player.x) * player.face;
  if (dx < (profile.weapon === 3 || w.style === 'axe' ? -w.reach : -19) || dx > w.reach + 15) return;
  const item = treasures[Math.floor(Math.random() * treasures.length)];
  delete profile.chests[profile.stage];
  window.FiveRak?.play?.action('chest');
  profile.treasure = item.key;
  openedChest = { x, time: t, stage: profile.stage };
  save();
  notify(item.name + ' 획득! ' + item.label + ' · 오른쪽 포탈로 이동하세요.', 4);
  tone(660, 0.16);
  tone(880, 0.18, 'sine', 0.1);
  tone(1320, 0.28, 'sine', 0.22);
}
function attack() {
  if (player.respawn || preparingGate()) return;
  const w = weapons[profile.weapon];
  player.cool = w.delay;
  player.swing = 0.2;
  tone(210, 0.06, 'triangle');
  strikeChest(w);
  for (const m of [...monsters]) {
    const dx = (m.x - player.x) * player.face,
      dy = m.y - player.y;
    if (
      dx < (profile.weapon === 3 || w.style === 'axe' ? -w.reach : -13) ||
      dx > w.reach ||
      dy < -(profile.weapon === 2 || w.style === 'pike' ? 85 : 46) ||
      dy > 23
    )
      continue;
    const damage = Math.max(1, attackPower(w) - m.armor);
    m.hp -= damage;
    m.hit = 0.16;
    m.x = Math.max(20, Math.min((scene === 'hill' ? FIELD : W) - 20, m.x + player.face * 12));
    effect(m.x, m.y - 28, '' + damage, '#fff4bb');
    if (m.hp <= 0) {
      monsters.splice(monsters.indexOf(m), 1);
      if (scene === 'hill') profile.defeated.push(m.home);
      if (scene === 'hill' && m.kind === 'guardian') {
        window.FiveRak?.play?.action('boss');
        profile.chests[profile.stage] = safeGround(Math.max(36, Math.min(PORTAL_X - 82, m.x)), 22);
        openedChest = null;
        playBossVictory();
      } else {
        tone(890, 0.14);
      }
      const n = m.silver;
      profile.coins += n;
      effect(m.x, m.y - 52, '+' + n + '닢', '#ffe176');
      save();
      if (scene === 'hill' && !monsters.length) {
        summonGuardian();
        notify(
          monsters.length
            ? '오른쪽 끝에 ' + region().boss + ' 등장!'
            : '보물상자 등장! 상자를 향해 한 번 더 공격하세요.',
          5,
        );
      }
    }
  }
}
const BOLT_HEIGHT = 20, BOLT_WINDUP = 0.8;
function resetBolt(boss) {
  boss.bolt = null;
  boss.windup = 0;
  boss.reload = 0;
}
// The guardian only begins a shot outside its close-range shockwave.
// Lock the direction during the warning. Never steer toward a jumping hero.
function updateBolt(boss, dt) {
  const dx = player.x - boss.x;
  boss.reload -= dt;
  const bolt = boss.bolt;
  if (bolt) {
    bolt.x += bolt.dir * 230 * dt;
    if (Math.abs(player.x - bolt.x) <= 18 && player.y > GROUND - BOLT_HEIGHT - 9) {
      boss.bolt = null;
      if (player.inv <= 0) takeMonsterHit(boss);
    } else if (Math.abs(bolt.x - bolt.origin) >= 450 || bolt.x < 0 || bolt.x > FIELD) {
      boss.bolt = null;
    }
  }
  if (boss.windup > 0) {
    boss.windup = Math.max(0, boss.windup - dt);
    if (!boss.windup) {
      const x = boss.x + boss.dir * 27;
      boss.bolt = { x, origin: x, dir: boss.dir };
      boss.reload = region().guardian.period;
    }
    return true;
  }
  if (!boss.bolt && boss.reload <= 0 && boss.pulse >= 0.8 && !boss.flash &&
      Math.abs(dx) > boss.radius + 25 && Math.abs(dx) < 350) {
    boss.dir = Math.sign(dx);
    boss.windup = BOLT_WINDUP;
    return true;
  }
  return false;
}

function drawBolt(boss) {
  if (!boss.windup && !boss.bolt) return;
  const dir = boss.bolt?.dir ?? boss.dir;
  const x = (boss.bolt?.x ?? boss.x + dir * 32) - cam;
  const y = GROUND - BOLT_HEIGHT;
  const color = region().bright;
  g.save();
  g.translate(x, y);
  g.scale(dir, 1);
  if (boss.windup) {
    const radius = 12 + 15 * boss.windup / BOLT_WINDUP;
    g.strokeStyle = '#fffbe4';
    g.lineWidth = 2;
    g.beginPath();
    g.arc(0, 0, radius, 0, Math.PI * 2);
    g.stroke();
    g.scale(1 - 0.6 * boss.windup, 1 - 0.6 * boss.windup);
  } else {
    orb(0, BOLT_HEIGHT, 13, 3, '#38233555');
    for (let i = 3; i > 0; i--) {
      g.globalAlpha = 1 - i * 0.22;
      orb(-i * 10, 0, 15, 10 - 2 * i, color);
    }
    g.globalAlpha = 1;
  }
  orb(0, 0, 12, 12, '#352237');
  orb(0, 0, 10, 10, color);
  orb(2, 0, 6, 6, '#fffdef');
  g.restore();
}

function takeMonsterHit(monster) {
  const blocked = Math.min(profile.guard, monster.power);
  if (blocked) {
    profile.guard -= blocked;
    if (!profile.guard) profile.armor = -1;
    save();
    effect(player.x, player.y - 66, profile.guard ? '방어 −' + blocked : '방어구 소진', '#92ebff');
  }
  const damage = Math.min(player.hp, monster.power - blocked);
  player.hp -= damage;
  player.inv = 1.6;
  if (damage) effect(player.x, player.y - 44, '−' + damage, '#ffae89');
  tone(120, 0.15, 'triangle');
  if (player.hp === 0) beginRespawn(monster.kind);
}
function beginRespawn(cause) {
  window.FiveRak?.play?.fail(scene === 'gate' ? 'gate' : cause === 'pit' || cause === 'guardian' ? cause : 'enemy');
  player.respawn = { remaining: RESPAWN_SECONDS, cause };
  player.hp = player.inv = player.swing = player.vy = 0;
  player.ground = player.moving = false;
  clearInput();
  effects = [];
  showRespawn();
}
function showRespawn() {
  if (scene === 'gate') {
    notify('패배!', RESPAWN_SECONDS, {
      kind: 'loss',
      detail: Math.ceil(player.respawn.remaining) + '초 후 부활',
    });
    return;
  }
  const reason = player.sinking ? '모래늪에 빠졌어요!' : '쓰러졌어요!';
  notify(reason + ' · ' + Math.ceil(player.respawn.remaining) + '초 후 부활', RESPAWN_SECONDS);
}
function advanceRespawn(dt) {
  const wait = player.respawn;
  if (player.sinking) advanceQuicksand(dt);
  const previous = Math.ceil(wait.remaining);
  wait.remaining -= dt;
  if (wait.remaining > 1e-8) {
    if (Math.ceil(wait.remaining) !== previous) showRespawn();
    return;
  }
  if (scene === 'gate') {
    backHill('전장에서 다시 출발해요. 모은 은화는 그대로예요.');
  } else {
    resetPlayer(FIELD_SPAWN_X);
    cam = 0;
    if (wait.cause === 'pit') notify('다시 출발해요! 늪 앞에서 점프하세요.', 3.6);
    else if (wait.cause === 'guardian') notify('회복했어요. 보스의 파동과 원거리 공격은 점프로 피하세요.');
    else notify('성문지기가 하트를 채워 줬어요. 은화는 모두 챙겼어요.');
  }
  window.FiveRak?.play?.start(profile.stage, true);
  offerRecord();
}
function regenerateHP(dt) {
  const limit = maxHP();
  if (player.hp >= limit) return;
  // Use active play time. Further hits don't restart the interval.
  player.regenElapsed += dt;
  if (player.regenElapsed + 1e-8 < REGEN_SECONDS) return;
  player.hp++;
  player.regenElapsed = player.hp === limit ? 0 : Math.max(0, player.regenElapsed - REGEN_SECONDS);
}
function step(dt) {
  if (modal) return;
  t += dt;
  if (toastTime > 0 && (toastTime -= dt) <= 0) $('notice').textContent = '';
  if (player.respawn) {
    advanceRespawn(dt);
    return;
  }
  if (scene === 'gate') {
    // Only active combat counts. Carry any fraction past the countdown into combat.
    if (gatePrep > 0) {
      const waiting = Math.min(gatePrep, dt);
      gatePrep -= waiting;
      dt -= waiting;
      if (gatePrep < 1e-8) gatePrep = 0;
      if (dt < 1e-8) return;
    }
    // A final kill before the deadline wins even during the wave transition.
    if (wave === 3 && !monsters.length) {
      rewardWin();
      return;
    }
    gateTime = Math.max(0, gateTime - dt);
    if (gateTime < 1e-8) {
      backHill('제한시간 종료!', { kind: 'timeout' });
      return;
    }
  }
  regenerateHP(dt);
  const p = player,
    left = keys.has('ArrowLeft') || keys.has('KeyA'),
    right = keys.has('ArrowRight') || keys.has('KeyD'),
    dx = Number(right) - Number(left);
  const approachingPortal = portalOpen() && !insidePortal(p.x, p.y);
  p.moving = dx !== 0;
  if (dx) p.face = dx;
  const speed = profile.treasure === 'speed' ? 260 : 208;
  p.x = Math.max(15, Math.min((scene === 'hill' ? FIELD : W) - 15, p.x + dx * speed * dt));
  if (jump && p.ground) {
    p.vy = profile.treasure === 'jump' ? -486 : -405;
    p.ground = false;
    tone(410, 0.09, 'triangle');
  }
  jump = false;
  const oldY = p.y;
  p.vy += 965 * dt;
  p.y += p.vy * dt;
  p.ground = false;
  const surfaces = scene === 'hill' ? region().ledges : [];
  let floor = GROUND;
  if (p.vy >= 0)
    for (const [x, y, w] of surfaces)
      if (oldY <= y + 0.01 && p.y >= y && p.x > x - 6 && p.x < x + w + 6) floor = Math.min(floor, y);
  if (p.y >= floor) {
    p.y = floor;
    p.vy = 0;
    p.ground = true;
  }
  p.cool -= dt;
  p.swing -= dt;
  p.inv -= dt;
  if (scene === 'lobby') {
    visitDoor();
    if (modal) return;
  }
  if (approachingPortal && insidePortal(p.x, p.y)) {
    enterPortal();
    return;
  }
  if (scene === 'hill') checkHazard();
  if (p.respawn) return;
  if (keys.has('Attack') && p.cool <= 0) attack();
  for (const m of monsters) {
    m.hit -= dt;
    let speed = scene === 'gate' ? 44 + wave * 7 + region().speed - 25 : region().speed;
    if (scene === 'gate') {
      m.dir = Math.sign(p.x - m.x) || 1;
      if (Math.abs(p.x - m.x) < 2) speed = 0;
    } else if (m.kind === 'guardian') {
      const firing = updateBolt(m, dt);
      if (p.respawn) return;
      // Keep facing the same way when a chase step could cross the hero.
      if (firing || Math.abs(p.x - m.x) < 2) speed = 0;
      else if (Math.abs(p.x - m.x) < 350) {
        m.dir = Math.sign(p.x - m.x) || 1;
        speed = region().guardian.speed;
      } else speed = 0;
      m.flash = Math.max(0, m.flash - dt);
      if (!firing && (Math.abs(p.x - m.x) < m.radius + 25 || m.pulse < 0.8)) {
        m.pulse -= dt;
        if (m.pulse < 0.8) speed = 0;
        if (m.pulse <= 0) {
          m.flash = 0.25;
          m.pulse = region().guardian.period;
          if (Math.abs(p.x - m.x) < m.radius && p.y > GROUND - 24 && p.inv <= 0) takeMonsterHit(m);
          if (p.respawn) return;
        }
      }
    } else if (Math.abs(m.x - m.home) > m.patrol) m.dir = m.x > m.home ? -1 : 1;
    if (m.kind === 'boar') {
      m.wait -= dt;
      if (m.wait <= 0 && Math.abs(p.x - m.x) < 140 && Math.abs(p.y - m.y) < 35) {
        m.dir = Math.sign(p.x - m.x) || 1;
        m.charge = 0.92;
        m.wait = region().chargeWait;
      }
      if (m.charge > 0) {
        m.charge -= dt;
        speed = m.charge > 0.52 ? 0 : 145 + (profile.stage - 1) * 14;
      }
    }
    if (m.hit <= 0)
      m.x = Math.max(14, Math.min((scene === 'hill' ? FIELD : W) - 14, m.x + m.dir * speed * dt));
    if (m.kind === 'jumper') m.y = m.base - region().jump * Math.max(0, Math.sin(3 * t + m.phase));
    if (m.kind === 'crow') m.y = m.base + Math.sin(t * 3 + m.phase) * 8;
    if (p.inv <= 0 && m.hit <= 0 && Math.abs(m.x - p.x) < 22 && Math.abs(m.y - p.y) < 25) {
      takeMonsterHit(m);
      if (p.respawn) return;
      break;
    }
  }
  if (scene === 'hill') {
    cam = Math.max(0, Math.min(FIELD - W, p.x - W * 0.46));
    if (!invited && !portalOpen()) {
      bell -= dt;
      if (bell <= 5 && !images.has('oasis-gate')) warm(['oasis-gate']);
      if (bell <= 0) {
        bell = 0;
        invited = true;
        tone(523, 0.9);
        tone(784, 0.85, 'sine', 0.35);
        notify('댕~! 성문 전투에 참가할 수 있어요.', 4);
      }
    }
  } else if (scene === 'gate' && !monsters.length) {
    roundGap += dt;
    if (wave < 3 && roundGap > 0.9) addWave();
  }
  for (const e of effects) {
    e.life -= dt;
    e.y -= 24 * dt;
  }
  if (effects.length && effects[0].life <= 0) effects = effects.filter((e) => e.life > 0);
}
function rect(x, y, w, h, c) {
  g.fillStyle = c;
  g.fillRect(Math.round(x), Math.round(y), w, h);
}
function drawPortal() {
  const x = Math.round(PORTAL_X - cam),
    y = GROUND - 36;
  if (x > W + 50) return;
  g.save();
  drawOasisPortal(x);
  rect(x - 44, y - 64, 88, 18, '#203143');
  g.fillStyle = '#d8fff6';
  g.font = 'bold 12px system-ui';
  g.textAlign = 'center';
  g.fillText(
    returnField ? '광장 복귀' : profile.stage === lastStage ? '사막 완료' : '다음 스테이지',
    x,
    y - 51,
  );
  g.restore();
}
function draw() {
  beginPaint();
  if (scene === 'hill') fieldTerrain();
  if (portalOpen()) {
    drawPortal();
    drawChest();
  }
  const edge = 72;
  for (const m of monsters) {
    if (m.kind === 'guardian') drawBolt(m);
    const x = m.x - cam;
    if (x < cropX - edge || x > cropX + viewWidth + edge) continue;
    const bob = Math.abs(Math.sin(t * 8 + m.phase)) * 2;
    g.globalAlpha = m.hit > 0 ? 0.55 : 1;
    const area = region(),
      guard = m.kind === 'guardian';
    drawOasisMonster(m, x, bob);
    if (guard) {
      const center = Math.min(cropX + viewWidth - 65, Math.max(cropX + 65, x));
      const top = m.y - (profile.stage === 1 ? 109 : 120),
        half = 60;
      g.font = 'bold 11px system-ui';
      g.textAlign = 'center';
      g.fillStyle = '#234944ef';
      g.fillRect(center - half, top, 2 * half, 22);
      g.fillStyle = '#ffe39c';
      g.fillText(area.boss, center, top + 16);
      g.textAlign = 'left';
      rect(center - 44, top + 25, 88, 5, '#4a3036');
      rect(center - 43, top + 26, (86 * m.hp) / m.max, 3, '#edab62');
      if (m.windup) {
        g.textAlign = 'center';
        g.lineWidth = 3;
        g.strokeStyle = '#302138';
        g.fillStyle = '#fff6d4';
        g.strokeText('원거리 공격!', center, top - 7);
        g.fillText('원거리 공격!', center, top - 7);
        g.textAlign = 'left';
      }
      if (m.pulse < 0.8 || m.flash > 0) {
        rect(x - m.radius, GROUND - 4, 2 * m.radius, m.flash > 0 ? 8 : 3, area.bright);
        {
          g.lineWidth = 3;
          g.strokeStyle = '#453229';
          g.strokeText(area.spell + '!', center - 26, top - 7);
        }
        g.fillStyle = '#fff6d4';
        g.fillText(area.spell + '!', center - 26, top - 7);
      }
    }
    g.globalAlpha = 1;
    if (!guard && scene === 'hill' && Math.abs(m.x - player.x) < 100) {
      const label = m.kind === 'crow' ? area.fly : m.kind === 'jumper' ? area.jumper : area.ground;
      const labelY = m.y - 50;
      g.font = 'bold 10px system-ui';
      g.lineWidth = 3;
      g.strokeStyle = '#332d2a';
      g.strokeText(label, x - 20, labelY);
      g.fillStyle = '#fff6d6';
      g.fillText(label, x - 20, labelY);
    }
    if (m.charge > 0.52) {
      g.fillStyle = '#ffdb79';
      g.font = 'bold 18px system-ui';
      g.fillText('!', x + 19, m.y - 31);
    }
    if (!guard && m.hp < m.max) {
      const barY = m.y - 46;
      rect(x - 13, barY, 26, 4, '#443934');
      rect(x - 12, barY + 1, (24 * m.hp) / m.max, 2, '#f09f75');
    }
  }
  g.globalAlpha = scene !== 'lobby' && player.inv > 0 && Math.sin(t * 35) > 0 ? 0.5 : 1;
  if (player.sinking) drawSinkingHero();
  else if (profile.hero >= 0 && !player.respawn) drawOasisHero(player.x - cam);
  g.globalAlpha = 1;
  g.textAlign = 'center';
  g.font = 'bold 16px system-ui';
  for (const e of effects) {
    if (e.x - cam < cropX - 50 || e.x - cam > cropX + viewWidth + 50) continue;
    g.strokeStyle = '#34302b';
    g.lineWidth = 3;
    g.strokeText(e.text, e.x - cam, e.y);
    g.fillStyle = e.color;
    g.fillText(e.text, e.x - cam, e.y);
  }
  g.textAlign = 'left';
}
populateHill();
hillMonsters = monsters;
monsters = [];
resetPlayer(440);
updateHUD();
if (profile.hero < 0) choose();
else if (desertPreview) goField();
else if (startOasis) enterStage(1);
else warm(fieldAssets());
fitSurface();
new ResizeObserver(fitSurface).observe(cv);
window.addEventListener('resize', fitSurface);
