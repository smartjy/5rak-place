'use strict';

const rankLink = '<a class="rank-link" href="../../rank.html?game=wanverse">오락실 랭킹 보기</a>';

const previousStatus = {};
function paintStatus() {
  const inGate = scene === 'gate';
  if (inGate) $('gateFill').style.transform = 'scaleX(' + gateTime / GATE_SECONDS + ')';
  const state = {
    scene,
    hero: profile.hero,
    stage: profile.stage,
    cleared: profile.cleared,
    level: profile.level,
    coins: profile.coins,
    hp: player.hp,
    guard: profile.guard,
    armor: profile.armor,
    defeated: profile.defeated.length,
    open: portalOpen(),
    treasure: profile.treasure,
    chest: profile.chests[profile.stage],
    respawning: !!player.respawn,
    count: monsters.length,
    invited,
    wave,
    seconds: Math.ceil(bell),
    gateSeconds: inGate ? Math.ceil(gateTime - 1e-8) : 0,
    ready: preparingGate() ? Math.ceil(gatePrep - 1e-8) : 0,
  };
  if (Object.keys(state).every((key) => previousStatus[key] === state[key])) return;
  const prev = previousStatus;
  const changed =
    prev.scene !== scene ||
    prev.stage !== profile.stage ||
    prev.hero !== profile.hero ||
    prev.cleared !== profile.cleared;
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
  if (prev.treasure !== state.treasure) {
    const item = treasures.find(item => item.key === state.treasure);
    $('bonus').hidden = !item;
    text('bonus', item ? item.label : '');
    $('bonus').title = item?.name || '';
  }
  if (prev.respawning !== state.respawning) {
    $('toLobby').disabled = $('join').disabled = $('leave').disabled = state.respawning;
  }
  if (prev.hp !== player.hp || prev.level !== profile.level) {
    $('hp').value = player.hp;
    text('hpValue', player.hp + ' / ' + maxHP());
  }
  if (prev.guard !== profile.guard || prev.armor !== profile.armor) {
    $('guard').hidden = profile.armor < 0;
    if (profile.armor >= 0) {
      $('guardBar').max = maxGuard();
      $('guardBar').value = profile.guard;
      text('guardValue', '방어 ' + profile.guard + ' / ' + maxGuard());
    }
  }
  if (changed) {
    syncMusic();
    $('stage').className = inGate ? 'oasis in-gate' : 'oasis';
    $('gateHud').hidden = !inGate;
    if (inGate) text('gateReward', '승리 +' + GATE_BONUS + '닢');
    $('toLobby').hidden = scene === 'lobby';
    $('toField').hidden = scene !== 'lobby';
    $('map').hidden = scene !== 'lobby' || profile.hero < 0;
    text(
      'fieldLabel',
      '1-' + profile.stage + (profile.cleared === lastStage ? ' 재도전' : ' 전장으로'),
    );
    $('leave').hidden = scene !== 'gate';
    const showShop = scene === 'lobby' && profile.hero >= 0;
    $('entrance').hidden = !showShop;
    $('shopHint').hidden = !showShop;
    $('pause').disabled = profile.hero < 0;
  }
  if (changed || prev.ready !== state.ready) {
    $('gateReady').hidden = !state.ready;
    text('gateNumber', state.ready || '');
  }
  if (inGate) {
    text('gateWave', wave + '/3');
    text('gateSeconds', state.gateSeconds + '초');
    $('gateHud').classList.toggle('urgent', state.gateSeconds <= 10);
  }
  if (changed || prev.invited !== invited) $('join').hidden = scene !== 'hill' || !invited;
  const tally = portalOpen() ? stageEnemyCount : profile.defeated.length;
  const progress =
    tally +
    '/' +
    stageEnemyCount +
    ' 처치' +
    (portalOpen()
      ? state.chest != null ? ' · 상자 베기' : ' · 오른쪽 끝 포탈'
      : monsters[0]?.kind === 'guardian'
        ? profile.stage === lastStage
          ? ' · 월드 보스'
          : ' · 중간보스'
        : '');
  text(
    'location',
    scene === 'lobby'
      ? '1월드 · 사막  /  종탑 광장'
      : scene === 'hill'
        ? (desertPreview ? '체험 · ' : '') + stageName() + '  ·  ' + progress
        : '성문 전투 · ' + wave + ' / 3',
  );
  text(
    'bell',
    scene === 'lobby'
      ? '왼쪽 간판 아래로 걸어가면 상점이 열려요.'
      : scene === 'gate'
        ? '남은 몬스터 ' + monsters.length + '마리'
        : state.open
          ? state.chest != null ? '상자를 베면 무작위 아이템을 얻어요.' : '오른쪽 포탈로 들어가세요.'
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
      '</div>' + rankLink + '</div>',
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
      '<p class="keyboard-guide">← → 또는 A · D로 이동하고 Space로 점프하세요. J 또는 마우스 왼쪽 버튼을 길게 누르면 연속 공격해요.</p>' +
      '<p class="touch-guide">왼쪽 조이스틱을 좌우로 밀면 이동하고 놓으면 멈춰요. 오른쪽 버튼으로 점프하거나 공격하세요. 공격을 길게 누르면 연속으로 베요.</p>' +
      '<p>몬스터 24마리와 보스를 처치하고 보물상자를 베세요. 이동 속도 +25%, 점프력 +20%, 공격력 1.5배 중 하나를 얻어요. 새 효과가 이전 효과를 대신해요.</p>' +
      '<p>모든 전장에 모래늪이 있어요. 빠지면 즉사하니 점프로 건너세요. 보스를 처치하면 오른쪽 끝에 포탈이 열려요.</p>' +
      (window.FiveRak && !desertPreview
        ? '<button data-record>' + profile.cleared + ' 스테이지 기록 남기기</button>'
        : '') +
      '<button class="gold" data-close>모험 계속하기</button>' + rankLink + '</div>',
  );
}

