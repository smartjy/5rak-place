/* 게임 목록에서 howto가 있는 게임들의 사용 방법을 보여 줘요. 누르기 전에는 영상을 받지 않아요. */
(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); };
  var status = $("film-status"), watch = $("watch"), movie = $("movie"), poster = $("poster");
  var path = "", howto = null, start = 0;

  function clock(sec) {
    return Math.floor(sec / 60) + ":" + String(Math.floor(sec % 60)).padStart(2, "0");
  }
  function el(tag, cls, text) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text) node.textContent = text;
    return node;
  }

  function closeMovie() {
    movie.pause();
    movie.hidden = true;
    if (movie.getAttribute("src")) { movie.removeAttribute("src"); movie.load(); }
    watch.hidden = false;
  }
  function failed() {
    closeMovie();
    status.textContent = "영상을 열지 못했어요. 영상 보기를 다시 눌러 주세요.";
    status.hidden = false;
    watch.focus({ preventScroll: true });
  }
  function play(at) {
    start = at;
    status.hidden = true;
    watch.hidden = true;
    movie.hidden = false;
    if (!movie.getAttribute("src")) movie.src = path + howto.video;
    else if (movie.readyState > 0) movie.currentTime = at;
    movie.focus({ preventScroll: true });
    movie.scrollIntoView({ block: "nearest" });
    movie.play().catch(function (error) {
      if (error.name !== "AbortError" && !movie.hidden) failed();
    });
  }

  function skill(step) {
    var item = el("li");
    var button = el("button", "skill");
    button.type = "button";
    var head = el("span", "skill-head");
    head.append(el("strong", "", step.name));
    if (step.who) head.append(el("span", "skill-who", step.who));
    var body = el("span", "skill-body");
    body.append(head, el("span", "", step.how));
    if (step.tip) body.append(el("span", "skill-tip", step.tip));
    button.append(body, el("span", "skill-time num", "▶ " + clock(step.at)));
    button.addEventListener("click", function () { play(step.at); });
    item.append(button);
    return item;
  }

  function show(game) {
    closeMovie();
    path = "games/" + encodeURIComponent(game.slug) + "/";
    howto = game.howto;
    poster.hidden = false;
    poster.src = path + howto.poster;
    $("duration").textContent = howto.duration;
    $("film-title").textContent = game.title;
    $("film-intro").textContent = howto.intro;
    $("trailer-game").href = path;
    watch.setAttribute("aria-label", game.title + " 사용 방법 영상 보기 " + howto.duration);
    $("skills").replaceChildren.apply($("skills"), howto.steps.map(skill));
    status.hidden = true;
    $("film").hidden = false;
  }

  poster.addEventListener("error", function () { poster.hidden = true; });
  movie.addEventListener("loadedmetadata", function () { if (start) movie.currentTime = start; });
  movie.addEventListener("error", function () { if (movie.getAttribute("src")) failed(); });
  watch.addEventListener("click", function () { play(0); });
  window.addEventListener("pagehide", function () { movie.pause(); });

  FiveRak.catalog().then(function (catalog) {
    var games = catalog.games.concat(catalog.specials).filter(function (g) { return !g.hidden && g.status === "live" && g.howto; });
    if (!games.length) {
      status.textContent = "아직 올라온 사용 방법이 없어요.";
      return;
    }
    var asked = new URLSearchParams(location.search).get("game");
    var first = games.find(function (g) { return g.slug === asked; }) || games[0];
    if (games.length > 1) {
      var tabs = games.map(function (game) {
        var tab = el("button", "guide-tab", game.title);
        tab.type = "button";
        tab.setAttribute("aria-pressed", String(game === first));
        tab.addEventListener("click", function () {
          tabs.forEach(function (other) { other.setAttribute("aria-pressed", String(other === tab)); });
          show(game);
        });
        return tab;
      });
      $("guide-tabs").append.apply($("guide-tabs"), tabs);
      $("guide-tabs").hidden = false;
    }
    show(first);
  }).catch(function () {
    status.textContent = "사용 방법을 불러오지 못했어요. 잠시 뒤에 다시 열어 주세요.";
  });
})();
