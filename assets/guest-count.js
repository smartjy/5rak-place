// 전광판용 누적 손님. 게임별 카드와 리포트의 조회 조건은 그대로 둔다.
(function (fr) {
  "use strict";

  // 종료일은 포함하지 않는다. 이 날부터 TOTAL에 놀이 이벤트가 섞인다.
  const boundary = "2026-12-30";
  const history = "TOTAL.json?start=2026-11-17&end=" + boundary;
  let prior;

  async function read(key, signal) {
    const response = await fetch(fr.counter + "/counter/" + key, {
      credentials: "omit", referrerPolicy: "no-referrer", signal
    });
    const value = String((await response.json()).count);
    if (response.status === 404 && value === "0" && key !== history) return 0;
    if (!response.ok || !/^(?:\d+|\d{1,3}(?:[ ,.\u00a0]\d{3})+)$/.test(value)) throw Error("counter");
    const n = Number(value.replace(/\D/g, ""));
    if (!Number.isSafeInteger(n) || (key === history && !n)) throw Error("count");
    return n;
  }

  fr.guestCount = async function () {
    if (!fr.counter) return fr.visitorCount(); // 로컬 체험·점검 모드 유지
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 20000);
    try {
      const catalog = await fr.catalog();
      const paths = new Set(["", "rank.html", "cinematic.html", "games/fom/index.html"]);
      for (const game of catalog.games.concat(catalog.specials)) {
        if (game.status === "live" && !game.hidden && /^[a-z0-9-]+$/.test(game.slug)) {
          paths.add("games/" + game.slug + "/");
        }
      }
      // 첫 화면 index.html은 /로, 학생 게임은 폴더 경로로 이미 통합돼 있다.
      const keys = Array.from(paths, path => new URL(path, fr.homeUrl).pathname + ".json?start=" + boundary);
      if (prior === undefined) prior = await read(history, ctrl.signal);
      const totals = await Promise.all(Array.from({ length: 4 }, async () => {
        let subtotal = 0;
        while (keys.length) subtotal += await read(keys.shift(), ctrl.signal);
        return subtotal;
      }));
      return totals.reduce((sum, n) => sum + n, prior);
    } catch {
      ctrl.abort();
      return null; // 실패 시 전광판에 마지막으로 확인한 수를 유지한다.
    } finally {
      clearTimeout(timer);
    }
  };
})(window.FiveRak);
