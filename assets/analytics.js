(function (fr) {
  "use strict";
  const m = fr.metrics;
  const $ = id => document.getElementById(id);
  const query = new URLSearchParams(location.search);
  const cache = new Map();
  const sections = ["summary", "stages", "actions", "play-time"];
  let games, game, rule, request;
  const positive = n => Number.isSafeInteger(n) && n > 0;
  const number = n => Number.isSafeInteger(n) && n >= 0 ? n.toLocaleString("ko-KR") : "—";
  const percent = (a, b) => positive(b) && Number.isSafeInteger(a) && a >= 0 && a <= b
    ? Math.round(100 * a / b) + "%" : "—";
  const label = n => game.slug === "lantern-maze" && n === 5 ? "바깥 추격전" :
    game.slug === "wanverse" ? "전장 1-" + n : n + rule.unit;

  function element(tag, text) {
    const el = document.createElement(tag);
    if (text != null) el.textContent = text;
    return el;
  }
  function link(parent, text, team, slug, active) {
    const a = element("a", text);
    const params = new URLSearchParams(query);
    params.set("team", team.key);
    if (slug) params.set("game", slug);
    else params.delete("game");
    a.href = "?" + params;
    if (active) a.setAttribute("aria-current", "page");
    $(parent).append(a);
    return a;
  }
  function table(id, title, rows) {
    const t = element("table");
    const head = t.createTHead().insertRow();
    for (const name of [title, "살펴볼 주", "비교할 주"]) {
      const th = element("th", name);
      th.scope = "col";
      head.append(th);
    }
    const body = t.createTBody();
    for (const [name, ...values] of rows) {
      const tr = body.insertRow();
      const th = element("th", name);
      th.scope = "row";
      tr.append(th);
      for (const value of values) tr.append(element("td", typeof value === "string" ? value : number(value)));
    }
    $(id).append(t);
  }

  // 공개 counter만 읽어요. 없는 경로와 통신 실패를 0으로 바꾸지 않아요.
  function counter(path, signal) {
    return readCount(encodeURIComponent(path) + ".json", signal);
  }
  async function readCount(path, signal) {
    if (cache.has(path)) return cache.get(path);
    const res = await fetch(fr.counter + "/counter/" + path, {
      credentials: "omit", referrerPolicy: "no-referrer", signal
    });
    if (res.status === 404) { cache.set(path, null); return null; }
    if (!res.ok) throw Error("counter");
    const { count } = await res.json();
    const raw = String(count);
    if (!/^([0-9]+|[0-9]{1,3}([ ,.\u00a0][0-9]{3})+)$/.test(raw)) throw Error("count");
    const n = Number(raw.replace(/[^0-9]/g, ""));
    if (!Number.isSafeInteger(n)) throw Error("count");
    // 기록 없음과 실제 0을 구별할 수 없는 경우 빈칸으로 표시한다.
    cache.set(path, n || null);
    return n || null;
  }

  function reasons(n) {
    return Object.keys(rule.fail).map(code => "fail-" + n + "-" + code);
  }
  async function collect(group, monday, n, signal) {
    if ($("source").value === "local") return m.read(group);
    if (monday < playWeek) return {};
    const data = {};
    async function get(keys) {
      // 선택한 게임의 한 단계만 불러와요. 두 주를 합쳐 동시에 네 요청까지예요.
      async function worker() {
        while (keys.length && !signal.aborted) {
          const k = keys.shift();
          data[k] = await counter(group + "." + k, signal);
        }
      }
      await Promise.all([worker(), worker()]);
    }
    await get(["visit", "start"]);
    if (positive(data.visit)) await get(["first"]);
    if (!positive(data.start)) return data;
    const keys = ["exit", "reach-" + n, ...Object.keys(m.times),
      ...Object.keys(rule.actions).map(k => "do-" + k)];
    if (!rule.endless) keys.push("complete");
    if (Object.keys(rule.fail).length) keys.push("failed", "retry");
    if (!rule.endless && Object.keys(rule.fail).length) keys.push("resolved");
    if (game.slug === "wanverse") keys.push("auto");
    await get(keys);
    if (positive(data["reach-" + n])) await get(["pass-" + n, "exit-" + n, ...reasons(n)]);
    return data;
  }

  // 게임 페이지 방문은 수업 구분이나 버전 기록보다 먼저 수집했다.
  const day = (date, offset) => new Date(Date.parse(date) + offset * 86400000).toISOString().slice(0, 10);
  const shortDate = date => date.slice(5).replace("-", "/");
  const range = date => shortDate(date) + " ~ " + shortDate(day(date, 6));
  const visits = value => positive(value) ? number(value) + "회" : "—";
  const firstDay = "2026-11-17";
  const playWeek = "2026-12-28";
  function pageKey(g, monday) {
    const path = new URL("games/" + g.slug + "/", fr.homeUrl).pathname;
    const start = monday && monday > firstDay ? monday : firstDay;
    return path + ".json?start=" + start + (monday ? "&end=" + day(monday, 6) : "");
  }

  async function visitTrend(local, mode, signal) {
    const monday = $("week").value, previous = day(monday, -7);
    const now = monday === m.week();
    const version = $("version").value;
    const filtered = local || $("filtered").checked;
    const dates = Array.from({length: 6}, (_, i) => day(monday, (i - 5) * 7));
    const values = new Map();
    let failed = false;
    const jobKey = (g, date) => g.slug + "/" + date;
    const jobs = [];
    const add = (g, date) => {
      jobs.push(async () => {
        let value;
        try {
          if (filtered) {
            const group = m.key(g, date, g === game ? version : g.version, mode);
            value = local ? m.read(group).visit : date >= playWeek ? await counter(group + ".visit", signal) : null;
          } else if (!date || day(date, 6) >= firstDay) {
            value = await readCount(pageKey(g, date), signal);
          }
        } catch { failed = true; }
        if (signal.aborted) return;
        values.set(jobKey(g, date), value);
        const slot = date === monday ? "week" : date === previous ? "previous" : !date ? "total" : null;
        if (slot) {
          const node = $(g.slug + "-" + slot);
          node.textContent = visits(value);
          node.setAttribute("aria-label", $(slot === "previous" ? "prev-label" : slot + "-label").textContent + " " +
            (positive(value) ? visits(value) : "기록 미확인"));
        }
      });
    };
    $("games").classList.toggle("filtered", filtered);
    $("columns").classList.toggle("filtered", filtered);
    $("week-label").textContent = now ? "이번 주" : shortDate(monday);
    $("prev-label").textContent = now ? "지난주" : shortDate(previous);
    $("ongoing").hidden = !now;
    $("filtered").parentElement.hidden = local;
    $("visit-scope").textContent = filtered
      ? (local ? "이 브라우저" : "모든 기기") + " · " + (mode === "class" ? "수업" : "평소") +
        " · 선택한 게임은 v" + version + ", 다른 게임은 최신 버전이에요."
      : "모든 버전의 평소·수업 방문을 합쳤어요. 누적은 2026.11.17부터예요.";
    $("visits-title").textContent = game.title + " · 6주 방문";
    $("trend-scope").textContent = "방문 기록을 확인하고 있어요.";
    $("visits").hidden = false;
    for (const g of games) {
      for (const name of ["week","previous","total"]) $(g.slug + "-" + name).textContent = "…";
      add(g, monday);
      add(g, previous);
      if (!filtered) add(g, null);
    }
    for (const date of dates.slice(0, 4)) add(game, date);
    async function worker() {
      while (jobs.length && !signal.aborted) await jobs.shift()();
    }
    await Promise.all([worker(), worker()]);
    if (request.signal !== signal) return;
    if (signal.aborted) {
      for (const el of document.querySelectorAll("#games .count")) {
        if (el.textContent === "…") el.textContent = "—";
      }
      failed = true;
    }
    const weeks = dates.map(date => ({date, count: values.get(jobKey(game, date))}));
    const max = Math.max(...weeks.map(w => w.count || 0));
    const a = weeks[5].count, b = weeks[4].count;
    const comparison = now ? "지난주" : "그 전 주";
    const current = now ? "이번 주" : range(monday);
    $("trend-scope").textContent = failed && !max ? "방문 기록을 불러오지 못했어요. 잠시 뒤 다시 열어 주세요." : positive(a)
      ? (positive(b) ? comparison + " " + visits(b) + " · " : "") + current + (now ? " 지금까지 " : " ") + visits(a)
      : max ? current + " 방문 수는 아직 확인할 수 없어요." : "이 기간에 확인된 방문 기록이 없어요.";
    const bars = $("trend-bars");
    bars.hidden = !max;
    for (const { date, count } of weeks) {
      const item = element("li");
      const value = element("strong", visits(count));
      const bar = element("i");
      bar.setAttribute("aria-hidden", "true");
      if (positive(count)) bar.style.height = "max(3px, " + (100 * count / max) + "%)";
      const tick = element("time", shortDate(date));
      tick.dateTime = date;
      if (date === monday) item.className = now ? "in-progress" : "selected";
      item.setAttribute("aria-label", date + " 시작 주, " + (positive(count) ? visits(count) : "기록 미확인"));
      item.append(value, bar, tick);
      bars.append(item);
    }
    $("trend-note").textContent = (failed && max ? "일부 기록을 불러오지 못했어요. " : "") +
      (max ? "날짜는 주가 시작되는 월요일이에요. " : "") +
      (Array.from(values.values()).some(v => !positive(v)) ? "‘—’는 기록 미확인이에요." : "");
  }
  function draw(data, local, stage) {
    const row = (text, value) => [text, ...data.map(d => typeof value === "function" ? value(d) : d[value])];
    const entries = (obj, prefix = "") => Object.entries(obj).map(([k, text]) => row(text, prefix + k));
    const canFail = Object.keys(rule.fail).length > 0;
    const rows = [row("방문", "visit"), row("첫 판까지 간 방문", "first"),
      row("방문 중 시작 비율", d => percent(d.first, d.visit)), row("시작한 판", "start")];
    if (canFail) rows.push(row("실패한 판", "failed"), row("직접 재도전", "retry"));
    if (game.slug === "wanverse") rows.push(row("자동 부활", "auto"));
    if (!rule.endless) rows.push(row("완료한 판", "complete"), row("완료율", d => percent(d.complete, d.start)));
    rows.push(row("나간 기록", "exit"), row("중간 종료 추정", d => {
      const done = rule.endless ? d.failed : canFail ? d.resolved : d.complete;
      if (!positive(d.start) || (!local && !positive(done))) return null;
      if ((d.complete || 0) + (d.failed || 0) > (done || 0)) return null;
      const estimate = d.start - (done || 0);
      return estimate >= (d.exit || 0) ? estimate : null;
    }));
    table("summary", "게임 전체", rows);

    const observed = new Set([stage]);
    if (local) for (const d of data) {
      for (const k of Object.keys(d)) if (/^reach-[1-9]\d{0,3}$/.test(k)) observed.add(+k.slice(6));
    }
    const levels = [...observed].sort((a, b) => a - b);
    const current = data[0];
    let finding;
    for (const n of levels) {
      const reach = "reach-" + n, pass = "pass-" + n;
      if (!data.some(d => positive(d[reach])) && (n !== stage || local && levels.length > 1)) continue;
      const detail = [row("도달", reach), row("통과", pass), row("통과율", d => percent(d[pass], d[reach]))];
      for (const [code, text] of Object.entries(rule.fail)) {
        const k = "fail-" + n + "-" + code;
        if (data.some(d => positive(d[k]))) detail.push(row("실패 · " + text, k));
        if (positive(current[k]) && current[k] <= current[reach] && (!finding || current[k] > finding.count)) {
          finding = { n, text, count: current[k], reach: current[reach] };
        }
      }
      detail.push(row("도중에 나감", "exit-" + n));
      table("stages", label(n), detail);
    }
    if (!$("stages").children.length) $("stages").append(element("p", label(stage) + " 도달 기록을 아직 확인할 수 없어요."));
    table("actions", "행동한 판", entries(rule.actions, "do-"));
    const duration = entries(m.times);
    if (local) duration.unshift(row("한 판 평균", d => {
      const count = Object.keys(m.times).reduce((total, k) => total + (d[k] || 0), 0);
      if (!count || !positive(d.ms)) return null;
      return d.ms / count < 1000 ? "1초 미만" : Math.round(d.ms / count / 1000) + "초";
    }), row("놀이 시간 합계", d => {
      if (!positive(d.ms)) return null;
      if (d.ms < 1000) return "1초 미만";
      return Math.floor(d.ms / 60000) + "분 " + Math.floor(d.ms / 1000 % 60) + "초";
    }));
    table("play-time", "놀이 시간별 판", duration);

    const any = data.some(d => positive(d.start));
    const early = $("week").value < playWeek;
    const first = $("week").value === playWeek;
    $("numbers").hidden = !any;
    $("status").textContent = day($("week").value, 6) < firstDay ? "방문 집계를 시작하기 전이에요. 2026년 11월 17일 이후를 골라 보세요." :
      early ? "이 주에는 방문만 기록했어요. 자세한 플레이 기록은 2026년 12월 30일부터 볼 수 있어요." :
      !positive(current.start) && !positive(current.visit) ? "이 조건에서 확인된 플레이가 없어요. 방문만으로는 몇 판을 했는지 알 수 없어요." :
      first ? "플레이는 12월 30일부터 기록했어요. 그 전에는 방문만 셌어요." :
      !positive(data[1].start) ? "비교할 주의 플레이 기록이 부족해요." : "";
    $("insight").hidden = !positive(current.start) && !positive(current.visit);
    $("rounds").textContent = "";
    if ($("insight").hidden) return;
    if (positive(current.start)) {
      $("rounds").textContent = (positive(current.first) && current.first <= current.visit
        ? "이 조건에서 방문 " + current.visit + "회 중 " + current.first + "회는 게임을 시작했어요. " : "") +
        "총 " + number(current.start) + "판" + (positive(current.auto) && current.auto <= current.start
        ? " 중 " + number(current.auto) + "판은 자동 부활로 시작했어요." : "을 시작했어요.");
    }
    if (!positive(current.start)) {
      $("fact").textContent = "방문은 " + number(current.visit) + "회예요. 실제로 몇 판을 했는지는 더 확인해야 해요.";
      $("idea").textContent = "친구가 첫 화면에서 시작하는 방법을 바로 찾을 수 있을까요?";
      $("check").textContent = "시작 버튼의 글씨나 위치 중 한 가지를 바꾸고 다음 주에 방문 중 시작 비율을 비교해요.";
      return;
    }
    const target = finding?.n || levels.find(n => positive(current["reach-" + n]));
    const reach = current["reach-" + target], pass = current["pass-" + target];
    $("fact").textContent = finding
      ? label(target) + "에 도달한 " + finding.reach + "판 중 " + finding.count + "판은 ‘" + finding.text + "’ 때문에 끝났어요." +
        (positive(pass) && pass <= reach ? " " + pass + "판이 통과했어요." : "")
      : positive(pass) && pass <= reach ? label(target) + "에 도달한 " + reach + "판 중 " + pass + "판이 통과했어요."
      : "아직 이 단계의 결과를 확인하기 어려워요.";
    $("idea").textContent = finding && game.slug === "wanverse" && finding.text === rule.fail.pit
      ? rule.question : finding
      ? "‘" + finding.text + "’ 직전에 어떤 안내가 있으면 좋을까요? 친구에게 보여 주고 한 가지를 시험해 보세요."
      : rule.question;
    const old = data[1];
    const rate = percent(pass, reach), before = percent(old["pass-" + target], old["reach-" + target]);
    if (target && rate !== "—" && before !== "—") {
      $("fact").textContent += " " + label(target) + " 통과율은 비교할 주 " + before + ", 살펴볼 주 " + rate + "예요.";
    }
    $("check").textContent = "다음 주에는 같은 조건에서 " + (target ? label(target) + " 통과율" : "시작한 판 수") +
      "이 어떻게 달라졌는지 확인해요. 판이 적으면 한두 번 더 해 보고 판단해요.";
  }

  async function render() {
    request?.abort();
    const ctrl = request = new AbortController();
    const local = $("source").value === "local";
    const n = $("stage").checkValidity() ? Number($("stage").value) : 1;
    const mode = $("mode").value;
    const week = $("week").value;
    const date = (w, v) => shortDate($(w).value) + " v" + $(v).value;
    $("dates").textContent = "비교 설정 · " + date("week", "version") + " ↔ " + date("before", "old");
    $("stage").value = n;
    for (const a of document.querySelectorAll("nav a")) {
      const u = new URL(a.href);
      if (mode === "class") u.searchParams.set("class", "1");
      else u.searchParams.delete("class");
      u.searchParams.set("source", $("source").value);
      u.searchParams.set("week", week);
      u.searchParams.set("before", $("before").value);
      if ($("filtered").checked) u.searchParams.set("filtered", "1");
      else u.searchParams.delete("filtered");
      a.href = u.href;
      a.dataset.modeLink = "";
    }
    $("scope").textContent = local ? "이 브라우저에 저장한 놀이만 보여요. 다른 기기 기록은 빠져요." :
      "모든 기기의 기록은 최대 4시간 늦게 보일 수 있어요.";
    if (mode === "class") $("scope").textContent += " 수업용 게임 열기로 시작한 기록을 모아요.";
    $("play").href = "games/" + game.slug + "/" + (mode === "class" ? "?class" : "");
    $("play").textContent = mode === "class" ? "수업용 게임 열기" : "게임 열기";
    $("hint").textContent = local ? "도달 기록이 있는 단계를 모두 보여요." :
      "전체 기록은 단계 하나씩 볼 수 있어요. 번호를 바꿔 보세요." +
      (game.slug === "lantern-maze" ? " 바깥 추격전은 5번이에요." : "");
    $("jump").hidden = local;
    $("insight").hidden = true;
    $("numbers").hidden = true;
    $("trend-bars").hidden = true;
    $("trend-note").textContent = "";
    $("trend-bars").replaceChildren();
    for (const id of sections) $(id).replaceChildren();
    $("status").textContent = "기록을 읽고 있어요.";
    const groups = [["week", "version"], ["before", "old"]].map(([w, v]) => m.key(game, $(w).value, $(v).value, mode));
    const timer = setTimeout(() => ctrl.abort(), 30000);
    const trend = visitTrend(local, mode, ctrl.signal);
    try {
      const a = collect(groups[0], week, n, ctrl.signal);
      const result = await Promise.all([a, groups[0] === groups[1] ? a : collect(groups[1], $("before").value, n, ctrl.signal)]);
      if (request !== ctrl) return;
      if (ctrl.signal.aborted) throw Error("timeout");
      draw(result, local, n);
    } catch {
      if (request !== ctrl) return;
      $("status").textContent = local ? "저장된 기록을 읽지 못했어요. 브라우저 저장 설정을 확인해 주세요." :
        "전체 기록을 받지 못했어요. 인터넷 연결을 확인하고 다시 열어 주세요.";
    } finally { await trend; clearTimeout(timer); }
  }

  fr.catalog().then(c => {
    const team = c.teams.find(t => t.key === query.get("team")) || c.teams[0];
    games = c.games.filter(g => m.eligible(g) && g.team === team.id);
    game = games.find(g => g.slug === query.get("game")) || games[0];
    rule = m.rules[game.slug];
    c.teams.forEach(t => {
      const a = link("teams", t.emoji + " " + t.name, t, null, t === team);
      a.style.setProperty("--team", t.color);
    });
    games.forEach(g => {
      const a = link("games", g.title, team, g.slug, g === game);
      const img = element("img");
      img.src = "games/" + g.slug + "/" + g.thumb;
      img.alt = "";
      const name = element("span", g.title);
      name.className = "game-name";
      a.replaceChildren(img, name);
      for (const slot of ["week", "previous", "total"]) {
        const count = element("span", "…");
        count.id = g.slug + "-" + slot;
        count.className = "count " + slot;
        a.append(count);
      }
    });
    for (let i = 0; i <= 12; i++) {
      const monday = fr.weekKey(Date.now() - i * 604800000);
      const name = (i === 0 ? "이번 주 " : i === 1 ? "지난주 " : "") + range(monday);
      if (i < 12) $("week").add(new Option(name, monday));
      $("before").add(new Option(name, monday));
    }
    const choose = (id, fallback) => {
      const index = Array.from($(id).options).findIndex(o => o.value === query.get(id));
      $(id).selectedIndex = index < 0 ? fallback : index;
    };
    choose("week", 0);
    choose("before", $("week").selectedIndex + 1);
    $("filtered").checked = query.has("filtered");
    $("filtered").onchange = render;
    $("week").onchange = () => {
      $("before").selectedIndex = $("week").selectedIndex + 1;
    };
    for (let i = game.version; i >= 1; i--) {
      for (const id of ["version", "old"]) $(id).add(new Option("v" + i, i));
    }
    $("title").textContent = game.title + " 플레이";
    $("rule").textContent = rule.start;
    $("unit").textContent = rule.unit + " 번호";
    $("stage").max = rule.max || 9999;
    $("mode").value = fr.lesson ? "class" : "free";
    if (fr.counter) $("source").value = query.get("source") === "local" ? "local" : "all";
    else {
      $("source").options[1].disabled = true;
      $("source").options[1].textContent = "모든 기기 · 운영 사이트에서만";
    }
    $("jump").onsubmit = e => { e.preventDefault(); render(); };
    document.querySelectorAll("select").forEach(s => s.addEventListener("change", render));
    // 게임에서 뒤로 가기 또는 다른 탭에서 플레이한 뒤 돌아왔을 때 갱신해요.
    window.addEventListener("pageshow", e => {
      if (e.persisted) { cache.clear(); render(); }
    });
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden && $("source").value === "local") render();
    });
    $("loading").hidden = true;
    $("report").hidden = false;
    render();
  }).catch(() => { $("loading").textContent = "게임 목록을 읽지 못했어요. 오락실 사이트에서 다시 열어 주세요."; });
})(window.FiveRak);
