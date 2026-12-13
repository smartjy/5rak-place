/* 게임 목록에서 공개된 예고편을 골라요. 재생을 누르기 전에는 그림만 받아요. */
(function () {
  "use strict";
  var status = document.getElementById("film-status");
  var watch = document.getElementById("watch");
  var movie = document.getElementById("movie");

  function showFilm(game, team) {
    var path = "games/" + encodeURIComponent(game.slug) + "/";
    var trailer = game.trailer;
    var poster = document.getElementById("poster");
    poster.src = path + trailer.poster;
    poster.onerror = function () { poster.hidden = true; };
    document.getElementById("duration").textContent = trailer.duration;
    document.getElementById("film-title").textContent = game.title;
    document.getElementById("film-team").textContent = team ? team.emoji + " " + team.name + " 팀" : "";
    document.getElementById("film-intro").textContent = trailer.intro;
    document.getElementById("trailer-game").href = path;
    watch.setAttribute("aria-label", game.title + " 예고편 재생 " + trailer.duration);
    var track = document.createElement("track");
    track.kind = "captions";
    track.label = "한국어";
    track.srclang = "ko";
    track.src = path + trailer.captions;
    track.default = true;
    movie.appendChild(track);

    function retry() {
      movie.hidden = true;
      watch.hidden = false;
      status.textContent = "영상을 열지 못했어요. 예고편 재생을 다시 눌러 주세요.";
      status.hidden = false;
      watch.focus({ preventScroll: true });
    }

    watch.addEventListener("click", function () {
      status.hidden = true;
      watch.hidden = true;
      movie.hidden = false;
      movie.src = path + trailer.video;
      movie.focus({ preventScroll: true });
      movie.play().catch(function (error) {
        if (error.name !== "AbortError" && !movie.hidden) retry();
      });
    });
    movie.addEventListener("error", retry);
    window.addEventListener("pagehide", function () { movie.pause(); });
    status.hidden = true;
    document.getElementById("film").hidden = false;
  }

  FiveRak.catalog().then(function (catalog) {
    var game = catalog.games.find(function (g) { return !g.hidden && g.status === "live" && g.trailer; });
    if (!game) {
      status.textContent = "아직 공개된 예고편이 없어요.";
      return;
    }
    showFilm(game, catalog.teams.find(function (team) { return team.id === game.team; }));
  }).catch(function () {
    status.textContent = "예고편을 불러오지 못했어요. 잠시 뒤에 다시 열어 주세요.";
  });
})();
