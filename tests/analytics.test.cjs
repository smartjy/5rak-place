const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const catalog = require("../games.json");
const read = path => fs.readFileSync(path, "utf8");
const active = catalog.games.filter(g => g.team && !g.hidden && g.status === "live");

async function simulate(slug, options = {}) {
  const site = options.site || "https://smartjy.github.io/5rak-place/";
  const location = new URL("games/" + slug + "/" + (options.query || ""), site);
  const requests = [], storage = new Map(), events = {};
  const listen = (name, fn) => { events[name] = fn; };
  let now = 0;
  const tab = options.tab || new Map();
  const ctx = vm.createContext({
    sessionStorage: { getItem: k => tab.get(k), setItem: (k,v) => tab.set(k,v), removeItem: k => tab.delete(k) },
    location, URL, URLSearchParams, navigator: { webdriver: !!options.robot },
    performance: { now: () => now, getEntriesByType: () => [{ type: options.navigation }] },
    addEventListener: listen,
    document: { currentScript: { src: site + "lib/5rak.js" }, hidden: false, addEventListener: listen },
    localStorage: {
      getItem(k) { if (options.blocked) throw Error("blocked"); return storage.get(k); },
      setItem(k, v) { if (options.blocked) throw Error("blocked"); storage.set(k, v); }
    },
    fetch: async (url, init) => {
      if (String(url) === site + "games.json") return { ok: true, json: () => options.catalog || catalog };
      requests.push({ url: new URL(url), init });
      return { ok: true };
    }
  });
  ctx.window = ctx;
  for (const f of ["lib/5rak.js", "lib/play.js"]) vm.runInContext(read(f), ctx, { filename: f });
  await new Promise(resolve => setImmediate(resolve));
  const fr = ctx.FiveRak;
  return { fr, p: fr.play, storage, requests, events, ctx,
    advance: ms => { now += ms; },
    data: () => {
      const game = active.find(g => g.slug === slug);
      return fr.metrics.read(fr.metrics.key(game, fr.metrics.week(), game.version, fr.lesson ? "class" : "free"));
    }
  };
}

