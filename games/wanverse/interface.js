'use strict';

const rankLink = '<a class="rank-link" href="../../rank.html?game=wanverse">오락실 랭킹 보기</a>';
const previousStatus = {};
function paintStatus() {
  const state = {
    scene,
    hero: profile.hero,
    cleared: profile.cleared,
    level: profile.level,
    coins: profile.coins,
    hp: player.hp,
    defeated: profile.defeated.length,
    open: portalOpen(),
    count: monsters.length,
    invited,
    wave,
    seconds: Math.ceil(bell),
  };
  if (Object.keys(state).every((key) => previousStatus[key] === state[key])) return;
  const prev = previousStatus;
  const changed =
    prev.scene !== scene || prev.hero !== profile.hero || prev.cleared !== profile.cleared;
  const text = (id, value) => {
    const node = $(id);
    if (node.textContent !== String(value)) node.textContent = value;
  };
  if (changed || prev.level !== profile.level) {
    text('stats', hero().name + ' · Lv.' + profile.level);
    $('hp').max = maxHP();
    if (prev.hero !== profile.hero && profile.hero >= 0)
      $('face').innerHTML = oasisPortrait(profile.hero);
  }
  if (prev.coins !== profile.coins) text('money', profile.coins);
  if (prev.hp !== player.hp || prev.level !== profile.level) {
    $('hp').value = player.hp;
    text('hpValue', player.hp + ' / ' + maxHP());
  }
  if (changed) {
    $('stage').className = 'oasis';
    $('toLobby').hidden = scene === 'lobby';
    $('toField').hidden = scene !== 'lobby';
    text('fieldLabel', profile.cleared ? '1-1 재도전' : '1-1 전장으로');
    $('leave').hidden = scene !== 'gate';
    $('entrance').hidden = scene !== 'lobby';
    $('shop').disabled = scene === 'gate' || profile.hero < 0;
    $('pause').disabled = profile.hero < 0;
  }
  if (changed || prev.invited !== invited) $('join').hidden = scene !== 'hill' || !invited;
  const tally = portalOpen() ? stageEnemyCount : profile.defeated.length;
  const progress =
    tally +
    '/' +
    stageEnemyCount +
    ' 처치' +
    (portalOpen() ? ' · 오른쪽 끝 포탈' : monsters[0]?.kind === 'guardian' ? ' · 보스' : '');
  text(
    'location',
    scene === 'lobby'
      ? '1월드 · 사막  /  종탑 광장'
      : scene === 'hill'
        ? stageName() + '  ·  ' + progress
        : '성문 전투 · ' + wave + ' / 3',
  );
  text(
    'bell',
    scene === 'lobby'
      ? '왼쪽 간판 아래로 걸어가면 무기점이 열려요.'
      : scene === 'gate'
        ? '남은 몬스터 ' + monsters.length + '마리'
        : invited
          ? '종이 울렸어요! 성문이 열렸습니다.'
          : '다음 종소리까지 ' + Math.ceil(bell) + '초',
  );
  Object.assign(previousStatus, state);
}

function choose() {
  document.body.classList.add('choosing');
  const choices = heroes.map(
    (v, i) =>
      '<button class="choice" data-hero="' +
      i +
      '"><span class="figure">' +
      oasisPortrait(i) +
      '</span><span class="plate"><b>' +
      v.name +
      '</b><small>' +
      v.trait +
      '</small></span></button>',
  );
  openPanel(
    'choose',
    $('title').innerHTML +
      '<div class="roster"><h2>함께 떠날 모험가를 선택하세요</h2><div class="choices">' +
      choices.join('') +
      '</div>' +
      rankLink +
      '</div>',
  );
  for (const button of document.querySelectorAll('.choice')) {
    button.onpointerenter = (event) => {
      if (event.pointerType === 'mouse') button.focus({ preventScroll: true });
    };
  }
}
function selectWithKeys(event) {
  const choices = Array.from(document.querySelectorAll('.choice'));
  const index = choices.indexOf(document.activeElement);
  if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
    event.preventDefault();
    choices[(index + (event.key === 'ArrowRight' ? 1 : 2)) % 3].focus({ preventScroll: true });
  }
  if (!event.repeat && ['1', '2', '3'].includes(event.key)) choices[Number(event.key) - 1].click();
}

function pause() {
  if (modal === 'pause') {
    closePanel();
    return;
  }
  if (modal) return;
  openPanel(
    'pause',
    '<div class="pause-body"><img alt="" src="art/crest.png"><h2>잠시 쉬어 가요</h2>' +
      '<p>좌우로 이동하며 발판 위로 점프하세요. 공격을 길게 누르면 연속으로 공격합니다.</p>' +
      '<p>청금석 오아시스의 몬스터 24마리와 황제전갈을 물리치고 오른쪽 끝 포탈로 들어가세요. 종이 울리면 성문 전투에도 참가할 수 있어요.</p>' +
      (window.FiveRak
        ? '<button data-record>' + profile.cleared + ' 스테이지 기록 남기기</button>'
        : '') +
      '<button class="gold" data-close>모험 계속하기</button>' +
      rankLink +
      '</div>',
  );
}

document.getElementById('entrance').onclick = () => shop();
document.getElementById('sound').onclick = () => {
  sound = !sound;
  $('sound')
    .querySelector('use')
    .setAttribute('href', sound ? '#volume' : '#muted');
  $('sound').ariaLabel = $('sound').title = sound ? '소리 끄기' : '소리 켜기';
  tone(550);
};
const fullscreenButton = document.getElementById('fullscreen');
fullscreenButton.hidden = !document.fullscreenEnabled;
fullscreenButton.onclick = async () => {
  if (document.fullscreenElement) await document.exitFullscreen();
  else await document.documentElement.requestFullscreen();
};
document.addEventListener('fullscreenchange', () => {
  fullscreenButton.ariaLabel = fullscreenButton.title = document.fullscreenElement
    ? '전체 화면 종료'
    : '전체 화면';
});

function showVictory() {
  openPanel(
    'victory',
    '<div class="pause-body victory"><img src="art/crest.png" alt=""><h2>청금석 오아시스 완료!</h2>' +
      '<p>황제전갈을 물리치고 첫 스테이지를 통과했어요.</p>' +
      '<p>' +
      hero().name +
      ' · Lv.' +
      profile.level +
      ' · 은화 ' +
      profile.coins +
      '닢</p>' +
      '<div class="row"><button data-replay>다시 도전</button><button class="gold" data-close>광장으로</button></div>' +
      rankLink +
      '</div>',
  );
}

// Let the arcade manage nicknames. Pause combat until the dialog closes.
let lastOffered = -1;
async function offerRecord(manual = false) {
  if (!window.FiveRak || modal === 'record' || (!manual && lastOffered === profile.cleared)) return;
  const previous = modal;
  modal = 'record';
  clearInput();
  resetTiming();
  lastOffered = profile.cleared;
  try {
    await window.FiveRak.submitScore(profile.cleared);
  } catch {
    lastOffered = -1;
    notify('기록 창을 열지 못했어요. 잠시 후 다시 시도해 주세요.');
  } finally {
    modal = previous;
    resetTiming();
    wake();
  }
}
