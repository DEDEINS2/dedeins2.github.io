/* story.js · a constelação de "Nossas datas" e o fio dourado de "Nossa história" */
(function () {
  "use strict";

  var reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var hasGsap = !!(window.gsap && window.ScrollTrigger);
  if (hasGsap) window.gsap.registerPlugin(window.ScrollTrigger);

  function onFonts(fn) {
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(fn, fn);
    else fn();
  }

  /* ---------------- constelação ---------------- */
  function constellation(root) {
    var svg = root.querySelector(".constellation__sky");
    var drawn = [".constellation__glow", ".constellation__line", ".constellation__bristle"].map(function (s) { return root.querySelector(s); });
    var guide = root.querySelector(".constellation__guide");
    var miles = Array.prototype.slice.call(root.querySelectorAll(".mile"));
    var geo = { total: 0, samples: [], stars: [], h: 0 };
    var state = { y: 0 };

    function build() {
      var box = root.getBoundingClientRect();
      svg.setAttribute("viewBox", "0 0 " + box.width + " " + box.height);
      var pts = miles.map(function (m) {
        var r = m.querySelector(".mile__star").getBoundingClientRect();
        return { x: r.left - box.left + r.width / 2, y: r.top - box.top + r.height / 2 };
      });
      var mobile = window.innerWidth <= 760;
      var disp = svg.querySelector("feDisplacementMap");
      if (disp) disp.setAttribute("scale", mobile ? "2" : "5");
      var d = "M" + pts[0].x.toFixed(1) + " " + pts[0].y.toFixed(1);
      for (var i = 1; i < pts.length; i++) {
        var a = pts[i - 1], b = pts[i], dy = b.y - a.y;
        // a pincelada faz uma curva para o lado, como os redemoinhos da tela
        var bend = (i % 2 ? 1 : -1) * (mobile ? 9 : 70 + Math.abs(b.x - a.x) * 0.4);
        d += " C" + (a.x + bend).toFixed(1) + " " + (a.y + dy * 0.42).toFixed(1) +
             " " + (b.x + bend * 0.6).toFixed(1) + " " + (b.y - dy * 0.46).toFixed(1) +
             " " + b.x.toFixed(1) + " " + b.y.toFixed(1);
      }
      guide.setAttribute("d", d);
      drawn.forEach(function (p) { p.setAttribute("d", d); });
      var line = drawn[1];
      geo.total = line.getTotalLength();
      geo.samples = [];
      for (var l = 0; l <= geo.total; l += 3) geo.samples.push([l, line.getPointAtLength(l).y]);
      geo.samples.push([geo.total, pts[pts.length - 1].y]);
      geo.stars = pts.map(function (p) { return p.y; });
      geo.h = box.height;
      drawn.forEach(function (p) { p.style.strokeDasharray = geo.total + " " + (geo.total + 10); });
      render();
    }

    function lengthAtY(y) {
      var s = geo.samples, lo = 0, hi = s.length - 1;
      if (!s.length) return 0;
      if (y <= s[0][1]) return 0;
      if (y >= s[hi][1]) return geo.total;
      while (hi - lo > 1) { var mid = (lo + hi) >> 1; if (s[mid][1] < y) lo = mid; else hi = mid; }
      var t = (y - s[lo][1]) / ((s[hi][1] - s[lo][1]) || 1);
      return s[lo][0] + t * (s[hi][0] - s[lo][0]);
    }

    function render() {
      var L = lengthAtY(state.y);
      drawn.forEach(function (p) { p.style.strokeDashoffset = String(geo.total - L); });
      miles.forEach(function (m, i) { m.classList.toggle("is-lit", state.y >= geo.stars[i] - 2); });
    }

    if (reduced || !hasGsap) {
      state.y = 1e9;
      onFonts(build);
      window.addEventListener("resize", function () { build(); });
      return;
    }

    var tween = window.gsap.to(state, {
      y: function () { return geo.h; },
      ease: "none",
      onUpdate: render,
      scrollTrigger: {
        trigger: root,
        start: "top 64%",
        end: "bottom 64%",
        scrub: 0.8,
        invalidateOnRefresh: true
      }
    });
    window.ScrollTrigger.addEventListener("refreshInit", function () { state.y = 0; });
    window.ScrollTrigger.addEventListener("refresh", function () { build(); tween.scrollTrigger && tween.scrollTrigger.update(); });
    onFonts(function () { build(); window.ScrollTrigger.refresh(); });
  }

  /* ---------------- fio da leitura ---------------- */
  function thread(letter) {
    var svg = letter.querySelector(".letter__thread");
    var line = letter.querySelector(".letter__thread-line");
    var guide = letter.querySelector(".letter__thread-guide");
    var bar = document.querySelector(".read-progress span");
    var total = 0, state = { p: 0 };

    function build() {
      var h = letter.offsetHeight, top = 70, bottom = h - 90;
      svg.setAttribute("viewBox", "0 0 24 " + h);
      var d = "M12 " + top;
      for (var y = top + 6; y <= bottom; y += 6) {
        var k = (y - top) / 120;
        var x = 12 + Math.sin(k * Math.PI) * 6 + Math.sin(k * 2.7) * 2.5;
        d += " L" + x.toFixed(2) + " " + y;
      }
      line.setAttribute("d", d);
      guide.setAttribute("d", d);
      total = line.getTotalLength();
      line.style.strokeDasharray = total + " " + (total + 10);
      render();
    }
    function render() {
      line.style.strokeDashoffset = String(total * (1 - state.p));
      if (bar) bar.style.transform = "scaleX(" + state.p.toFixed(4) + ")";
    }

    if (reduced || !hasGsap) {
      state.p = 1;
      onFonts(build);
      window.addEventListener("resize", build);
      return;
    }
    window.gsap.to(state, {
      p: 1,
      ease: "none",
      onUpdate: render,
      scrollTrigger: { trigger: letter, start: "top 70%", end: "bottom 85%", scrub: 0.6 }
    });
    window.ScrollTrigger.addEventListener("refresh", build);
    onFonts(function () { build(); window.ScrollTrigger.refresh(); });
  }

  function init() {
    var c = document.querySelector(".constellation");
    if (c) constellation(c);
    var l = document.querySelector(".letter");
    if (l) thread(l);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