test("공개 학생 게임마다 스크립트, 버전, 시작·통과·실패·행동 연결을 유지한다", async () => {
  const { fr } = await simulate("_sample");
  assert.deepEqual(Object.keys(fr.metrics.rules).sort(), active.map(g => g.slug).sort());
  for (const game of active) {
    const { slug } = game;
    assert.ok(fr.metrics.eligible(game), slug);
    assert.ok(catalog.teams.find(t => t.id === game.team)?.key);
    const root = "games/" + slug + "/";
    const html = read(root + "index.html");
    assert.equal(html.match(/src="\.\.\/\.\.\/lib\/play\.js\?v=\d+"/g)?.length, 1, slug);
    assert.ok(html.indexOf("lib/5rak.js") >= 0 && html.indexOf("lib/5rak.js") < html.indexOf("lib/play.js"));
    const js = [html, ...Array.from(html.matchAll(/src="([\w-]+\.js)(?:\?[^"]*)?"/g), x => read(root + x[1]))].join("\n");
    for (const method of ["start", "pass", "action", "pause", ...(Object.keys(fr.metrics.rules[slug].fail).length ? ["fail"] : [])]) {
      assert.ok(js.includes("FiveRak?.play?." + method + "("), slug + "/" + method);
    }
    for (const action of Object.keys(fr.metrics.rules[slug].actions)) assert.ok(js.includes("'" + action + "'"), slug + "/" + action);
    assert.ok(js.includes("FiveRak.submitScore"), slug);
    if (slug === "wanted-killer") {
      const list = js.slice(js.indexOf("const CRIMS=["), js.indexOf("const STAGE_MAX="));
      assert.equal(fr.metrics.rules[slug].max, list.match(/\{id:'/g).length);
    }
  }
});

test("실패·재도전·단계·행동과 활성 시간은 중복되지 않는다", async () => {
  const s = await simulate("lantern-maze", { query: "?class&private=never-send" });
  const { p, events, ctx, advance } = s;
  assert.deepEqual(Object.keys(s.data()), ["visit"]);
  p.start(1); p.start(1); p.action("key"); p.action("key"); p.action("private");
  advance(1500);
  ctx.document.hidden = true; events.visibilitychange(); advance(45000);
  events.pagehide({ persisted: true }); advance(4000);
  ctx.document.hidden = false; events.pageshow(); events.visibilitychange();
  p.pause(true); advance(7000); p.pause(false); advance(500);
  p.pass(); p.pass(); advance(60000);
  p.start(2); advance(1000); p.fail("private"); p.fail("monster"); p.fail("monster");
  p.start(2); advance(31000); p.pass(true); p.pass(true);
  events.pagehide({ persisted: false });
  assert.deepEqual({ ...s.data() }, { visit: 1, first: 1, start: 2, "reach-1": 1, "do-key": 1,
    "pass-1": 1, "reach-2": 2, "fail-2-monster": 1, failed: 1, resolved: 2, ms: 34000,
    short: 1, retry: 1, "pass-2": 1, complete: 1, minute: 1 });
  for (const { url, init } of s.requests) {
    assert.equal(url.origin + url.pathname, "https://kakiblue888.goatcounter.com/count");
    assert.equal(init.referrerPolicy, "no-referrer");
    assert.equal(init.credentials, "omit");
    assert.doesNotMatch(url.href, /private|never-send|34000/);
    const q = url.searchParams;
    if (q.has("e")) {
      assert.equal(q.get("ns"), "1");
      assert.match(q.get("p"), /^play\.lantern-maze\.\d{4}-\d\d-\d\d\.v1\.class\.[a-z0-9-]+$/);
      assert.deepEqual([...q.keys()], ["p", "e", "ns"]);
    }
  }
  assert.equal(s.requests.filter(r => !r.url.searchParams.has("e")).length, 1);
  assert.equal(s.requests.filter(r => r.url.searchParams.get("p").endsWith(".start")).length, 2);
  assert.equal(s.fr.weekKey(Date.parse("2026-12-27T14:59:59Z")), "2026-12-21");
  assert.equal(s.fr.weekKey(Date.parse("2026-12-27T15:00:00Z")), "2026-12-28");
});

test("탭 전환은 종료가 아니며 자동 부활은 직접 재도전이 아니다", async () => {
  const s = await simulate("wanverse", { site: "http://localhost:8000/5rak-place/" });
  s.p.start(1); s.p.fail("pit"); s.p.start(1, true);
  s.ctx.document.hidden = true; s.events.visibilitychange();
  assert.equal(s.data().exit, undefined);
  s.events.pagehide({ persisted: false }); s.p.exit();
  assert.equal(s.data().exit, 1);
  assert.equal(s.data()["exit-1"], 1);
  assert.equal(s.data().auto, 1);
  assert.equal(s.data().retry, undefined);
  assert.equal(s.requests.length, 0);
});

test("점검·체험·숨김·초대는 빼고 저장 차단과 비운영 주소에서도 안전하다", async () => {
  for (const query of ["?test", "?manage", "?demo", "?debug", "?preview=desert", "#outside", "?class&test"]) {
    const s = await simulate("wanverse", { query });
    assert.equal(s.p, undefined);
    assert.equal(s.requests.length, 0);
    assert.equal(s.storage.size, 0);
  }
  for (const slug of ["_sample", "fom", "doumy-2d"]) {
    const s = await simulate(slug);
    assert.equal(s.p, undefined);
    assert.ok(!s.requests.some(r => r.url.searchParams.has("e")));
  }
  const hidden = await simulate("doumy", { catalog: { games: [{ ...active[0], hidden: true }] } });
  hidden.p?.start(1);
  assert.equal(hidden.storage.size, 0);
  assert.equal(hidden.requests.length, 0);
  for (const cfg of [{ site: "https://localhost:9000/" }, { robot: true }, { site: "https://other.example/" }]) {
    const s = await simulate("doumy", cfg);
    s.p.start(1); s.p.exit();
    assert.equal(s.requests.length, 0);
  }
  const s = await simulate("doumy", { blocked: true });
  s.p.start(1); s.p.fail("duel");
  assert.ok(s.requests.some(r => r.url.searchParams.get("p").endsWith(".fail-1-duel")));
});

test("버전과 수업 구분, 첫 방문과 판 시작의 주 경계가 섞이지 않는다", async () => {
  const s = await simulate("doumy", { catalog: { games: [{ ...active[0], version: 2 }] } });
  const group = "play.doumy." + s.fr.metrics.week() + ".v2.free";
  s.fr.weekKey = () => "2030-01-07";
  s.p.start(1); s.p.action("melee");
  s.fr.weekKey = () => "2030-01-14";
  s.p.fail("duel"); s.p.start(1);
  assert.deepEqual({ ...s.fr.metrics.read(group) }, { visit: 1, first: 1 });
  const prior = s.fr.metrics.read("play.doumy.2030-01-07.v2.free");
  assert.equal(prior.failed, 1);
  assert.equal(prior["do-melee"], 1);
  assert.equal(s.fr.metrics.read("play.doumy.2030-01-14.v2.free").retry, 1);
  assert.equal(s.fr.metrics.read("play.doumy.2030-01-14.v2.class").start, undefined);
  assert.equal(s.data().start, undefined);
});

test("기록 창의 다시 하기는 다음 실제 시작에서만 한 번 센다", async () => {
  const tab = new Map();
  const first = await simulate("dead-night", { tab });
  first.p.start(1); first.p.fail("base"); first.p.beforeReplay();
  assert.equal(first.data().retry, undefined);
  const next = await simulate("dead-night", { tab, navigation: "reload" });
  assert.equal(tab.size, 0);
  assert.equal(next.data().retry, undefined);
  next.p.start(1); next.p.start(1);
  assert.equal(next.data().retry, 1);
  const plain = await simulate("dead-night", { tab, navigation: "reload" });
  plain.p.start(1);
  assert.equal(plain.data().retry, undefined);
});

test("전광판은 분석 도입 전 전체와 이후 페이지 방문만 이어서 센다", async () => {
  const s = await simulate("_sample", { site: "https://play.hwiverse.app/" });
  const calls = [];
  let faulty = false;
  await s.fr.catalog(); // 카운터 응답을 대체하기 전에 실제 게임 목록을 읽는다.
  s.fr.counter = "https://example.org";
  s.ctx.AbortController = AbortController;
  s.ctx.setTimeout = setTimeout;
  s.ctx.clearTimeout = clearTimeout;
  s.ctx.fetch = async (url, options) => {
    const key = String(url).split("/counter/")[1];
    calls.push([key, options.credentials, options.referrerPolicy]);
    let count = "0";
    if (key === "TOTAL.json?start=2026-11-17&end=2026-12-30") count = "1,200";
    if (key === "/5rak-place/.json?start=2026-12-30") count = "6";
    if (key.includes("/games/wanverse/")) count = faulty ? "bad" : "5";
    if (key.includes("/games/fom/index.html")) count = "2";
    if (key.includes("/rank.html")) count = "1";
    return { ok: count !== "0", status: count === "0" ? 404 : 200, json: async () => ({ count }) };
  };
  vm.runInContext(read("assets/guest-count.js"), s.ctx);
  assert.equal(await s.fr.guestCount(), 1214);
  assert.equal(calls.length, new Set(calls.map(c => c[0])).size);
  for (const [key, creds, ref] of calls) {
    assert.ok(key === "TOTAL.json?start=2026-11-17&end=2026-12-30" ||
      /^\/5rak-place\/(?:rank\.html|cinematic\.html|games\/[a-z0-9-]+\/(?:index\.html)?)?\.json\?start=2026-12-30$/.test(key), key);
    assert.equal(creds, "omit");
    assert.equal(ref, "no-referrer");
  }
  faulty = true;
  assert.equal(await s.fr.guestCount(), null);
  assert.equal(calls.filter(c => c[0].startsWith("TOTAL")).length, 1);
  s.fr.counter = null;
  const before = calls.length;
  assert.equal(await s.fr.guestCount(), null);
  assert.equal(calls.length, before);
});

test("공개 오락실에는 리포트 페이지나 진입 링크가 없다", () => {
  for (const path of ["analytics.html", "assets/analytics.js", "assets/analytics.css"]) {
    assert.equal(fs.existsSync(path), false, path);
  }
  for (const path of ["index.html", "rank.html", "cinematic.html", "assets/portal.js"]) {
    assert.doesNotMatch(read(path), /analytics\.html|팀별 주간 리포트/);
  }
});

test("기존 주소와 새 도메인은 같은 방문 집계 키를 쓰고 점검은 제외한다", async () => {
  for (const site of ["https://smartjy.github.io/5rak-place/", "https://play.hwiverse.app/"]) {
    const s = await simulate("wanverse", { site });
    assert.equal(s.fr.homeUrl, site);
    s.p.start(1);
    const paths = s.requests.map(r => r.url.searchParams.get("p"));
    assert.equal(paths.filter(p => p === "/5rak-place/games/wanverse/").length, 1);
    assert.ok(paths.some(p => p.startsWith("play.wanverse.") && p.endsWith(".start")));
    await s.fr.visitorCount("wanverse");
    assert.equal(s.requests.at(-1).url.pathname, "/counter//5rak-place/games/wanverse/.json");
    const lesson = await simulate("wanverse", { site, query: "?class" });
    assert.ok(lesson.requests.some(r => r.url.searchParams.get("p").endsWith(".class.visit")));
    assert.equal((await simulate("wanverse", { site, query: "?test" })).requests.length, 0);
  }
  assert.equal((await simulate("wanverse", { site: "https://blog.hwiverse.app/" })).requests.length, 0);
});
