// 크는 낙. 게임·주·판본·수업별 합계만 남겨요. 한 판의 상태는 메모리에만 있어요.
(function (fr) {
  "use strict";
  if (!fr || fr.metrics) return;

  const rules = {
    doumy: {
      unit: "단계", endless: true, start: "첫 전투부터 패배까지예요. 건너뛴 단계는 세지 않아요.",
      fail: { duel: "가위바위보 부활 실패", caught: "부활 뒤 다시 잡힘" },
      actions: { melee: "근접 공격", gem: "보석 사용", revive: "부활 성공" },
      question: "더미가 가까이 왔을 때 근접 공격 버튼이 잘 보일까요?"
    },
    "save-the-dummy": {
      unit: "일차", endless: true, start: "진료를 시작해서 병원을 닫을 때까지예요.",
      fail: { full: "병상 부족", hearts: "하트 소진", broke: "약과 돈 부족" },
      actions: { right: "맞는 약 사용", wrong: "다른 약 사용", nurse: "간호사 고용" },
      question: "증상 그림과 맞는 약을 어떻게 하면 더 쉽게 짝지을 수 있을까요?"
    },
    "raise-doumy": {
      unit: "일차", max: 7, start: "남은 돌봄이 있는 방에 들어가서 오늘의 부탁을 다 하면 한 판 완료예요. 날짜가 지나도 실패로 세지 않아요.",
      fail: {}, actions: { pickup: "물건 들기·안기", wish: "첫 부탁 먼저 해결", care: "돌봄 행동 완료" },
      question: "물건을 든 다음 어디로 가면 될지 바로 알 수 있을까요?"
    },
    "wanted-killer": {
      unit: "스테이지", max: 10, start: "출동 한 번이 한 판이에요. 체포하면 완료예요.",
      fail: { time: "시간 초과", hp: "체력 소진" },
      actions: { med: "구급상자 사용", capture: "체포 기회 얻기", escape: "수배범이 도망침", final: "마지막 수배범 체포" },
      question: "체포 기회가 왔을 때 어떤 버튼을 누를지 바로 알 수 있을까요?"
    },
    wanverse: {
      unit: "전장", max: 4, start: "전장 입장부터 쓰러지거나 광장으로 돌아갈 때까지예요. 마지막 포탈이나 다시 찾은 전장의 포탈을 지나면 완료예요. 자동 부활도 새 판으로 따로 세요.",
      fail: { pit: "모래늪", guardian: "보스 공격", enemy: "일반 적 공격", gate: "성문 전투" },
      actions: { chest: "상자 열기", boss: "보스 처치", gate: "성문 전투 참가" },
      question: "점프할 자리를 미리 표시하면 모래늪에 덜 빠질까요?"
    },
    "lantern-maze": {
      unit: "층", max: 5, start: "연습을 마치고 출발해 잡힐 때까지가 한 판이에요. 바깥 추격전까지 탈출하면 완료예요.",
      fail: { monster: "괴물에게 잡힘", closet: "옷장에서 잡힘", grab: "붙잡힌 뒤 탈출 실패", chase: "추격 중 잡힘" },
      actions: { key: "열쇠·레버 찾기", oil: "기름병 획득", dark: "기름이 바닥남" },
      question: "기름이 얼마 안 남았을 때 더 일찍 알려 주면 어떨까요?"
    },
    "dead-night": {
      unit: "웨이브", endless: true, start: "생존 시작부터 패배까지예요. 아침 정비 시간도 포함해요.",
      fail: { base: "기지 붕괴", player: "생존자 감염" },
      actions: { roll: "구르기", tower: "포탑 설치·강화", repair: "기지 수리", food: "음식 획득" },
      question: "낮에 고철을 주운 뒤 기지 수리 방법을 찾기 쉬울까요?"
    }
  };
  const times = { short: "30초 미만", minute: "30초~2분 미만", mid: "2~5분 미만", long: "5분 이상" };
  const prefix = "5rak:play:";
  const week = () => fr.weekKey(Date.now());
  const key = (game, monday, version, mode) => ["play", game.slug, monday, "v" + version, mode].join(".");
  const eligible = g => g && g.team && g.status === "live" && !g.hidden && rules[g.slug] &&
    Number.isSafeInteger(g.version) && g.version > 0;
  function read(group) {
    return JSON.parse(localStorage.getItem(prefix + group) || "{}");
  }
  fr.metrics = { rules, times, week, key, read, eligible };
  if (fr.test || !Object.hasOwn(rules, fr.slug)) return;

  const rule = rules[fr.slug];
  const mode = fr.lesson ? "class" : "free";
  let pending = [];
  let game, run, previous, visitWeek, started = false;
  // 기록 창의 '다시 하기'만 새로고침을 넘겨요. 다음 문서가 즉시 소비하는 표시 하나예요.
  const retryKey = "5rak:retry:" + fr.slug + ":" + mode;
  try {
    const retry = sessionStorage.getItem(retryKey);
    sessionStorage.removeItem(retryKey);
    if (retry === "1" && performance.getEntriesByType("navigation")[0]?.type === "reload") previous = "failed";
  } catch (_) {}
  function beforeReplay() {
    if (run || previous !== "failed") return;
    try { sessionStorage.setItem(retryKey, "1"); } catch (_) {}
  }

  function record(monday, metric, amount = 1) {
    if (!game) {
      pending?.push([monday, metric, amount]);
      return;
    }
    const group = key(game, monday, game.version, mode);
    try {
      const totals = read(group);
      totals[metric] = (totals[metric] || 0) + amount;
      localStorage.setItem(prefix + group, JSON.stringify(totals));
    } catch (_) {} // 저장이 막혀도 게임과 전체 집계는 계속돼요.
    if (metric === "start") {
      try { fr.data.recordPlay(fr.slug); } catch (_) {} // 예전 저장값이 손상돼도 진행해요.
    }
    if (metric !== "ms") fr.count(group + "." + metric, true);
  }
  function visit() {
    if (visitWeek || document.hidden) return;
    visitWeek = week();
    record(visitWeek, "visit");
    if (game) fr.count(new URL("games/" + game.slug + "/", fr.homeUrl).pathname);
  }
  visit();
  fr.findGame(fr.slug).then(g => {
    if (!eligible(g)) return;
    game = g;
    if (visitWeek) fr.count(new URL("games/" + g.slug + "/", fr.homeUrl).pathname);
    pending.forEach(args => record(...args));
  }).catch(() => {}).finally(() => { pending = null; }); // 목록을 확인하지 못하면 보내지 않아요.

  function tick() {
    if (!run) return;
    const now = performance.now();
    if (run.since !== null) run.ms += now - run.since;
    run.since = document.hidden || run.paused ? null : now;
  }
  function emit(metric) { record(run.week, metric); }
  function end(result) {
    if (!run) return;
    tick();
    emit(result);
    if (result !== "exit" && !rule.endless && Object.keys(rule.fail).length) emit("resolved");
    if (result === "exit" && !run.passed) emit("exit-" + run.stage);
    record(run.week, "ms", Math.round(run.ms));
    emit(run.ms < 30000 ? "short" : run.ms < 120000 ? "minute" : run.ms < 300000 ? "mid" : "long");
    previous = result;
    run = null;
  }
  function start(stage, automatic = false) {
    if (!Number.isSafeInteger(stage) || stage < 1 || stage > (rule.max || 9999)) return;
    if (run && run.stage === stage) return;
    if (run && !run.passed) end("exit");
    if (!run) {
      run = { week: week(), since: null, ms: 0, actions: new Set() };
      emit("start");
      if (!started && visitWeek) { record(visitWeek, "first"); started = true; }
      if (automatic) emit("auto");
      else if (previous === "failed") emit("retry");
    }
    run.stage = stage;
    run.passed = false;
    run.paused = false;
    tick();
    emit("reach-" + stage);
  }
  function pause(value) {
    if (!run) return;
    run.paused = value;
    tick();
  }
  function pass(complete = false) {
    if (!run || run.passed) return;
    run.passed = true;
    emit("pass-" + run.stage);
    pause(true);
    if (complete) end("complete");
  }
  function fail(reason) {
    if (!run || run.passed || typeof reason !== "string" || !Object.hasOwn(rule.fail, reason)) return;
    emit("fail-" + run.stage + "-" + reason);
    end("failed");
  }
  function action(code) {
    if (!run || typeof code !== "string" || run.actions.has(code) || !Object.hasOwn(rule.actions, code)) return;
    run.actions.add(code);
    emit("do-" + code);
  }
  fr.play = { start, pass, fail, action, pause, beforeReplay, exit: () => end("exit") };
  document.addEventListener("visibilitychange", () => { visit(); tick(); });
  window.addEventListener("pagehide", e => {
    if (!e.persisted) end("exit");
    else if (run) { tick(); run.since = null; }
  });
  window.addEventListener("pageshow", tick);
})(window.FiveRak);
