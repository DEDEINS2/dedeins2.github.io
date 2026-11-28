/* home.js · Início
   1. dica "passe o mouse pelo céu" some no primeiro toque
   2. um sopro no céu quando o "&" chega
   3. a espiral de noites: um pontinho de luz por dia juntos
   4. a linha da constelação ligando os capítulos */
(function () {
  "use strict";

  var reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var MONTHS = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

  /* ---------- 1 + 2: o céu de abertura ---------- */
  function hero() {
    var hint = document.querySelector(".hero__hint");
    var section = document.querySelector(".hero");
    if (hint && section) {
      var moved = 0;
      var gone = function () { hint.classList.add("is-gone"); section.removeEventListener("pointermove", onMove); };
      var onMove = function (e) {
        moved += Math.abs(e.movementX || 0) + Math.abs(e.movementY || 0) + (e.pointerType === "touch" ? 40 : 0);
        if (moved > 160) gone();
      };
      section.addEventListener("pointermove", onMove, { passive: true });
      window.addEventListener("scroll", function once() {
        if (window.scrollY > 120) { gone(); window.removeEventListener("scroll", once); }
      }, { passive: true });
    }
    if (!reduced) {
      setTimeout(function () { if (window.Sky) window.Sky.pulse(0.55); }, 1250);
    }
  }

  /* ---------- 3: a espiral de noites ---------- */
  function spiral() {
    var host = document.querySelector("[data-spiral]");
    if (!host || !window.Neneins) return;
    var canvas = host.querySelector("canvas");
    var tip = host.querySelector(".nights__tip");
    var counter = document.querySelector("[data-count]");
    var ctx = canvas.getContext("2d");
    var days = window.Neneins.daysTogether();
    var n = days + 1; // do dia 0 (o pedido) até hoje
    var since = new Date(2022, 4, 9);
    var pts = [];
    var size = 0, dpr = 1, R = 0;
    var progress = reduced ? 1 : 0;
    var started = reduced;
    var angle = 0;
    var cache = null;   // espiral completa pré-desenhada
    var visible = false;
    var hover = -1;

    // aleatório com semente: a espiral é sempre a mesma
    var seed = 20220509;
    function rnd() { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; }

    var TURNS = 6.5;
    var thetaMax = TURNS * Math.PI * 2;
    for (var i = 0; i < n; i++) {
      var d = new Date(2022, 4, 9 + i);
      var f = n > 1 ? i / (n - 1) : 1;
      var th = thetaMax * Math.sqrt(f); // passo constante ao longo da espiral
      var jitter = (rnd() - 0.5) * 0.055;
      var kind = 0;
      if (d.getDate() === 9) kind = 1;
      if (d.getDate() === 9 && d.getMonth() === 4) kind = 2;
      if (i === n - 1) kind = 3;
      pts.push({
        th: th + (rnd() - 0.5) * 0.02,
        r: Math.sqrt(f) + jitter * (0.35 + f),
        wob: rnd() * 6.28,
        kind: kind,
        date: d,
        size: 0.7 + rnd() * 0.75,
        age: f
      });
    }

    function color(p) {
      // os dias mais antigos são azuis de pincel; os recentes esquentam
      if (p.kind === 2 || p.kind === 3) return "#f5c93a";
      if (p.kind === 1) return "#fbeaa0";
      var a = p.age;
      if (a < 0.45) return "rgba(107,155,224,0.85)";
      if (a < 0.8) return "rgba(185,205,240,0.85)";
      return "rgba(251,234,160,0.8)";
    }

    function pos(p, rot) {
      var rr = p.r * R * (1 + 0.025 * Math.sin(p.th * 3 + p.wob));
      var a = p.th + rot - Math.PI / 2;
      return [size / 2 + Math.cos(a) * rr, size / 2 + Math.sin(a) * rr];
    }

    // a mesma espiral, sem o tremido dos pontos (para a pincelada-guia)
    function posSmooth(p, rot) {
      var rr = (p.th / thetaMax) * R;
      var a = p.th + rot - Math.PI / 2;
      return [size / 2 + Math.cos(a) * rr, size / 2 + Math.sin(a) * rr];
    }

    function resize() {
      var w = Math.round(host.getBoundingClientRect().width);
      if (!w || w === size) return;
      size = w;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(size * dpr);
      canvas.height = Math.round(size * dpr);
      R = size * 0.44;
      cache = null;
      draw();
    }

    // desenha a espiral até "count" pontos numa superfície
    function paint(c, count, rot) {
      c.save();
      // a pincelada-guia, bem suave, por trás dos dias
      c.lineCap = "round";
      c.lineJoin = "round";
      c.strokeStyle = "rgba(74,127,214,0.16)";
      c.lineWidth = Math.max(4, size * 0.012);
      c.beginPath();
      for (var i = 0; i < count; i += 3) {
        var q = posSmooth(pts[i], rot);
        if (i === 0) c.moveTo(q[0], q[1]); else c.lineTo(q[0], q[1]);
      }
      c.stroke();

      var s = size / 560;
      for (var j = 0; j < count; j++) {
        var p = pts[j];
        if (p.kind === 3) continue; // hoje é desenhado à parte, piscando
        var xy = pos(p, rot);
        var rad = p.kind === 2 ? 5.2 : p.kind === 1 ? 2.1 : p.size;
        rad *= Math.max(0.75, s);
        c.fillStyle = color(p);
        c.beginPath();
        c.arc(xy[0], xy[1], rad, 0, 6.2832);
        c.fill();
        if (p.kind === 2) {
          c.strokeStyle = "rgba(251,234,160,0.7)";
          c.lineWidth = 1.3;
          c.setLineDash([4, 3]);
          c.beginPath(); c.arc(xy[0], xy[1], rad * 2.4, 0, 6.2832); c.stroke();
          c.setLineDash([]);
        }
      }
      // o primeiro dia, no centro
      if (count > 0) {
        var o = pos(pts[0], rot);
        var g = c.createRadialGradient(o[0], o[1], 0, o[0], o[1], 22 * s + 6);
        g.addColorStop(0, "rgba(251,234,160,0.75)");
        g.addColorStop(1, "rgba(251,234,160,0)");
        c.fillStyle = g;
        c.beginPath(); c.arc(o[0], o[1], 22 * s + 6, 0, 6.2832); c.fill();
      }
      c.restore();
    }

    function buildCache() {
      cache = document.createElement("canvas");
      cache.width = canvas.width; cache.height = canvas.height;
      var c = cache.getContext("2d");
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      paint(c, n, 0);
    }

    function drawToday(t, rot) {
      var p = pts[n - 1];
      var xy = pos(p, rot);
      var s = Math.max(0.75, size / 560);
      var pulse = reduced ? 0.5 : 0.5 + 0.5 * Math.sin(t * 0.0025);
      var g = ctx.createRadialGradient(xy[0], xy[1], 0, xy[0], xy[1], (26 + 10 * pulse) * s);
      g.addColorStop(0, "rgba(255,243,194,0.95)");
      g.addColorStop(0.25, "rgba(245,201,58,0.55)");
      g.addColorStop(1, "rgba(245,201,58,0)");
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(xy[0], xy[1], (26 + 10 * pulse) * s, 0, 6.2832); ctx.fill();
      ctx.fillStyle = "#fff3c2";
      ctx.beginPath(); ctx.arc(xy[0], xy[1], 5.5 * s, 0, 6.2832); ctx.fill();
      ctx.save();
      ctx.translate(xy[0], xy[1]);
      ctx.rotate(t * 0.0006);
      ctx.strokeStyle = "rgba(251,234,160,0.8)";
      ctx.lineWidth = 1.4;
      ctx.setLineDash([6, 4]);
      ctx.beginPath(); ctx.arc(0, 0, 14 * s, 0, 6.2832); ctx.stroke();
      ctx.restore();
    }

    function drawHover(rot) {
      if (hover < 0) return;
      var xy = pos(pts[hover], rot);
      ctx.strokeStyle = "rgba(255,243,194,0.95)";
      ctx.lineWidth = 1.5;
      ctx.setLineDash([]);
      ctx.beginPath(); ctx.arc(xy[0], xy[1], 7, 0, 6.2832); ctx.stroke();
    }

    function draw(t) {
      if (!size) return;
      t = t || performance.now();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, size, size);
      var count = Math.round(progress * n);
      if (progress >= 1) {
        if (!cache) buildCache();
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.translate(canvas.width / 2, canvas.height / 2);
        ctx.rotate(angle);
        ctx.drawImage(cache, -canvas.width / 2, -canvas.height / 2);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        drawToday(t, angle);
      } else {
        paint(ctx, count, angle);
        if (count > 0) {
          // a ponta que está sendo pintada brilha
          var head = pos(pts[Math.max(0, count - 1)], angle);
          var g = ctx.createRadialGradient(head[0], head[1], 0, head[0], head[1], 18);
          g.addColorStop(0, "rgba(255,243,194,0.9)");
          g.addColorStop(1, "rgba(245,201,58,0)");
          ctx.fillStyle = g;
          ctx.beginPath(); ctx.arc(head[0], head[1], 18, 0, 6.2832); ctx.fill();
        }
      }
      drawHover(angle);
    }

    function setCount(v) {
      if (counter) counter.textContent = v.toLocaleString("pt-BR");
    }

    // a espiral gira bem devagar e é pintada uma vez, ao chegar na tela
    var t0 = 0, last = 0;
    var DUR = 3600;
    function easeOut(x) { return 1 - Math.pow(1 - x, 3); }
    function loop(t) {
      if (visible) {
        if (started && progress < 1) {
          if (!t0) t0 = t;
          var k = Math.min(1, (t - t0) / DUR);
          progress = easeOut(k);
          if (k >= 1) progress = 1;
          setCount(Math.round(progress * days));
        }
        if (last) angle -= (t - last) * 0.000035;
        draw(t);
      }
      last = t;
      requestAnimationFrame(loop);
    }

    function fmt(d) { return d.getDate() + " de " + MONTHS[d.getMonth()] + " de " + d.getFullYear(); }
    function label(i) {
      var p = pts[i];
      var years = p.date.getFullYear() - 2022;
      if (i === 0) return "<strong>" + fmt(p.date) + "</strong>o dia do pedido, o primeiro de todos";
      if (p.kind === 3) return "<strong>hoje</strong>dia " + i.toLocaleString("pt-BR") + " de Neneins";
      if (p.kind === 2) return "<strong>" + fmt(p.date) + "</strong>" + years + (years === 1 ? " ano" : " anos") + " de Neneins";
      return "<strong>" + fmt(p.date) + "</strong>dia " + i.toLocaleString("pt-BR");
    }

    function onPointer(e) {
      if (progress < 1) return;
      var r = canvas.getBoundingClientRect();
      var x = e.clientX - r.left, y = e.clientY - r.top;
      var best = -1, bd = 14 * 14;
      for (var i = 0; i < n; i++) {
        var q = pos(pts[i], angle);
        var dx = q[0] - x, dy = q[1] - y, dd = dx * dx + dy * dy;
        var bonus = pts[i].kind >= 2 ? 0.45 : 1; // aniversários e hoje são mais fáceis de achar
        if (dd * bonus < bd) { bd = dd * bonus; best = i; }
      }
      hover = best;
      if (best < 0) { tip.classList.remove("is-on"); return; }
      var q2 = pos(pts[best], angle);
      tip.innerHTML = label(best);
      tip.style.left = Math.min(Math.max(q2[0], 90), size - 90) + "px";
      tip.style.top = q2[1] + "px";
      tip.classList.add("is-on");
      if (reduced) draw();
    }
    function onLeave() { hover = -1; tip.classList.remove("is-on"); if (reduced) draw(); }
    canvas.addEventListener("pointermove", onPointer);
    canvas.addEventListener("pointerdown", onPointer);
    canvas.addEventListener("pointerleave", onLeave);

    resize();
    window.addEventListener("resize", function () { resize(); });

    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          visible = en.isIntersecting;
          if (en.isIntersecting && en.intersectionRatio > 0.3 && !started) started = true;
          if (reduced) draw();
        });
      }, { threshold: [0, 0.3, 0.6] }).observe(host);
    } else {
      visible = true; started = true;
    }

    if (reduced) {
      progress = 1;
      setCount(days);
      draw();
    } else {
      setCount(0);
      requestAnimationFrame(loop);
    }
  }

  /* ---------- 4: a linha da constelação ---------- */
  function constellation() {
    var map = document.querySelector("[data-constellation]");
    if (!map) return;
    var path = map.querySelector(".chapters__path");
    var stars = map.querySelectorAll(".chapter__star");
    var bodies = map.querySelectorAll(".chapter__body");
    var mask = map.querySelector("#chapters-mask");
    function build() {
      var box = map.getBoundingClientRect();
      var p = [];
      stars.forEach(function (s) {
        var r = s.getBoundingClientRect();
        p.push([r.left + r.width / 2 - box.left, r.top + r.height / 2 - box.top]);
      });
      if (p.length < 2) return;
      // curva suave (Catmull-Rom) passando pelo centro de cada estrela
      var d = "M" + p[0][0].toFixed(1) + " " + p[0][1].toFixed(1);
      for (var i = 0; i < p.length - 1; i++) {
        var a = p[i - 1] || p[i], b = p[i], c = p[i + 1], e = p[i + 2] || c;
        var c1 = [b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6];
        var c2 = [c[0] - (e[0] - b[0]) / 6, c[1] - (e[1] - b[1]) / 6];
        d += " C" + c1[0].toFixed(1) + " " + c1[1].toFixed(1) + " " + c2[0].toFixed(1) + " " + c2[1].toFixed(1) + " " + c[0].toFixed(1) + " " + c[1].toFixed(1);
      }
      path.setAttribute("d", d);
      // a linha passa por trás dos textos: uma máscara recorta cada bloco
      var w = box.width, h = box.height;
      var m = '<rect x="-50" y="-50" width="' + (w + 100) + '" height="' + (h + 100) + '" fill="#fff"/>';
      bodies.forEach(function (b) {
        var r = b.getBoundingClientRect();
        m += '<rect rx="12" fill="#000" x="' + (r.left - box.left - 12).toFixed(1) + '" y="' + (r.top - box.top - 10).toFixed(1) +
          '" width="' + (r.width + 24).toFixed(1) + '" height="' + (r.height + 20).toFixed(1) + '"/>';
      });
      mask.innerHTML = m;
    }
    build();
    window.addEventListener("resize", build);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(build);
  }

  function init() { hero(); spiral(); constellation(); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