document.getElementById('entrance').onclick = () => shop();
document.getElementById('sound').onclick = () => {
  sound = !sound;
  syncMusic();
  $('sound')
    .querySelector('use')
    .setAttribute('href', sound ? '#volume' : '#muted');
  $('sound').ariaLabel = $('sound').title = sound ? '소리 끄기' : '소리 켜기';
  tone(550);
};
// Keep one set of controls and listeners when the phone rotates.
const touchLayout = matchMedia('(any-pointer: coarse), (max-width: 760px), (max-width: 1000px) and (max-height: 500px)');
const portraitLayout = matchMedia('(orientation: portrait)');
function arrangeControls() {
  const mobile = touchLayout.matches;
  const portrait = mobile && portraitLayout.matches;
  document.querySelector('main').classList.toggle('handheld', mobile);
  if (mobile) document.querySelector('.foot').append($('travel'));
  else $('stage').insertBefore($('travel'), $('loading'));
  if (portrait) $('travel').prepend($('entrance'));
  else $('world').append($('entrance'));
}
touchLayout.addEventListener('change', arrangeControls);
portraitLayout.addEventListener('change', arrangeControls);
document.addEventListener('DOMContentLoaded', arrangeControls, { once: true });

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

function openMap() {
  if (modal || scene !== 'lobby' || profile.hero < 0) return;
  const routes = desertStages.map((area, index) => {
    const n = index + 1;
    const locked = n > profile.stage;
    const done = n <= profile.cleared;
    const progress = n === profile.stage ? profile.defeated : profile.replays[n];
    const status = locked
      ? '1-' + (n - 1) + ' 완료 시 개방'
      : progress?.length
        ? progress.length + '/25 처치 · 이어하기'
        : done
          ? '완료 · 재도전'
          : '전장으로';
    return (
      '<button class="route ' +
      (done ? 'done' : locked ? 'locked' : 'current') +
      '" data-stage="' +
      n +
      '" ' +
      (locked ? 'disabled' : '') +
      '>' +
      '<span class="route-art" data-pano="' +
      area.image +
      '"><strong>1-' +
      n +
      '</strong></span>' +
      '<b>' +
      area.name +
      '</b><small>' +
      area.boss +
      '</small><span class="route-status">' +
      status +
      '</span></button>'
    );
  });
  openPanel(
    'map',
    '<section class="desert-map"><div class="map-heading"><div class="dune-icon"></div><div><h2>1월드 · 사막</h2><p>스테이지 ' +
      profile.cleared +
      ' / ' +
      lastStage +
      ' 완료</p></div><button data-close>돌아가기</button></div>' +
      '<div class="route-list">' +
      routes.join('') +
      '</div></section>',
  );
  for (const el of document.querySelectorAll('[data-pano]')) {
    const key = el.dataset.pano;
    el.style.backgroundImage = 'url("' + (window.WAN_ART?.[key] || 'art/' + key + '.webp') + '")';
  }
  $('panel')
    .querySelector('[data-stage="' + profile.stage + '"]')
    .focus({ preventScroll: true });
}
function showVictory() {
  openPanel(
    'victory',
    '<div class="pause-body victory"><div class="dune-icon"></div><h2>1월드 사막 정복!</h2>' +
      '<p>초승달 신전의 수호룡을 물리치고 사막의 네 스테이지를 모두 완료했어요.</p>' +
      '<p>' +
      hero().name +
      ' · Lv.' +
      profile.level +
      ' · 은화 ' +
      profile.coins +
      '닢</p>' +
      '<div class="row"><button data-map>사막 지도</button><button class="gold" data-close>광장으로</button></div>' + rankLink + '</div>',
  );
}

// The portable build has no arcade dependency. On 5rak the shared library
// owns the nickname dialog. Pause world time and ignore game shortcuts there.
let lastOffered = -1;
async function offerRecord(manual = false) {
  if (
    !window.FiveRak ||
    desertPreview ||
    modal === 'record' ||
    (!manual && lastOffered === profile.cleared)
  )
    return;
  const previous = modal;
  modal = 'record';
  window.FiveRak?.play?.pause(true);
  syncMusic();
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
    window.FiveRak?.play?.pause(!!previous || !readyToPlay);
    syncMusic();
    resetTiming();
    wake();
  }
}

function armorIcon(i) {
  const size = [0.77, 0.89, 1][i];
  return `<svg class="armor-icon tier-${i}" viewBox="0 0 48 48" aria-hidden="true">
    <g transform="translate(24 24) scale(${size}) translate(-24 -24)" stroke-linejoin="round">
      <path d="M24 2Q34 8 44 8L42 24Q39 38 24 46Q9 38 6 24L4 8Q14 8 24 2Z"
            fill="var(--glint)" stroke="#513929" stroke-width="2"/>
      <path d="M24 7Q30 11 39 12L37 24Q35 33 24 40Q13 33 11 24L9 12Q18 11 24 7Z"
            fill="var(--plate)" stroke="var(--shade)" stroke-width="2"/>
      <path d="M24 8Q31 12 38 13L36 24Q34 33 24 39Z" fill="var(--shade)"/>
      <path d="M24 12L28 20L35 22L28 25L24 34L20 25L13 22L20 20Z"
            fill="var(--glint)" stroke="#563622" stroke-width="1.3"/>
    </g>
  </svg>`;
}
