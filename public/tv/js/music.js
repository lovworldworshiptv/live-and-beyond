/*
 * LETT Music on TV: catalogue, player (full page, mini, smallest) and screens.
 * The server builds the catalogue with the website's own rules (/api/tv-music), so what is public,
 * free, blocked or safe for Kids is never decided here.
 */
(function () {
  "use strict";
  var h = U.h, icon = U.icon, KEY = Nav.KEY, Auth = Api.Auth;
  var LIMIT = 12, MAX_FAILURES = 3;

  // ---------------- Catalogue ----------------

  var EMPTY = { open: false, artists: [], albums: [], playlists: [], songs: [], shelves: { popular: [], recent: [], releases: [], daily: [] }, rows: [], slides: [], saved: { tracks: [], albums: [], playlists: [], artists: [] } };
  var data = EMPTY, loadedAt = 0, print = "", loadToken = 0;
  function pic(src) { return src && src.charAt(0) === "/" && src.charAt(1) !== "/" ? window.LETT_CONFIG.WEB_ORIGIN + src : src || null; }
  function by(list, id) { return list.filter(function (x) { return x.id === id; })[0] || null; }
  function songs(ids) { return ids.map(function (id) { return by(data.songs, id); }).filter(Boolean); }
  function load() {
    if (!Auth.signedIn()) { data = EMPTY; return Promise.resolve(false); }
    var mine = ++loadToken;
    return Api.app("/api/tv-music" + (Api.Viewers.kids() ? "?kids=1" : "")).then(function (next) {
      if (mine !== loadToken) return false;
      var text = JSON.stringify(next), changed = text !== print;
      print = text; loadedAt = Date.now();
      data = next.open ? next : EMPTY;
      if (!data.open) stop(); else keepAvailable();
      return changed;
    });
  }
  function reset() { loadToken++; data = EMPTY; print = ""; loadedAt = 0; stop(); }

  function plain(s) { return String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase(); }
  /** Everything in LETT Music and nothing from Lettflix: names first, then albums, genres and biographies. */
  function search(query) {
    var words = plain(query).split(/\s+/).filter(Boolean);
    function rank(list, name, more) {
      return list.map(function (x) {
        var n = plain(name(x)), all = n + " " + plain(more(x));
        return { x: x, s: !words.every(function (w) { return all.indexOf(w) >= 0; }) ? 9 : n.indexOf(words.join(" ")) === 0 ? 0 : words.every(function (w) { return n.indexOf(w) >= 0; }) ? 1 : 2 };
      }).filter(function (r) { return r.s < 9; }).sort(function (a, b) { return a.s - b.s; }).map(function (r) { return r.x; });
    }
    if (!words.length) return { artists: [], songs: [], albums: [], playlists: [] };
    return {
      artists: rank(data.artists, function (a) { return a.name; }, function (a) { return a.biography; }),
      songs: rank(data.songs, function (s) { return s.title; }, function (s) { return [s.by, s.album, s.genre, s.language].join(" "); }),
      albums: rank(data.albums, function (a) { return a.title; }, function (a) { return a.by; }),
      playlists: rank(data.playlists, function (p) { return p.title; }, function (p) { return songs(p.songIds).map(function (s) { return s.title + " " + s.by; }).join(" "); })
    };
  }
  function albumSongs(id) { return data.songs.filter(function (s) { return s.albumId === id; }).sort(function (a, b) { return a.disc - b.disc || a.number - b.number || a.title.localeCompare(b.title); }); }
  function artistSongs(id) { return data.songs.filter(function (s) { return s.artistId === id || s.people.indexOf(id) >= 0; }); }

  var LISTS = { track: "tracks", album: "albums", playlist: "playlists", artist: "artists" };
  function isSaved(kind, id) { return data.saved[LISTS[kind]].indexOf(id) >= 0; }
  function toggleSaved(kind, id) {
    var list = data.saved[LISTS[kind]], on = list.indexOf(id) >= 0, uid = Auth.userId();
    var table = kind === "artist" ? "music_follows" : "music_library", column = kind + "_id";
    if (on) list.splice(list.indexOf(id), 1); else list.unshift(id);
    var body = { user_id: uid }; body[column] = id;
    var done = on ? Api.rest(table, "user_id=eq." + encodeURIComponent(uid) + "&" + column + "=eq." + encodeURIComponent(id), { method: "DELETE", empty: true }) : Api.rest(table, "", { method: "POST", body: body });
    return done.then(function () { return !on; }, function (e) {
      var now = data.saved[LISTS[kind]], at = now.indexOf(id);
      if (on && at < 0) now.unshift(id); else if (!on && at >= 0) now.splice(at, 1);
      UI.toast("That wasn't saved. Try again."); throw e;
    });
  }

  // ---------------- Queue and sound ----------------

  var audio = null, status = "paused", request = 0, failures = 0, preview = false, offered = false, refused = {}, retried = null, startedAt = 0, opening = false;
  var q = { history: [], current: null, next: [], shuffle: false, repeat: "off", source: "other" };
  var listen = { session: null, seconds: 0, last: 0 };
  var size = "mini";
  function shuffled(list) { var out = list.slice(); for (var i = out.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = out[i]; out[i] = out[j]; out[j] = t; } return out; }

  function sound() {
    if (audio) return audio;
    audio = new Audio(); audio.preload = "auto";
    audio.addEventListener("playing", function () { failures = 0; opening = false; set("playing"); });
    audio.addEventListener("waiting", function () { if (status === "playing") set("loading"); });
    audio.addEventListener("pause", function () { if (status === "playing" || status === "loading" && audio.readyState > 2) set("paused"); });
    audio.addEventListener("timeupdate", function () {
      var step = audio.currentTime - listen.last; listen.last = audio.currentTime;
      if (!audio.paused && step > 0 && step < 1.5) listen.seconds += step;
      if (listen.session && listen.seconds >= 30.5 && q.current) { var session = listen.session; listen.session = null; Api.app("/api/tv-music", { action: "play", trackId: q.current.id, source: "other", sessionId: session }).catch(function () {}); }
      paintTime();
    });
    audio.addEventListener("ended", function () {
      if (preview && !offered) { offered = true; UI.toast("That was a 30-second preview. A Lettflix plan plays every song in full."); }
      advance(true);
    });
    audio.addEventListener("error", function () { if (audio.getAttribute("src") && (opening || !audio.paused)) loadFailed(audio.currentTime || startedAt); });
    return audio;
  }
  function set(next) { status = next; paint(); }
  function begin() {
    var token = request, p = sound().play();
    if (p && p.catch) p.catch(function (e) { if (token === request && e.name !== "AbortError" && e.name !== "NotSupportedError") set(e.name === "NotAllowedError" ? "paused" : "error"); });
  }
  function start(at) {
    var song = q.current, token = ++request, el = sound();
    if (!song) return;
    startedAt = at || 0; opening = true;
    el.pause(); preview = false; set("loading"); wear(song.cover);
    Api.app("/api/tv-music", { action: "open", trackId: song.id }).then(function (link) {
      if (token !== request) return;
      if (link.mode === "none") { cannotHear(song, link.reason); return; }
      preview = link.mode === "preview"; listen = { session: null, seconds: 0, last: at || 0 };
      el.src = link.url;
      if (at) el.addEventListener("loadedmetadata", function seek() { el.removeEventListener("loadedmetadata", seek); if (token === request) el.currentTime = at; });
      begin(); paint();
      if (!preview) Api.app("/api/tv-music", { action: "play", trackId: song.id, source: q.source }).then(function (r) { if (token === request) listen = { session: r.sessionId, seconds: 0, last: el.currentTime }; }, function () {});
    }, function () { if (token === request) loadFailed(startedAt); });
  }
  /** Offline waits for the viewer. Online gets one new link, then the song is skipped under the same limit of three. */
  function loadFailed(at) {
    if (!q.current) return;
    if (!navigator.onLine) { request++; sound().pause(); set("error"); UI.toast("You're offline. Reconnect, then press play to try again."); return; }
    if (retried !== q.current) { retried = q.current; start(at); return; }
    cannotHear(q.current, "load");
  }
  /** Not available here: play the next song, and stop after three in a row. */
  function cannotHear(song, reason) {
    refused[song.id] = true; failures++; retried = null;
    var why = "“" + song.title + "” " + (reason === "load" ? "couldn't load" : "isn't available " + (reason === "country" ? "in your country" : "right now")) + ".";
    var open = function (s) { return s.id !== song.id; };
    q.next = q.next.filter(open); q.history = q.history.filter(open);
    if (failures >= MAX_FAILURES || !q.next.length) {
      UI.toast(failures >= MAX_FAILURES ? "Three songs in a row couldn't play. Choose another song." : why);
      failures = 0; sound().pause(); set("error"); return;
    }
    UI.toast(why + " Playing the next song.");
    q.current = q.next.shift(); start();
  }
  function play(list, index, source, shuffle) {
    if (!list[index]) return;
    var on = shuffle === undefined ? q.shuffle : shuffle;
    failures = 0; retried = null;
    q.shuffle = on; q.source = source; q.current = list[index];
    q.history = on ? [] : list.slice(0, index);
    q.next = on ? shuffled(list.filter(function (s, i) { return i !== index; })) : list.slice(index + 1);
    if (size === "smallest") size = "mini";
    start();
  }
  /** Same artist first, then the closest genre and language; never blocked, refused or preview-only songs. */
  function similar(last) {
    var heard = q.history.map(function (s) { return s.id; });
    var score = function (s) { return (heard.indexOf(s.id) >= 0 ? -200 : 0) + (s.artistId === last.artistId ? 100 : 0) + (s.people.indexOf(last.artistId) >= 0 ? 40 : 0) + (s.genre && s.genre === last.genre ? 20 : 0) + (s.language && s.language === last.language ? 10 : 0); };
    return data.songs.filter(function (s) { return s.id !== last.id && !s.blocked && !refused[s.id] && (s.free || data.fullAccess); })
      .sort(function (a, b) { return score(b) - score(a) || heard.lastIndexOf(a.id) - heard.lastIndexOf(b.id); })[0] || null;
  }
  function advance(ended) {
    if (!q.current) return;
    if (ended && q.repeat === "one") { start(); return; }
    var last = q.current, next = q.next.shift();
    if (!next && q.repeat === "all") { var again = q.history.concat(last); if (q.shuffle) again = shuffled(again); next = again.shift(); q.next = again; q.history = []; q.current = next; start(); return; }
    if (!next) { next = similar(last); if (next) q.source = "autoplay"; }
    if (!next) { set("paused"); return; }
    q.history = q.history.concat(last).slice(-100); q.current = next; start();
  }
  function previous() {
    if (!q.current) return;
    if (sound().currentTime > 4 || !q.history.length) { sound().currentTime = 0; paintTime(); return; }
    q.next.unshift(q.current); q.current = q.history.pop(); start();
  }
  function toggle() {
    if (!q.current) return;
    var el = sound();
    if (status === "error" || el.error || !el.getAttribute("src")) { retried = null; start(el.currentTime || startedAt); }
    else if (el.paused) begin(); else pause();
  }
  function pause() { opening = false; if (audio && !audio.paused) audio.pause(); }
  function seekBy(s) { var el = sound(); if (isFinite(el.duration)) { el.currentTime = Math.max(0, Math.min(el.duration - 1, el.currentTime + s)); paintTime(); } }
  function stop() {
    request++; closeFull();
    if (audio) { audio.pause(); audio.removeAttribute("src"); audio.load(); }
    q.current = null; q.next = []; q.history = []; status = "paused"; paint();
  }
  /** Songs that were removed, or are not safe on a Kids profile, leave at once. */
  function keepAvailable() {
    if (!q.current) return;
    var here = function (s) { return by(data.songs, s.id); };
    q.next = q.next.map(here).filter(Boolean); q.history = q.history.map(here).filter(Boolean);
    var now = here(q.current);
    if (now) { q.current = now; paint(); } else stop();
  }

  // ---------------- The player wears the colour of the cover ----------------

  var colours = {};
  function tint(r, g, b) {
    var max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min, hue = 0;
    if (d) hue = max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    var light = (max + min) / 510, sat = d ? d / 255 / (1 - Math.abs(2 * light - 1)) : 0;
    // The lightness is fixed and dark, so white text stays readable whatever the cover looks like.
    return "hsl(" + Math.round(hue * 60) + "," + Math.round(Math.min(sat, .55) * 100) + "%,20%)";
  }
  function wear(src) {
    var url = pic(src);
    function apply(colour) { if (q.current && pic(q.current.cover) === url) document.getElementById("stage").style.setProperty("--music", colour || "#262c36"); }
    if (!url) { apply(null); return; }
    if (url in colours) { apply(colours[url]); return; }
    var img = new Image(); img.crossOrigin = "anonymous";
    img.onload = function () {
      var out = null;
      try {
        var c = document.createElement("canvas"); c.width = c.height = 32;
        var x = c.getContext("2d"); x.drawImage(img, 0, 0, 32, 32);
        var px = x.getImageData(0, 0, 32, 32).data, bins = {}, best = 0;
        for (var i = 0; i < px.length; i += 4) {
          var max = Math.max(px[i], px[i + 1], px[i + 2]), sat = max ? (max - Math.min(px[i], px[i + 1], px[i + 2])) / max : 0;
          if (max < 40 || sat < .25) continue;
          var k = (px[i] >> 5) + "-" + (px[i + 1] >> 5) + "-" + (px[i + 2] >> 5), bin = bins[k] || (bins[k] = { n: 0, r: 0, g: 0, b: 0, s: 0 });
          bin.n++; bin.r += px[i]; bin.g += px[i + 1]; bin.b += px[i + 2]; bin.s += sat;
        }
        Object.keys(bins).forEach(function (k2) { var b2 = bins[k2], score = b2.n * (.5 + b2.s / b2.n); if (score > best) { best = score; out = tint(b2.r / b2.n, b2.g / b2.n, b2.b / b2.n); } });
      } catch (e) { /* unreadable picture keeps the normal colour */ }
      colours[url] = out; apply(out);
    };
    img.onerror = function () { colours[url] = null; apply(null); };
    img.src = url;
  }

  // ---------------- Player: mini bar and smallest pill ----------------

  function cover(src, cls) { var el = h("div.mart" + (cls ? "." + cls : ""), null, icon("note")); if (src) U.bg(el, [pic(src)]); return el; }
  var bar = null, ui = {};
  function control(name, label, fn, cls) { var b = UI.sel(h("div.mbtn" + (cls ? "." + cls : ""), { "aria-label": label }, icon(name)), fn); b.__icon = name; return b; }
  function swap(btn, name, label, on) {
    btn.classList.toggle("on", !!on); btn.setAttribute("aria-label", label);
    if (btn.__icon !== name) { btn.__icon = name; btn.innerHTML = ""; btn.appendChild(icon(name)); }
  }
  function buildBar() {
    ui.mini = h("div.mbar-mini", null, [
      ui.line = h("div.mbar-line"),
      UI.sel(h("div.mbar-song", null, [ui.art = h("div"), h("div.mbar-words", null, [ui.title = h("b"), ui.by = h("span")])]), openFull),
      control("prev", "Previous song", previous), ui.play = control("play", "Play", toggle, "big"), control("next", "Next song", function () { advance(false); }),
      control("down", "Use smallest player", function () { resize("smallest"); })
    ]);
    ui.mini.onclick = function (event) { if (!event.target.closest("[role=button], input")) openFull(); };
    ui.small = h("div.mbar-small", null, [
      ui.up = UI.sel(h("div.mbar-pill", null, [ui.art2 = h("div"), ui.title2 = h("span"), icon("up")]), function () { resize("mini"); }),
      ui.play2 = control("play", "Play", toggle, "big")
    ]);
    bar = h("div.mbar.nav-last", null, [ui.mini, ui.small]);
    document.getElementById("stage").appendChild(bar);
  }
  function resize(next) { size = next; paint(); Nav.focus(next === "smallest" ? ui.up : ui.mini.querySelector(".mbar-song"), { instant: true }); }
  function paint() {
    if (!bar) { if (!q.current) return; buildBar(); }
    var song = q.current, busy = status === "playing" || status === "loading";
    document.body.classList.toggle("has-music", !!song && size === "mini");
    bar.style.display = song ? "" : "none";
    ui.mini.style.display = size === "mini" ? "" : "none"; ui.small.style.display = size === "smallest" ? "" : "none";
    if (song) {
      if (ui.shown !== song.id) {
        ui.shown = song.id;
        [["art", ""], ["art2", "round"]].forEach(function (p) { var next = cover(song.cover, p[1]); ui[p[0]].parentNode.replaceChild(next, ui[p[0]]); ui[p[0]] = next; });
        ui.title.textContent = ui.title2.textContent = song.title;
        ui.mini.querySelector(".mbar-song").setAttribute("aria-label", "Open player: " + song.title + " by " + song.by); ui.up.setAttribute("aria-label", "Show mini player: " + song.title);
      }
      ui.by.textContent = (preview ? "30-second preview · " : "") + song.by;
      [ui.play, ui.play2].forEach(function (b) { swap(b, busy ? "pause" : "play", busy ? "Pause" : "Play"); });
    }
    var cards = document.querySelectorAll("[data-song]");
    for (var i = 0; i < cards.length; i++) cards[i].classList.toggle("now", !!song && cards[i].getAttribute("data-song") === song.id);
    var rail = document.querySelector(".rail"); if (rail && rail.applyFeatures) rail.applyFeatures();
    paintFull(); paintTime();
  }
  function length() { return audio && isFinite(audio.duration) && audio.duration > 0 ? audio.duration : q.current ? q.current.duration : 0; }
  function paintTime() {
    if (!bar || !q.current) return;
    var t = audio ? audio.currentTime : 0, d = length(), pct = d ? Math.min(100, t / d * 100) + "%" : "0%";
    ui.line.style.width = pct;
    if (full) { full.fill.style.width = pct; full.knob.style.left = pct; full.at.textContent = U.clock(t); full.len.textContent = U.clock(d); paintLyrics(t); }
  }

  // ---------------- Player: full page ----------------

  var full = null, panel = null, lyricsMode = "synced", lyrics = {};
  function openFull() {
    if (!q.current || full) return;
    full = {};
    full.root = h("div.mfull", { role: "dialog", "aria-label": "Now playing" }, [
      h("div.mfull-stage", null, [
      h("div.mfull-art", null, full.art = h("div")), full.side = h("div.mfull-side"),
      h("div.mfull-bottom", null, [
        full.name = h("div.mfull-name"),
        h("div.pbar-row", null, [full.at = h("div.ptime"), full.bar = UI.sel(h("div.pbar", { "aria-label": "Song position. Left and right move 10 seconds" }, [full.fill = h("div.pbar-fill"), full.knob = h("div.pbar-knob")]), toggle), full.len = h("div.ptime.right")]),
        h("div.mfull-buttons", null, [
          control("volume", "Volume", openMusicVolume),
          full.shuffle = control("shuffle", "Shuffle", function () { q.shuffle = !q.shuffle; if (q.shuffle) q.next = shuffled(q.next); paint(); UI.toast(q.shuffle ? "Shuffle on" : "Shuffle off"); }),
          control("prev", "Previous song", previous), full.play = control("play", "Play", toggle, "huge.autofocus"), control("next", "Next song", function () { advance(false); }),
          full.repeat = control("repeat", "Repeat off", function () { q.repeat = q.repeat === "off" ? "all" : q.repeat === "all" ? "one" : "off"; paint(); UI.toast(q.repeat === "off" ? "Repeat off" : q.repeat === "all" ? "Repeat all" : "Repeat this song"); }),
          full.queue = control("queue", "Queue", function () { var first = full.upcoming.querySelector(".focusable"); if (first) Nav.focus(first); else UI.toast("Nothing queued."); }),
          h("div.spacer"),
          full.like = control("heartO", "Like", function () { var id = q.current.id; toggleSaved("track", id).then(paint, paint); paint(); }),
          control("more", "More song options", function () { UI.dialog("Song options", "", [{ label: panel === "lyrics" ? "Hide lyrics" : "View lyrics", icon: "mic", run: function () { panel = panel === "lyrics" ? null : "lyrics"; paintFull(true); } }, { label: "Close" }]); }),
          control("down", "Minimize to mini player", closeFull)
        ])
      ])
      ]),
      full.upcoming = h("div.mfull-upcoming"), full.bio = UI.sel(h("div.mfull-bio", { "aria-label": "About the artist" }), function () {})
    ]);
    full.reveal = function (event) {
      if (!full || !full.root.contains(event.detail)) return;
      var r = event.detail.getBoundingClientRect(), box = full.root.getBoundingClientRect();
      if (r.top < box.top + 60) full.root.scrollTop += r.top - box.top - 60;
      else if (r.bottom > box.bottom - 60) full.root.scrollTop += r.bottom - box.bottom + 60;
    };
    document.addEventListener("tvfocus", full.reveal);
    document.getElementById("overlay").appendChild(full.root);
    Nav.push(full.root, { focus: full.play, onBack: closeFull, onKey: fullKey });
    paintFull(true); paintTime();
  }
  function openMusicVolume() {
    var el = sound(), value = h("div.music-volume-value"), fill = h("div.music-volume-fill"), box, wrap;
    function paintVolume() { var v = el.muted ? 0 : el.volume; value.textContent = Math.round(v * 100) + "%"; fill.style.height = v * 100 + "%"; }
    function change(delta) { el.volume = Math.max(0, Math.min(1, (el.muted ? 0 : el.volume) + delta)); el.muted = el.volume === 0; paintVolume(); }
    function close() { Nav.pop(box); if (wrap.parentNode) wrap.parentNode.removeChild(wrap); }
    var up = UI.button("Increase volume", "add", function () { change(.1); }, "round");
    var down = UI.button("Decrease volume", "", function () { change(-.1); }, "round"); down.querySelector("span").textContent = "−";
    box = h("div.dialog.music-volume-dialog", { role: "dialog", "aria-label": "Volume controls" }, [value, up, h("div.music-volume-track", null, fill), down, UI.button("Close", "", close)]);
    wrap = h("div.dialog-wrap", null, box); document.getElementById("overlay").appendChild(wrap); paintVolume(); Nav.push(box, { focus: up, onBack: close });
  }
  function closeFull() {
    if (!full) return;
    document.removeEventListener("tvfocus", full.reveal);
    var root = full.root; full = null; panel = null;
    Nav.pop(root); if (root.parentNode) root.parentNode.removeChild(root);
  }
  function fullKey(k) {
    if (mediaKey(k)) return true;
    var at = Nav.current();
    if (at === full.bar && (k === KEY.LEFT || k === KEY.RIGHT)) { seekBy(k === KEY.RIGHT ? 10 : -10); return true; }
    if (at && at === full.words && (k === KEY.UP || k === KEY.DOWN)) {
      var track = at.firstChild, max = Math.max(0, track.offsetHeight - at.clientHeight), y = track.__y || 0, next = Math.max(0, Math.min(max, y + (k === KEY.DOWN ? 220 : -220)));
      if (next !== y) { track.__y = next; track.style.transform = "translate3d(0," + -next + "px,0)"; return true; }
    }
    return false;
  }
  function mediaKey(k) {
    if (!q.current) return false;
    if (k === KEY.PLAYPAUSE) toggle();
    else if (k === KEY.PLAY) { if (sound().paused) toggle(); }
    else if (k === KEY.PAUSE || k === KEY.STOP) pause();
    else if (k === KEY.FF) advance(false);
    else if (k === KEY.RW) previous();
    else return false;
    return true;
  }
  function paintFull(force) {
    if (!full || !q.current) return;
    var song = q.current, busy = status === "playing" || status === "loading", liked = isSaved("track", song.id), fresh = full.shown !== song.id;
    if (fresh) { full.shown = song.id; var art = cover(song.cover); full.art.parentNode.replaceChild(art, full.art); full.art = art; }
    swap(full.play, busy ? "pause" : "play", busy ? "Pause" : "Play");
    swap(full.shuffle, "shuffle", q.shuffle ? "Shuffle on" : "Shuffle off", q.shuffle);
    swap(full.repeat, q.repeat === "one" ? "repeatOne" : "repeat", q.repeat === "off" ? "Repeat off" : q.repeat === "all" ? "Repeat all" : "Repeat this song", q.repeat !== "off");
    swap(full.like, liked ? "heart" : "heartO", liked ? "Unlike" : "Like", liked);
    swap(full.queue, "queue", "Queue", false);
    full.name.textContent = panel ? song.title + " — " + song.by : preview ? "30-second preview" : "";
    var queuePrint = q.next.map(function (s) { return s.id; }).join(",");
    if (fresh || full.queuePrint !== queuePrint) {
      full.queuePrint = queuePrint;
      var queueHeld = full.upcoming.contains(Nav.current());
      full.upcoming.innerHTML = "";
      var nextRows = q.next.map(function (s, i) { return UI.sel(h("div.mrow", null, [cover(s.cover), h("div.mrow-words", null, [h("b", { text: s.title }), h("span", { text: s.by })])]), function () { q.history = q.history.concat(q.current, q.next.slice(0, i)); q.current = s; q.next = q.next.slice(i + 1); start(); }); });
      U.append(full.upcoming, [h("h2", { text: "Up next" }), nextRows.length ? nextRows : h("p.muted", { text: "Nothing queued. A similar song plays next." })]);
      if (queueHeld) Nav.focus(full.upcoming.querySelector(".focusable") || full.play);
    }
    if (fresh) {
      full.bio.innerHTML = "";
      var artist = by(data.artists, song.artistId);
      if (artist) U.append(full.bio, [h("h2", { text: "About the artist" }), h("h3", { text: artist.name }), h("p", { text: artist.biography || "This artist hasn’t added a biography yet." })]);
    }
    if (!fresh && !force && panel !== "queue") return;
    var held = full.side.contains(Nav.current());
    full.side.innerHTML = ""; full.words = null; full.timed = null;
    if (panel === "queue") {
      var rows = q.next.slice(0, 7).map(function (s, i) { return UI.sel(h("div.mrow", null, [cover(s.cover), h("div.mrow-words", null, [h("b", { text: s.title }), h("span", { text: s.by })])]), function () { q.history = q.history.concat(q.current, q.next.slice(0, i)); q.current = s; q.next = q.next.slice(i + 1); start(); }); });
      U.append(full.side, [h("h2", { text: "Up next" }), rows.length ? rows : h("p.muted", { text: "Nothing queued. A similar song plays next." })]);
    } else if (panel === "lyrics") showLyrics(song);
    else U.append(full.side, [h("h1", { text: song.title }), h("p", { text: song.by }), song.album ? h("p.muted", { text: song.album }) : null]);
    if (held) Nav.focus(full.side.querySelector(".focusable") || full.play);
  }
  function showLyrics(song) {
    var known = lyrics[song.id];
    if (!known) {
      full.side.appendChild(h("p.muted", { text: "Loading lyrics…" }));
      Api.rest("music_lyrics", "select=plain_text,synced_lines&track_id=eq." + encodeURIComponent(song.id) + "&status=eq.approved").then(function (rows) {
        var row = rows[0] || {}, timed = (Array.isArray(row.synced_lines) ? row.synced_lines : []).filter(function (l) { return l && typeof l.at === "number" && typeof l.text === "string"; });
        lyrics[song.id] = { timed: timed, text: row.plain_text ? row.plain_text.split(/\r?\n/) : timed.map(function (l) { return l.text; }) };
        if (full && panel === "lyrics" && q.current === song) paintFull(true);
      }, function () { if (full && panel === "lyrics" && q.current === song) { full.side.innerHTML = ""; full.side.appendChild(h("p.muted", { text: "The lyrics didn't load. Open them again to retry." })); } });
      return;
    }
    if (!known.text.length) { full.side.appendChild(h("p.muted", { text: "No lyrics for this song yet." })); return; }
    // A preview starts part-way through, so timings would point at the wrong words.
    var can = known.timed.length > 0 && !preview, synced = can && lyricsMode === "synced";
    function mode(label, value) { return UI.sel(h("div.chip" + ((value === "synced") === synced ? ".active" : "") + (value === "synced" && !can ? ".disabled" : ""), { text: label }), function () { lyricsMode = value; paintFull(true); }); }
    full.side.appendChild(h("div.mlyrics-modes", null, [mode("Synced lyrics", "synced"), mode("Still lyrics", "still")]));
    if (!can) full.side.appendChild(h("p.muted.small", { text: preview ? "Synced lyrics are available during full-song playback." : "Synced lyrics haven't been added for this song." }));
    var words = h("div.mlyrics", { "aria-label": "Lyrics" }, h("div.mlyrics-track", null, (synced ? known.timed.map(function (l) { return l.text; }) : known.text).map(function (line) { return h("p", { text: line || "♪" }); })));
    if (synced) { full.timed = known.timed; full.lines = words.firstChild; full.line = -2; words.classList.add("synced"); } else full.words = UI.sel(words, function () {});
    full.side.appendChild(words); if (synced) paintLyrics(audio ? audio.currentTime : 0);
  }
  function paintLyrics(t) {
    if (!full || !full.timed) return;
    var at = -1; for (var i = 0; i < full.timed.length && full.timed[i].at <= t + .05; i++) at = i;
    if (at === full.line) return;
    full.line = at;
    var lines = full.lines.children; for (var j = 0; j < lines.length; j++) lines[j].classList.toggle("on", j === at);
    full.lines.style.transform = "translate3d(0," + -Math.max(0, (lines[Math.max(at, 0)].offsetTop) - 160) + "px,0)";
  }

  // ---------------- Tiles and screens ----------------

  function tile(src, title, sub, fn, round) { return UI.sel(h("div.mcard" + (round ? ".round" : ""), { "aria-label": title + (sub ? ", " + sub : "") }, [cover(src, round ? "round" : ""), h("b", { text: title }), sub ? h("span", { text: sub }) : null]), fn); }
  function songTile(list, source, ranked) {
    return function (s, i) {
      var el = tile(s.cover, (ranked ? i + 1 + ". " : "") + s.title, s.by, function () { if (q.current && q.current.id === s.id) openFull(); else play(list, i, source); });
      el.setAttribute("data-song", s.id); if (q.current && q.current.id === s.id) el.classList.add("now");
      return el;
    };
  }
  function artistTile(go) { return function (a) { return tile(a.photo, a.name, "Artist", function () { go.push("mpage", { kind: "artist", id: a.id }); }, true); }; }
  function albumTile(go) { return function (a) { return tile(a.cover, a.title, a.by, function () { go.push("mpage", { kind: "album", id: a.id }); }); }; }
  function playlistTile(go) { return function (p) { var first = songs(p.songIds)[0]; return tile(p.cover || first && first.cover, p.title, p.songIds.length + (p.songIds.length === 1 ? " song" : " songs"), function () { go.push("mpage", { kind: "playlist", id: p.id }); }); }; }

  /** Live performances must be labelled as such; they are never guessed from a name. */
  function videos(live) {
    return Api.Catalog.data.titles.filter(function (t) {
      var concert = t.kind === "Concert" || /^(live performances?|concert)$/i.test(t.category.trim());
      return Api.Catalog.titleEnabled(t) && (live ? concert && (t.kind === "Music" || t.kind === "Concert") : t.kind === "Music" && !concert);
    });
  }
  /** The website's home rows. File downloads are left out: a TV has nowhere to keep them. */
  function section(key, go) {
    var s = data.shelves, list;
    function song(ids, title, empty, ranked) { list = songs(ids); return { title: title, empty: empty, tiles: list.map(songTile(list, "other", ranked)) }; }
    switch (key) {
      case "popular": return song(s.popular, "Trending songs", "Trending songs will appear as listeners play music.", true);
      case "recent": return song(s.recent, "Recently played", "Play a song to start your listening history.");
      case "releases": return song(s.releases, "New releases", "New songs will appear here when published.");
      case "forYou": return song(s.daily, "Daily Discover", "Your daily selection will appear when songs are published.");
      case "songs": return song(data.songs.slice().sort(function (a, b) { return a.title.localeCompare(b.title); }).map(function (x) { return x.id; }), "Songs", "Published songs will appear here.");
      case "artists": return { title: "Featured artists", page: "Artists", empty: "Published artists will appear here.", tiles: data.artists.map(artistTile(go)) };
      case "playlists": return { title: "Playlists for you", page: "Playlists", empty: "Published playlists and your own collections will appear here.", tiles: data.playlists.filter(function (p) { return p.songIds.length; }).map(playlistTile(go)) };
      case "albums": return { title: "Featured albums", page: "Albums", empty: "Published albums will appear here.", tiles: data.albums.map(albumTile(go)), few: data.albums.filter(function (a) { return a.featured; }).map(albumTile(go)) };
      case "videos": case "performances": return { title: key === "videos" ? "Music videos" : "Live performances", empty: "Published videos will appear here when available.", tiles: videos(key === "performances").map(function (t) { return UI.titleCard(t, go.openTitle); }) };
      default: return null;
    }
  }
  function shelf(key, go) {
    var s = section(key, go);
    if (!s) return null;
    var cards = (s.few || s.tiles).slice(0, LIMIT), video = key === "videos" || key === "performances";
    var all = UI.sel(h("div.msee" + (video ? ".wide" : ""), { "aria-label": "See all: " + s.title }, [h("b", { text: "See all" }), icon("forward")]), function () { go.push("msection", key); });
    return h("section.row.mrowset.vanchor", null, [h("h2.row-title", { text: s.title }), h("div.hrow", { data: { pad: "160" } }, h("div.htrack", null, [cards.length ? cards : h("div.mempty", { text: s.empty }), all]))]);
  }

  function slide(s, go) {
    if (s.kind === "soon") {
      return UI.sel(h("div.mslide.soon", { "aria-label": "LETT Music coming soon" }, [
        h("div.mslide-record", null, h("i")), h("div.mslide-words", null, [h("em", { text: "A new rhythm is coming" }), h("h2", { text: s.title || "LETT Music" }), h("h3", { text: "Coming soon." }), h("p", { text: s.text || "Your sound. Your favourites. Loveworld Gospel entertainment, all in one place." })])
      ]), function () { go.root("musicsongs"); });
    }
    var album = s.kind === "album" && by(data.albums, s.ref), playlist = s.kind === "playlist" && by(data.playlists, s.ref);
    var artist = s.kind === "artist" && data.artists.filter(function (a) { return a.id === s.ref || a.slug === s.ref; })[0], item = album || playlist || artist;
    if (s.kind !== "custom" && !item) return null;
    var image = s.image || item && (item.cover || item.photo), title = s.title || item && (item.title || item.name) || "", text = s.text || (artist ? "Featured artist" : album ? "By " + album.by : "");
    // Custom banners may point at website pages a TV can't open, so they are shown without an action.
    return UI.sel(h("div.mslide", { "aria-label": artist ? "Meet " + artist.name : title }, [
      image ? h("div.mslide-glow", { style: { backgroundImage: "url(\"" + pic(image) + "\")" } }) : null, image ? cover(image, artist ? "round" : "") : null,
      h("div.mslide-words", null, [h("h2", { text: title }), h("p", { text: text }), item ? h("strong", { text: artist ? "Meet the artist" : "Open" }) : null])
    ]), function () { if (item) go.push("mpage", { kind: s.kind, id: item.id }); });
  }

  function page(content, cls) {
    var el = h("div.screen.grid-screen.music" + (cls ? "." + cls : ""), null, h("div.vscroll.page", { data: { mode: "keep" } }, h("div.vtrack", null, content)));
    return { el: el, focus: function () { return el.querySelector(".autofocus") || el.querySelector(".mcard, .card, .mslide") || el.querySelector(".focusable"); } };
  }
  function head(title, sub, more) { return h("header.page-head.vanchor", null, [h("h1", { text: title }), sub ? h("p", { text: sub }) : null, more]); }
  function emptyNote(title, sub, go) { return h("div.empty", null, [h("h2", { text: title }), h("p", { text: sub }), h("div.bb-actions.center", null, UI.button("Go to Music home", "home", function () { go.root("music"); }, "autofocus"))]); }

  function home(go) {
    var slides = data.slides.map(function (s) { return slide(s, go); }).filter(Boolean);
    return page([
      h("header.page-head.vanchor", null, [h("p.mwelcome", { text: "Welcome Esteemed" }), h("h1", { text: Api.Viewers.name() || Auth.displayName() || "LETT Music" }), data.live ? null : h("p.small", { text: "Hidden from visitors" })]),
      slides.length ? h("div.hrow.mslides.vanchor", { data: { pad: "160" } }, h("div.htrack", null, slides)) : null,
      data.rows.map(function (key) { return shelf(key, go); })
    ], "mhome");
  }
  function sectionPage(key, go) {
    var s = section(key, go);
    return page([head(s.page || s.title), s.tiles.length ? h("div.grid.mgrid", null, s.tiles) : emptyNote("Nothing here yet", s.empty, go)]);
  }
  function collection(arg, go) {
    var kind = arg.kind, item = by(kind === "artist" ? data.artists : kind === "album" ? data.albums : data.playlists, arg.id);
    if (!item) return page([emptyNote("This " + kind + " isn't available", "It may have been removed, or it isn't out yet.", go)]);
    var list = kind === "artist" ? artistSongs(item.id) : kind === "album" ? albumSongs(item.id) : songs(item.songIds), save = null;
    var words = kind === "artist" ? ["Follow", "Following"] : ["Save", "Saved"];
    function label() { var on = isSaved(kind, item.id); save.innerHTML = ""; save.setAttribute("aria-label", words[on ? 1 : 0]); U.append(save, [icon(on ? "check" : "add"), h("span", { text: words[on ? 1 : 0] })]); }
    if (!item.own) { save = UI.button(words[0], "add", function () { toggleSaved(kind, item.id).then(label, label); label(); }); label(); }
    var tile0 = songTile(list, kind);
    return page([
      h("header.mhead.vanchor", null, [cover(item.photo || item.cover || list[0] && list[0].cover, kind === "artist" ? "round" : ""), h("div", null, [
        h("p", { text: kind === "artist" ? "Artist" : kind === "album" ? "Album" : "Playlist" }), h("h1", { text: item.name || item.title }), item.by ? h("p", { text: item.by }) : null, item.biography ? h("p.mbio", { text: item.biography }) : null,
        h("div.bb-actions", null, [list.length ? UI.button("Play", "play", function () { play(list, 0, kind, false); }, "primary autofocus") : null, list.length > 1 ? UI.button("Shuffle", "shuffle", function () { play(list, Math.floor(Math.random() * list.length), kind, true); }) : null, save])
      ])]),
      h("h2.mtitle", { text: "Songs" }), list.length ? h("div.grid.mgrid", null, list.map(tile0)) : h("p.muted", { text: "No songs yet." }),
      kind === "artist" ? (function () { var albums = data.albums.filter(function (a) { return a.artistIds.indexOf(item.id) >= 0; }); return albums.length ? [h("h2.mtitle", { text: "Albums" }), h("div.grid.mgrid", null, albums.map(albumTile(go)))] : null; })() : null
    ]);
  }
  function library(go) {
    var liked = songs(data.saved.tracks), pick = function (list, ids) { return ids.map(function (id) { return by(list, id); }).filter(Boolean); };
    var lists = data.playlists.filter(function (p) { return p.own || isSaved("playlist", p.id); }), albums = pick(data.albums, data.saved.albums), artists = pick(data.artists, data.saved.artists);
    var parts = [["Liked Songs", liked.map(songTile(liked, "library"))], ["Playlists", lists.map(playlistTile(go))], ["Albums", albums.map(albumTile(go))], ["Artists", artists.map(artistTile(go))]].filter(function (p) { return p[1].length; });
    return page([head("My Library", "Songs you like, artists you follow and music you save."), parts.length ? parts.map(function (p) { return [h("h2.mtitle", { text: p[0] }), h("div.grid.mgrid", null, p[1])]; }) : emptyNote("Your library is empty", "Like a song, follow an artist or save an album to find it here.", go)]);
  }
  function discover(go) {
    var text = "", field = h("div.search-query"), results = h("div.search-results.music");
    function show() {
      field.innerHTML = ""; U.append(field, [icon("explore"), text ? h("span", { text: text }) : h("span.ph", { text: "Songs, artists, albums, playlists" })]);
      results.innerHTML = "";
      if (!text.trim()) { U.append(results, [h("h2.results-head", { text: "New on LETT Music" }), h("div.grid.mgrid", null, section("releases", go).tiles.slice(0, LIMIT))]); return; }
      var r = search(text), parts = [["Artists", r.artists.map(artistTile(go))], ["Songs", r.songs.map(songTile(r.songs, "search"))], ["Albums", r.albums.map(albumTile(go))], ["Playlists", r.playlists.map(playlistTile(go))]].filter(function (p) { return p[1].length; });
      U.append(results, parts.length ? parts.map(function (p) { return [h("h2.results-head", { text: p[0] }), h("div.grid.mgrid", null, p[1].slice(0, 24))]; }) : h("div.empty", null, [h("h2", { text: "No music found" }), h("p", { text: "Try another song, artist or album name." })]));
    }
    var kb = UI.keyboard({ compact: true, onChange: function (v) { text = v; show(); } }); show();
    var el = h("div.screen.search.music", null, [h("div.search-left", null, [field, kb]), h("div.vscroll.search-scroll", { data: { mode: "keep" } }, h("div.vtrack", null, results))]);
    return { el: el, focus: function () { return kb.firstKey(); } };
  }

  Screens.music = home; Screens.musicnew = function (go) { return sectionPage("releases", go); };
  Screens.musicsongs = function (go) { return sectionPage("songs", go); }; Screens.musicalbums = function (go) { return sectionPage("albums", go); };
  Screens.musicartists = function (go) { return sectionPage("artists", go); }; Screens.musiclibrary = library; Screens.musicsearch = discover;
  Screens.msection = function (go, arg) { return sectionPage(arg, go); }; Screens.mpage = function (go, arg) { return collection(arg, go); };

  Nav.globalKey = function (k) { return !Player.isOpen() && mediaKey(k); };

  window.Music = {
    load: load, reset: reset, isOpen: function () { return data.open; }, stale: function () { return Date.now() - loadedAt > 60000; },
    search: search, play: play, next: function () { advance(false); }, pause: pause, openFull: openFull, playing: function () { return q.current; }, queue: q, tint: tint,
    setData: function (d) { data = d; }
  };
})();
