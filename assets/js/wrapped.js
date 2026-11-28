/* wrapped.js · stories do "Nosso Wrapped": navegação, player, céu que dança com a música */
(function () {
  "use strict";

  var reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var $ = function (id) { return document.getElementById(id); };
  var body = document.body;
  var stage = document.querySelector(".w-stage");
  var slides = Array.prototype.slice.call(document.querySelectorAll(".slide"));
  var progress = document.querySelector(".w-progress");
  var current = -1;

  /* ---------------- navegação dos stories ---------------- */
  var bars = slides.map(function (s, i) {
    var b = document.createElement("button");
    b.type = "button";
    b.className = "w-bar";
    b.setAttribute("aria-label", "Ir para o story " + (i + 1) + " de " + slides.length + ": " + s.getAttribute("data-title"));
    b.addEventListener("click", function () { go(i, true); });
    progress.appendChild(b);
    return b;
  });
  $("dockAll").textContent = slides.length;

  function go(i, byUser) {
    i = Math.max(0, Math.min(slides.length - 1, i));
    if (i === current) return;
    var first = current === -1;
    current = i;
    slides.forEach(function (s, k) {
      var on = k === i;
      s.classList.toggle("is-active", on);
      s.setAttribute("data-pos", k < i ? "before" : k > i ? "after" : "now");
      if (on) { s.removeAttribute("inert"); s.removeAttribute("aria-hidden"); s.scrollTop = 0; }
      else { s.setAttribute("inert", ""); s.setAttribute("aria-hidden", "true"); }
      bars[k].classList.toggle("is-done", k < i);
      bars[k].classList.toggle("is-now", on);
      if (on) bars[k].setAttribute("aria-current", "step"); else bars[k].removeAttribute("aria-current");
    });
    body.setAttribute("data-at", String(i + 1));
    $("dockNow").textContent = i + 1;
    $("dockTitle").textContent = slides[i].getAttribute("data-title");
    $("prevBtn").disabled = i === 0;
    $("nextBtn").disabled = i === slides.length - 1;
    if (!first) {
      try { history.replaceState(null, "", "#slide-" + (i + 1)); } catch (e) {}
      if (window.Sky && !reduced) window.Sky.pulse(0.45);
    }
    // a primeira vez que alguém entra na música por um gesto, ela começa
    if (byUser && slides[i].id === "slide-2" && !audioState.started) startMusic();
    if (slides[i].id === "slide-5") makeQR();
  }
  function next(byUser) { go(current + 1, byUser); }
  function prev(byUser) { go(current - 1, byUser); }

  $("prevBtn").addEventListener("click", function () { prev(true); });
  $("nextBtn").addEventListener("click", function () { next(true); });
  $("startBtn").addEventListener("click", function () { startMusic(); go(1, true); });

  document.addEventListener("keydown", function (e) {
    if (sheet.open || e.altKey || e.ctrlKey || e.metaKey) return;
    var t = e.target;
    if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA")) return;
    if (document.querySelector(".nav-links.is-open")) return;
    if (e.key === "ArrowRight") { e.preventDefault(); next(true); }
    else if (e.key === "ArrowLeft") { e.preventDefault(); prev(true); }
  });

  // toque à esquerda volta, à direita avança; deslizar também
  var down = null;
  stage.addEventListener("pointerdown", function (e) {
    if (e.button !== 0) return;
    down = { x: e.clientX, y: e.clientY, t: Date.now(), interactive: !!e.target.closest("button, a, input, label, .w-dock, .w-progress, img, .notif") };
  });
  stage.addEventListener("pointerup", function (e) {
    if (!down) return;
    var dx = e.clientX - down.x, dy = e.clientY - down.y, d = down;
    down = null;
    if (d.interactive) return;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.3) { dx < 0 ? next(true) : prev(true); return; }
    if (Math.hypot(dx, dy) < 10 && Date.now() - d.t < 500) {
      var sel = window.getSelection && String(window.getSelection());
      if (sel) return;
      e.clientX < window.innerWidth * 0.3 ? prev(true) : next(true);
    }
  });
  stage.addEventListener("pointercancel", function () { down = null; });

  function fromHash() {
    var m = /^#slide-(\d+)$/.exec(location.hash);
    return m ? parseInt(m[1], 10) - 1 : 0;
  }
  window.addEventListener("hashchange", function () { go(fromHash(), false); });

  /* ---------------- folha: mensagem e stories ---------------- */
  var sheet = $("sheet");
  var STORIES = {
    "1": { icon: "i-heart", title: "Nosso Começo", text: "Como Felipe e Vittorya se conheceram e os primeiros momentos especiais", label: "Ler a nossa história", href: "contato.html" },
    "2": { icon: "i-music", title: "Nossa Música", text: "\"Amor e Fé\" - a trilha sonora da nossa história de amor", label: "Ouvir no player", slide: 1, play: true },
    "3": { icon: "i-map", title: "Nossas Aventuras", text: "Os lugares que Felipe e Vittorya visitaram e as memórias criadas", label: "Ver as nossas datas", href: "sobre.html" },
    "4": { icon: "i-star", title: "Nossos Sonhos", text: "Os planos e sonhos que Felipe e Vittorya construíram juntos", label: "Ler a nossa história", href: "contato.html" },
    "5": { icon: "i-infinity", title: "Nosso Amor", text: "O amor infinito que une Felipe e Vittorya para sempre", label: "Ler as cartas", href: "projetos.html" }
  };

  function openSheet(opts) {
    sheet.classList.toggle("sheet--note", !!opts.note);
    $("sheetIcon").setAttribute("href", "#" + opts.icon);
    $("sheetTitle").textContent = opts.title;
    $("sheetText").textContent = opts.text;
    var act = $("sheetActions");
    act.innerHTML = "";
    if (opts.label) {
      var el;
      if (opts.href) { el = document.createElement("a"); el.href = opts.href; }
      else {
        el = document.createElement("button"); el.type = "button";
        el.addEventListener("click", function () {
          sheet.close();
          if (opts.play && !audioState.playing) startMusic(true);
          go(opts.slide, true);
        });
      }
      el.className = "btn";
      el.textContent = opts.label;
      act.appendChild(el);
    }
    if (typeof sheet.showModal === "function") sheet.showModal(); else sheet.setAttribute("open", "");
    if (window.Sky && !reduced) window.Sky.pulse(0.3);
  }
  sheet.addEventListener("click", function (e) {
    // clique fora do cartão ou no X fecha
    if (e.target === sheet || e.target.closest("[data-close]")) sheet.close ? sheet.close() : sheet.removeAttribute("open");
  });

  document.querySelector("[data-open-message]").addEventListener("click", function () {
    openSheet({
      note: true,
      icon: "i-heart",
      title: "Mensagem",
      text: "…vida e a pessoa que me faz querer ser melhor a cada novo dia ☁️💙."
    });
  });
  document.querySelectorAll(".hl").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var id = btn.getAttribute("data-story");
      if (id === "qr") { go(4, true); return; }
      openSheet(STORIES[id]);
    });
  });

  /* ---------------- QR code e compartilhar ---------------- */
  function pageURL() { return location.href.split("#")[0]; }
  function makeQR() {
    var img = $("qrCode");
    if (img.getAttribute("src")) return;
    img.src = "https://api.qrserver.com/v1/create-qr-code/?size=240x240&color=081634&bgcolor=efe3c2&margin=0&data=" + encodeURIComponent(pageURL());
  }

  var toastTimer;
  function toast(msg) {
    var t = $("toast");
    t.textContent = msg;
    t.classList.add("is-on");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove("is-on"); }, 3200);
  }
  function copyLink() {
    var url = pageURL();
    var done = function () { toast("Link copiado para a área de transferência!"); };
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(url).then(done, fallback);
    } else fallback();
    function fallback() {
      var ta = document.createElement("textarea");
      ta.value = url; ta.setAttribute("readonly", ""); ta.style.position = "fixed"; ta.style.opacity = "0";
      document.body.appendChild(ta); ta.select();
      var ok = false;
      try { ok = document.execCommand("copy"); } catch (e) {}
      ta.remove();
      toast(ok ? "Link copiado para a área de transferência!" : "Copie o link: " + url);
    }
  }
  $("shareBtn").addEventListener("click", function () {
    var data = { title: "Felipe & Vittorya - Nosso Relacionamento Wrapped", text: "Confira nossa página especial de relacionamento!", url: pageURL() };
    if (navigator.share) {
      navigator.share(data).catch(function (err) { if (!err || err.name !== "AbortError") copyLink(); });
    } else copyLink();
  });

  /* ---------------- player ---------------- */
  var audio = $("audioPlayer");
  var seek = $("seek");
  var playBtn = $("playBtn");
  var miniPlay = $("miniPlay");
  var audioState = { started: false, playing: false, userPaused: false };

  function fmt(s) {
    if (!isFinite(s) || s < 0) s = 0;
    var m = Math.floor(s / 60), r = Math.floor(s % 60);
    return m + ":" + (r < 10 ? "0" : "") + r;
  }
  function setIcon(btn, playing, size) {
    btn.querySelector("use").setAttribute("href", playing ? "#i-pause" : "#i-play");
    btn.setAttribute("aria-label", playing ? "Pausar música" : "Tocar música");
  }
  function syncUI() {
    var p = audio.duration ? audio.currentTime / audio.duration : 0;
    if (!seeking) seek.value = Math.round(p * 1000);
    seek.style.setProperty("--p", (seek.value / 10) + "%");
    $("currentTime").textContent = fmt(audio.currentTime);
    $("duration").textContent = fmt(audio.duration);
    seek.setAttribute("aria-valuetext", fmt(audio.currentTime) + " de " + fmt(audio.duration));
  }
  var seeking = false;
  seek.addEventListener("input", function () {
    seeking = true;
    if (audio.duration) audio.currentTime = (seek.value / 1000) * audio.duration;
    seek.style.setProperty("--p", (seek.value / 10) + "%");
    $("currentTime").textContent = fmt(audio.currentTime);
  });
  seek.addEventListener("change", function () { seeking = false; syncUI(); });
  audio.addEventListener("timeupdate", syncUI);
  function onMeta() {
    syncUI();
    if (isFinite(audio.duration) && audio.duration > 0) $("songLength").textContent = fmt(audio.duration);
  }
  audio.addEventListener("loadedmetadata", onMeta);
  audio.addEventListener("durationchange", onMeta);
  if (audio.readyState >= 1) onMeta();
  audio.addEventListener("play", function () { audioState.playing = true; reflect(); });
  audio.addEventListener("pause", function () { audioState.playing = false; reflect(); });
  audio.addEventListener("ended", function () { audioState.playing = false; reflect(); });
  audio.addEventListener("error", function () {
    $("playerNote").textContent = "não deu pra carregar a música agora";
  });

  function reflect() {
    body.classList.toggle("is-playing", audioState.playing);
    setIcon(playBtn, audioState.playing);
    setIcon(miniPlay, audioState.playing);
    if (audioState.started) miniPlay.hidden = false;
  }

  function startMusic(force) {
    if (audioState.userPaused && !force) return;
    audioState.started = true;
    setupAnalyser();
    if (ctx && ctx.state === "suspended") ctx.resume().catch(function () {});
    var p = audio.play();
    if (p && p.catch) p.catch(function () { audioState.playing = false; reflect(); });
    reflect();
  }
  function toggle() {
    if (audio.paused) { audioState.userPaused = false; startMusic(true); }
    else { audioState.userPaused = true; audio.pause(); }
  }
  playBtn.addEventListener("click", toggle);
  miniPlay.addEventListener("click", toggle);
  $("restartBtn").addEventListener("click", function () { audio.currentTime = 0; syncUI(); });
  $("loopBtn").addEventListener("click", function () {
    audio.loop = !audio.loop;
    this.setAttribute("aria-pressed", String(audio.loop));
  });

  /* ---------------- céu que reage ao som ---------------- */
  var ctx = null, analyser = null, freq = null, wired = false;
  function setupAnalyser() {
    if (wired || reduced) return;
    wired = true;
    // em file:// o navegador emudece a mídia passada pelo Web Audio; lá usamos o pulso simulado
    if (!/^https?:$/.test(location.protocol)) return;
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
      var src = ctx.createMediaElementSource(audio);
      analyser = ctx.createAnalyser();
      analyser.fftSize = 1024;
      analyser.smoothingTimeConstant = 0.5;
      analyser.minDecibels = -80;
      analyser.maxDecibels = -12;
      src.connect(analyser);
      analyser.connect(ctx.destination);
      freq = new Uint8Array(analyser.frequencyBinCount);
    } catch (err) {
      analyser = null;
      // se o contexto falhou depois de capturar o áudio, devolve o som direto
      try { if (ctx) ctx.close(); } catch (e) {}
      ctx = null;
    }
  }

  var disc = $("disc");
  var halo = document.querySelector(".disc-halo");
  var angle = 0, spin = 0, energy = 0, bassAvg = 0.3, lvlAvg = 0.4, lastBeat = 0, silentFor = 0, t0 = performance.now();
  function frame(now) {
    var target = 0;
    if (audioState.playing) {
      var live = false;
      if (analyser) {
        analyser.getByteFrequencyData(freq);
        var binHz = ctx.sampleRate / analyser.fftSize;
        var b1 = Math.max(1, Math.round(40 / binHz)), b2 = Math.round(250 / binHz), b3 = Math.round(4000 / binHz);
        var bass = 0, all = 0, k;
        for (k = b1; k <= b2; k++) bass += freq[k];
        bass /= (b2 - b1 + 1) * 255;
        for (k = 0; k <= b3; k++) all += freq[k];
        all /= (b3 + 1) * 255;
        if (bass + all > 0.01) { live = true; silentFor = 0; } else silentFor++;
        if (live) {
          // normalização adaptativa: compara com a média recente, assim funciona em qualquer volume
          var lvl = bass * 0.65 + all * 0.35;
          lvlAvg += (lvl - lvlAvg) * 0.02;
          target = Math.max(0.08, Math.min(0.95, 0.3 + (lvl - lvlAvg) * 4.5 + (lvlAvg - 0.4) * 0.5));
          if (bass > bassAvg + 0.07 && bass > 0.45 && now - lastBeat > 320) {
            lastBeat = now;
            if (window.Sky) window.Sky.pulse(0.2);
            spin += 1.2;
          }
          bassAvg += (bass - bassAvg) * 0.05;
        }
      }
      if (!live && (!analyser || silentFor > 40)) {
        // sem analisador: um balanço suave no ritmo (~90 bpm)
        var s = (now - t0) / 1000;
        var beat = Math.pow(Math.max(0, Math.sin(s * Math.PI * 1.5)), 6);
        target = 0.28 + 0.35 * beat;
      }
    }
    // ataque rápido, soltura lenta: a pintura respira com a batida
    energy += (target - energy) * (target > energy ? 0.35 : 0.06);
    if (window.Sky) window.Sky.setEnergy(energy);
    // o disco gira como vinil: acelera ao tocar, desacelera ao pausar
    var base = audioState.playing ? 0.25 + energy * 1.1 : 0;
    spin += (base - spin) * (audioState.playing ? 0.05 : 0.025);
    angle = (angle + spin) % 360;
    disc.style.transform = "rotate(" + angle.toFixed(2) + "deg)";
    stage.style.setProperty("--e", energy.toFixed(3));
    requestAnimationFrame(frame);
  }
  if (!reduced) requestAnimationFrame(frame);

  /* ---------------- disco pintado (pinceladas geradas) ---------------- */
  (function paintDisc() {
    var NS = "http://www.w3.org/2000/svg";
    var grooves = $("discGrooves"), strokes = $("discStrokes");
    var r;
    for (r = 72; r < 194; r += 5) {
      var c = document.createElementNS(NS, "circle");
      c.setAttribute("cx", 200); c.setAttribute("cy", 200); c.setAttribute("r", r);
      grooves.appendChild(c);
    }
    var seed = 9;
    function rnd() { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }
    var BLUES = ["#1f4fae", "#2c63c4", "#4a7fd6", "#6f9be2", "#9bbcec", "#c7d8f2", "#2a58b8", "#163a8a"];
    var GOLDS = ["#f5c93a", "#fbe27a", "#fff3c2"];
    var html = "";
    for (var i = 0; i < 120; i++) {
      var r0 = 72 + rnd() * 118;
      var a0 = rnd() * Math.PI * 2;
      var len = 0.35 + rnd() * 0.9;
      var grow = (rnd() - 0.3) * 14;
      var pts = [];
      for (var j = 0; j <= 10; j++) {
        var f = j / 10, a = a0 + len * f, rr = r0 + grow * f;
        pts.push((200 + Math.cos(a) * rr).toFixed(1) + " " + (200 + Math.sin(a) * rr).toFixed(1));
      }
      var gold = r0 < 84 || rnd() < 0.08;
      var col = gold ? GOLDS[(rnd() * GOLDS.length) | 0] : BLUES[(rnd() * BLUES.length) | 0];
      var w = (2 + rnd() * 4.5).toFixed(1);
      var op = (0.45 + rnd() * 0.5).toFixed(2);
      html += '<path d="M' + pts.join(" L") + '" stroke="' + col + '" stroke-width="' + w + '" opacity="' + op + '"/>';
    }
    // estrelinhas no disco
    [[118, 150, 7], [262, 286, 6], [150, 300, 5], [310, 220, 4.5], [96, 236, 4]].forEach(function (s) {
      html += '<circle cx="' + s[0] + '" cy="' + s[1] + '" r="' + s[2] + '" fill="#fff3c2"/>' +
        '<circle cx="' + s[0] + '" cy="' + s[1] + '" r="' + (s[2] * 2.2) + '" fill="none" stroke="#f5c93a" stroke-width="2" stroke-dasharray="5 3.5" stroke-linecap="round" opacity=".8"/>';
    });
    strokes.innerHTML = html;
  })();

  /* ---------------- início ---------------- */
  go(fromHash(), false);
  reflect();
  miniPlay.hidden = true;
})();
