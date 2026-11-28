/* ==========================================================
   sky.js · "A Noite Estrelada" pintada em tempo real
   ----------------------------------------------------------
   Uso:
     <div data-sky="hero" data-land></div>   céu + cipreste + vila
     <div data-sky="ambient"></div>          céu de fundo, mais calmo
   Atributos opcionais:
     data-fixed       -> fica fixo atrás da página (position: fixed)
     data-moon="off"  -> sem lua
   API global:
     window.Sky.setEnergy(0..1)  -> agita o céu (ex.: áudio)
     window.Sky.pulse()          -> um sopro rápido de energia
   ========================================================== */
(function () {
  "use strict";

  var reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var instances = [];
  var globalEnergy = 0;     // alvo vindo de fora (0..1)
  var pulseEnergy = 0;      // sopros que decaem

  // pinceladas de azul tiradas da tela
  var BLUES = ["#0e2560", "#163a8a", "#1f4fae", "#2c63c4", "#4a7fd6", "#6f9be2", "#9bbcec", "#c7d8f2", "#14306f", "#2a58b8"];
  var GOLDS = ["#f5c93a", "#fbe27a", "#fff3c2", "#e9b23a", "#f7d968"];
  var TEALS = ["#2f6f9a", "#4f8fb0", "#8fb9c9"];

  // estrelas aproximadas da composição original (x, y normalizados, raio relativo)
  var STARS = [
    [0.08, 0.16, 0.8], [0.2, 0.08, 0.6], [0.3, 0.26, 1.0], [0.47, 0.09, 0.7],
    [0.55, 0.2, 0.55], [0.66, 0.08, 0.75], [0.62, 0.34, 0.6], [0.74, 0.3, 0.5],
    [0.38, 0.46, 0.45], [0.93, 0.36, 0.7], [0.15, 0.4, 0.55], [0.82, 0.48, 0.45]
  ];
  var MOON = [0.86, 0.14];

  // redemoinhos: x, y, raio, força (sinal = sentido)
  var VORTICES = [
    [0.44, 0.36, 0.17, 1.35],
    [0.6, 0.4, 0.12, -1.05],
    [0.22, 0.24, 0.1, 0.8],
    [0.76, 0.22, 0.09, 0.9],
    [0.86, 0.14, 0.12, 0.7]
  ];

  function rand(a, b) { return a + Math.random() * (b - a); }
  function pick(arr) { return arr[(Math.random() * arr.length) | 0]; }

  function Sky(host) {
    this.host = host;
    this.mode = host.getAttribute("data-sky") || "hero";
    this.ambient = this.mode === "ambient";
    this.hasLand = host.hasAttribute("data-land");
    this.hasMoon = host.getAttribute("data-moon") !== "off";
    this.t = 0;
    this.visible = true;
    this.mouse = { x: -9999, y: -9999, px: -9999, py: -9999, power: 0 };
    this.build();
    this.resize();
    var self = this;
    window.addEventListener("resize", debounce(function () { self.resize(); }, 180));
    window.addEventListener("pointermove", function (e) { self.onPointer(e); }, { passive: true });
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (entries) {
        self.visible = entries[0].isIntersecting;
      }).observe(host);
    }
  }

  Sky.prototype.build = function () {
    var root = document.createElement("div");
    root.className = "sky" + (this.host.hasAttribute("data-fixed") ? " sky--fixed" : "");
    root.setAttribute("aria-hidden", "true");
    this.paint = document.createElement("canvas");
    this.paint.className = "sky-paint";
    this.glow = document.createElement("canvas");
    this.glow.className = "sky-stars";
    root.appendChild(this.paint);
    root.appendChild(this.glow);
    if (this.hasLand) root.appendChild(buildLand());
    // o céu vai por baixo de tudo dentro do host
    this.host.insertBefore(root, this.host.firstChild);
    if (getComputedStyle(this.host).position === "static") this.host.style.position = "relative";
    this.root = root;
    this.pctx = this.paint.getContext("2d");
    this.gctx = this.glow.getContext("2d");
  };

  Sky.prototype.resize = function () {
    var r = this.root.getBoundingClientRect();
    var fixed = this.root.classList.contains("sky--fixed");
    var w = Math.max(1, Math.round(fixed ? window.innerWidth : r.width));
    var h = Math.max(1, Math.round(fixed ? window.innerHeight : r.height));
    if (w === this.w && Math.abs(h - this.h) < 80) return; // ignora a barra do navegador do celular
    var dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    this.w = w; this.h = h; this.dpr = dpr;
    [this.paint, this.glow].forEach(function (c) {
      c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
    });
    this.pctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.gctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.unit = Math.max(0.62, Math.min(w, h * 1.6) / 1000); // escala das pinceladas
    var land = this.root.querySelector('.sky-land');
    if (land) {
      var portrait = w / h < 1;
      land.setAttribute('preserveAspectRatio', portrait ? 'xMinYMax slice' : 'xMidYMax slice');
      land.style.height = portrait ? '56%' : '100%';
      land.style.top = 'auto';
    }
    this.makeBase();
    this.makeMoon();
    this.pctx.drawImage(this.base, 0, 0, w, h);
    var area = w * h;
    var n = Math.round(area / ((this.ambient ? 1500 : 900) * (w < 760 ? 0.45 : 1)));
    n = Math.max(220, Math.min(n, this.ambient ? 900 : 1700));
    this.particles = [];
    for (var i = 0; i < n; i++) this.particles.push(this.spawn({}, true));
    this.stars = STARS.filter(function (s, i) { return !this.ambient || i % 2 === 0 || i < 4; }, this)
      .map(function (s) { return { x: s[0], y: s[1], r: s[2], ph: Math.random() * 6.28, spin: rand(-0.4, 0.4) }; });
    // pinta um pouco antes de mostrar para o primeiro quadro já ser uma pintura
    for (var k = 0; k < (reduced ? 260 : 90); k++) this.step(true);
    this.drawGlow();
  };

  Sky.prototype.makeBase = function () {
    var c = document.createElement("canvas");
    c.width = this.w; c.height = this.h;
    var x = c.getContext("2d");
    var g = x.createLinearGradient(0, 0, 0, this.h);
    if (this.ambient) {
      g.addColorStop(0, "#0b1f4e"); g.addColorStop(0.6, "#0a1a42"); g.addColorStop(1, "#081634");
    } else {
      g.addColorStop(0, "#0d2662"); g.addColorStop(0.55, "#163b86"); g.addColorStop(0.8, "#12306c"); g.addColorStop(1, "#0a1c45");
    }
    x.fillStyle = g; x.fillRect(0, 0, this.w, this.h);
    this.base = c;
  };

  Sky.prototype.makeMoon = function () {
    var s = Math.round(100 * this.unit * 2.2) + 2;
    var c = document.createElement("canvas");
    c.width = s; c.height = s;
    var x = c.getContext("2d");
    var R = s * 0.36;
    var gr = x.createRadialGradient(s / 2, s / 2, R * 0.2, s / 2, s / 2, R);
    gr.addColorStop(0, "#fff6c9"); gr.addColorStop(0.7, "#f8d454"); gr.addColorStop(1, "#e9a92c");
    x.fillStyle = gr;
    x.beginPath(); x.arc(s / 2, s / 2, R, 0, Math.PI * 2); x.fill();
    x.globalCompositeOperation = "destination-out";
    x.beginPath(); x.arc(s / 2 + R * 0.55, s / 2 - R * 0.28, R * 0.92, 0, Math.PI * 2); x.fill();
    this.moon = c;
  };

  Sky.prototype.spawn = function (p, initial) {
    var w = this.w, h = this.h;
    var skyH = this.hasLand ? h * 0.86 : h;
    p.x = rand(-20, w + 20);
    p.y = rand(-20, skyH);
    p.life = initial ? rand(0, 160) : 0;
    p.max = rand(60, 200);
    p.wid = rand(1.6, this.ambient ? 3.4 : 4.8) * Math.max(0.7, this.unit * 1.4);
    // cor depende de onde nasce: perto das estrelas fica dourado
    var nx = p.x / w, ny = p.y / h, near = 1;
    for (var i = 0; i < STARS.length; i++) {
      var dx = nx - STARS[i][0], dy = (ny - STARS[i][1]) * 0.6;
      near = Math.min(near, Math.sqrt(dx * dx + dy * dy) / STARS[i][2]);
    }
    var dm = Math.hypot(nx - MOON[0], (ny - MOON[1]) * 0.6);
    if (!this.ambient && (near < 0.035 || (this.hasMoon && dm < 0.08)) && Math.random() < 0.7) p.c = pick(GOLDS);
    else if (ny > 0.7 && Math.random() < 0.25) p.c = pick(TEALS);
    else p.c = pick(BLUES);
    p.a = this.ambient ? rand(0.18, 0.45) : rand(0.35, 0.85);
    return p;
  };

  // campo vetorial: correnteza horizontal ondulada + redemoinhos + o seu toque
  Sky.prototype.field = function (x, y, out) {
    var w = this.w, h = this.h, t = this.t;
    var u = x / w, v = y / h;
    var vx = 0.55 + 0.25 * Math.sin(v * 7 + t * 0.15);
    var vy = 0.38 * Math.sin(u * 6.5 + v * 3.2 + t * 0.22) + 0.12 * Math.cos(u * 13 - t * 0.31);
    for (var i = 0; i < VORTICES.length; i++) {
      var V = VORTICES[i];
      if (this.ambient && i > 2) break;
      var dx = (u - V[0]) * (w / h), dy = v - V[1];
      var d2 = dx * dx + dy * dy;
      var r2 = V[2] * V[2];
      var f = V[3] * Math.exp(-d2 / r2) * 2.4;
      var d = Math.sqrt(d2) + 1e-4;
      vx += (-dy / d) * f;
      vy += (dx / d) * f;
    }
    var m = this.mouse;
    if (m.power > 0.01) {
      var mx = x - m.x, my = y - m.y;
      var md2 = mx * mx + my * my;
      var mr = 160 * this.unit * 1.6;
      var mf = m.power * 3 * Math.exp(-md2 / (mr * mr));
      var md = Math.sqrt(md2) + 1e-4;
      vx += (-my / md) * mf;
      vy += (mx / md) * mf;
    }
    out.x = vx; out.y = vy;
  };

  Sky.prototype.step = function (silent) {
    var ctx = this.pctx, w = this.w, h = this.h;
    var energy = Math.min(1.4, globalEnergy + pulseEnergy);
    this.t += 0.016 * (1 + energy * 1.5);
    // a tinta antiga vai sumindo devagar, como pinceladas secando.
    // Em vez de um véu bem fraco a cada quadro (que trava no arredondamento de 8 bits
    // e deixa listras), aplica o equivalente de 6 quadros de uma vez.
    this.fadeTick = (this.fadeTick || 0) + 1;
    if (this.fadeTick >= 6) {
      this.fadeTick = 0;
      var a = this.ambient ? 0.035 : 0.028;
      ctx.globalAlpha = 1 - Math.pow(1 - a, 6);
      ctx.drawImage(this.base, 0, 0, w, h);
    }
    ctx.globalAlpha = 1;
    ctx.lineCap = "round";
    var speed = (this.ambient ? 0.9 : 1.25) * Math.max(0.7, this.unit * 1.3) * (1 + energy * 1.8);
    var o = { x: 0, y: 0 };
    var skyH = this.hasLand ? h * 0.9 : h + 20;
    for (var i = 0; i < this.particles.length; i++) {
      var p = this.particles[i];
      this.field(p.x, p.y, o);
      var nx = p.x + o.x * speed, ny = p.y + o.y * speed;
      var lifeK = Math.sin(Math.min(1, p.life / p.max) * Math.PI); // entra e sai suave
      ctx.strokeStyle = p.c;
      ctx.globalAlpha = p.a * lifeK;
      ctx.lineWidth = p.wid;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(nx, ny);
      ctx.stroke();
      p.x = nx; p.y = ny; p.life++;
      if (p.life > p.max || p.x > w + 30 || p.x < -30 || p.y < -30 || p.y > skyH) this.spawn(p, false);
    }
    ctx.globalAlpha = 1;
    this.mouse.power *= 0.965;
  };

  Sky.prototype.drawGlow = function () {
    var ctx = this.gctx, w = this.w, h = this.h, u = this.unit, t = this.t;
    var energy = Math.min(1.4, globalEnergy + pulseEnergy);
    ctx.clearRect(0, 0, w, h);
    var dim = this.ambient ? 0.38 : 1;
    for (var i = 0; i < this.stars.length; i++) {
      var s = this.stars[i];
      var x = s.x * w, y = s.y * h * (this.hasLand ? 1 : 1.25);
      if (y > h) continue;
      var R = (16 + s.r * 20) * u * 1.3 * (this.ambient ? 0.62 : 1) * (1 + energy * 0.3);
      var tw = 0.82 + 0.18 * Math.sin(t * 1.6 + s.ph);
      // halo difuso
      var g = ctx.createRadialGradient(x, y, 0, x, y, R * 2.6);
      g.addColorStop(0, "rgba(255,243,194," + 0.55 * tw * dim + ")");
      g.addColorStop(0.35, "rgba(245,201,58," + 0.22 * tw * dim + ")");
      g.addColorStop(1, "rgba(245,201,58,0)");
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(x, y, R * 2.6, 0, 6.2832); ctx.fill();
      // anéis pincelados que giram
      ctx.lineCap = "round";
      for (var k = 0; k < 3; k++) {
        var rr = R * (0.8 + k * 0.5);
        ctx.setLineDash([rr * (0.3 + k * 0.12 + s.r * 0.1), rr * (0.16 + k * 0.08)]);
        ctx.lineDashOffset = -t * (14 + k * 6) * (s.spin + (s.spin >= 0 ? 0.6 : -0.6));
        ctx.strokeStyle = k === 0 ? "rgba(255,246,205," + 0.85 * tw * dim + ")" : k === 1 ? "rgba(247,217,104," + 0.6 * tw * dim + ")" : "rgba(185,205,240," + 0.4 * tw * dim + ")";
        ctx.lineWidth = Math.max(1.4, (3.4 - k * 0.8) * u * 1.6);
        ctx.beginPath(); ctx.arc(x, y, rr, 0, 6.2832); ctx.stroke();
      }
      ctx.setLineDash([]);
      // núcleo luminoso (branco quente no centro, amarelo nas bordas)
      var cg = ctx.createRadialGradient(x, y, 0, x, y, R * 0.62);
      cg.addColorStop(0, "rgba(255,253,240," + dim + ")");
      cg.addColorStop(0.45, "rgba(255,240,170," + 0.95 * dim + ")");
      cg.addColorStop(0.8, "rgba(245,201,58," + 0.75 * dim + ")");
      cg.addColorStop(1, "rgba(245,201,58,0)");
      ctx.fillStyle = cg;
      ctx.beginPath(); ctx.arc(x, y, R * 0.62, 0, 6.2832); ctx.fill();
    }
    if (this.hasMoon && !this.ambient) {
      var mx = MOON[0] * w, my = MOON[1] * h, MR = 50 * u * 1.6;
      var mg = ctx.createRadialGradient(mx, my, MR * 0.2, mx, my, MR * 2.4);
      mg.addColorStop(0, "rgba(255,226,120,.75)");
      mg.addColorStop(0.45, "rgba(233,169,44,.28)");
      mg.addColorStop(1, "rgba(233,169,44,0)");
      ctx.fillStyle = mg;
      ctx.beginPath(); ctx.arc(mx, my, MR * 2.4, 0, 6.2832); ctx.fill();
      for (var j = 0; j < 4; j++) {
        var rj = MR * (1.05 + j * 0.32);
        ctx.setLineDash([rj * 0.36, rj * 0.2]);
        ctx.lineDashOffset = t * (10 + j * 5) * (j % 2 ? -1 : 1);
        ctx.strokeStyle = j % 2 ? "rgba(233,169,44,.55)" : "rgba(255,236,150,.7)";
        ctx.lineWidth = Math.max(2, (5 - j) * u * 1.6);
        ctx.beginPath(); ctx.arc(mx, my, rj, 0, 6.2832); ctx.stroke();
      }
      ctx.setLineDash([]);
      var ms = this.moon.width;
      ctx.save();
      ctx.translate(mx, my);
      ctx.rotate(Math.sin(t * 0.2) * 0.05);
      ctx.drawImage(this.moon, -ms / 2, -ms / 2);
      ctx.restore();
    }
  };

  Sky.prototype.onPointer = function (e) {
    var r = this.root.getBoundingClientRect();
    var x = e.clientX - r.left, y = e.clientY - r.top;
    if (x < 0 || y < 0 || x > r.width || y > r.height) return;
    var m = this.mouse;
    var d = m.px < -1000 ? 0 : Math.hypot(x - m.px, y - m.py);
    m.px = x; m.py = y; m.x = x; m.y = y;
    m.power = Math.min(1.2, m.power + d * 0.006);
  };

  Sky.prototype.frame = function () {
    if (!this.visible || document.hidden) return;
    this.step();
    this.drawGlow();
  };

  // ---------- cipreste, colinas e a vila (SVG) ----------
  function buildLand() {
    var NS = "http://www.w3.org/2000/svg";
    var svg = document.createElementNS(NS, "svg");
    svg.setAttribute("class", "sky-land");
    svg.setAttribute("viewBox", "0 0 1440 900");
    svg.setAttribute("preserveAspectRatio", "xMidYMax slice");
    var html = '' +
      '<defs>' +
      '<filter id="brush" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency="0.035 0.09" numOctaves="2" seed="7"/><feDisplacementMap in="SourceGraphic" scale="9"/></filter>' +
      '<linearGradient id="hill1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1d3f63"/><stop offset="1" stop-color="#0c2238"/></linearGradient>' +
      '<linearGradient id="hill2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#173251"/><stop offset="1" stop-color="#081a2c"/></linearGradient>' +
      '<linearGradient id="cyp" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#0a1a13"/><stop offset=".5" stop-color="#1b3624"/><stop offset="1" stop-color="#0a1a13"/></linearGradient>' +
      '</defs>' +
      // colinas distantes
      '<path filter="url(#brush)" fill="url(#hill1)" d="M0 690 C160 640 300 610 460 650 C600 685 700 640 860 610 C1020 580 1180 620 1300 600 C1360 590 1410 600 1440 610 L1440 900 L0 900Z"/>' +
      '<g filter="url(#brush)" stroke="#3a6fa0" stroke-width="3" fill="none" opacity=".55" stroke-linecap="round">' +
      '<path d="M480 660 C620 690 720 640 860 625"/><path d="M900 610 C1040 590 1160 630 1300 612"/><path d="M60 680 C180 650 300 630 420 655"/></g>' +
      // vila
      '<g filter="url(#brush)">' + village() + '</g>' +
      // colina da frente
      '<path filter="url(#brush)" fill="url(#hill2)" d="M0 800 C200 760 380 770 560 790 C760 812 980 770 1180 780 C1300 786 1390 770 1440 765 L1440 900 L0 900Z"/>' +
      // cipreste: línguas de fogo verde-escuras
      '<g class="sky-cypress" filter="url(#brush)">' + cypress() + '</g>' +
      // pinceladas sobre a colina da frente
      '<g stroke="#24507a" stroke-width="3" fill="none" stroke-linecap="round" opacity=".5" filter="url(#brush)">' +
      '<path d="M420 830 C560 812 700 828 840 818"/><path d="M900 806 C1040 792 1180 800 1320 790"/><path d="M380 868 C540 850 720 866 900 852"/><path d="M980 850 C1120 838 1260 846 1420 832"/></g>';
    svg.innerHTML = html;
    return svg;
  }

  // silhueta em chamas: bordas com lóbulos pontudos que sobem como fogo
  function flame(cx, base, top, width, phase, lobes) {
    var L = [], R = [], N = 46;
    for (var i = 0; i <= N; i++) {
      var t = i / N;
      var y = base - (base - top) * t;
      var body = Math.pow(Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.95)), 0.75) * (1 - t * 0.55);
      var hw = width * body;
      var lobe = Math.pow(Math.abs(Math.sin(t * lobes + phase)), 3) * width * 0.28 * (1 - t * 0.5);
      var lobe2 = Math.pow(Math.abs(Math.sin(t * lobes * 0.9 + phase + 1.3)), 3) * width * 0.28 * (1 - t * 0.5);
      var bend = Math.sin(t * 3.2 + phase) * width * 0.12 * t;
      L.push([cx - hw - lobe + bend, y]);
      R.push([cx + hw + lobe2 + bend, y - lobe2 * 0.25]);
    }
    var d = "M" + L[0][0].toFixed(1) + " " + L[0][1].toFixed(1);
    for (var a = 1; a < L.length; a++) d += " L" + L[a][0].toFixed(1) + " " + L[a][1].toFixed(1);
    for (var b = R.length - 1; b >= 0; b--) d += " L" + R[b][0].toFixed(1) + " " + R[b][1].toFixed(1);
    return d + "Z";
  }

  function cypress() {
    var o = "";
    o += '<path fill="#08160f" d="' + flame(215, 910, 70, 78, 0.3, 22) + '"/>';
    o += '<path fill="#11261a" d="' + flame(205, 910, 150, 60, 1.7, 26) + '"/>';
    o += '<path fill="#1b3a25" d="' + flame(232, 900, 240, 40, 2.9, 30) + '"/>';
    o += '<path fill="#0d1f15" d="' + flame(300, 910, 430, 34, 0.9, 18) + '"/>';
    o += '<path fill="#16301f" d="' + flame(150, 910, 520, 30, 2.2, 16) + '"/>';
    // traços de luz verde subindo em espiral
    o += '<g stroke="#3f6a45" stroke-width="3.2" fill="none" stroke-linecap="round" opacity=".8">';
    var strokes = [[180, 860, 200, 640], [214, 760, 226, 520], [250, 840, 240, 600], [226, 470, 236, 300], [196, 600, 210, 420], [270, 700, 262, 520], [232, 280, 238, 150], [160, 880, 170, 720]];
    strokes.forEach(function (q, i) {
      var mx = (q[0] + q[2]) / 2 + (i % 2 ? 16 : -16);
      o += '<path d="M' + q[0] + ' ' + q[1] + ' Q' + mx + ' ' + ((q[1] + q[3]) / 2) + ' ' + q[2] + ' ' + q[3] + '"/>';
    });
    o += '</g><g stroke="#6f8f4e" stroke-width="2" fill="none" stroke-linecap="round" opacity=".55">';
    [[204, 720, 214, 600], [240, 560, 236, 440], [222, 380, 230, 260], [262, 780, 256, 680]].forEach(function (q, i) {
      o += '<path d="M' + q[0] + ' ' + q[1] + ' Q' + (q[0] + (i % 2 ? -10 : 10)) + ' ' + ((q[1] + q[3]) / 2) + ' ' + q[2] + ' ' + q[3] + '"/>';
    });
    return o + '</g>';
  }

  function village() {
    var out = "";
    // casinhas: x, largura, altura, base
    var houses = [
      [420, 46, 34, 724], [474, 38, 28, 728], [520, 54, 38, 722], [590, 40, 30, 730], [640, 60, 36, 726],
      [770, 44, 30, 720], [820, 58, 40, 716], [890, 40, 28, 722], [940, 52, 34, 716], [1004, 42, 30, 712],
      [1060, 56, 36, 708], [1130, 44, 28, 708], [1180, 60, 38, 702], [360, 42, 26, 732], [1250, 46, 30, 700]
    ];
    houses.forEach(function (hs, i) {
      var x = hs[0], w = hs[1], hh = hs[2], b = hs[3];
      out += '<path fill="' + (i % 2 ? "#1a2f4f" : "#22385c") + '" d="M' + x + ' ' + b + ' L' + x + ' ' + (b - hh) + ' L' + (x + w / 2) + ' ' + (b - hh - 16) + ' L' + (x + w) + ' ' + (b - hh) + ' L' + (x + w) + ' ' + b + 'Z"/>';
      out += '<path stroke="#0b1a30" stroke-width="2" fill="none" d="M' + (x - 2) + ' ' + (b - hh + 1) + ' L' + (x + w / 2) + ' ' + (b - hh - 17) + ' L' + (x + w + 2) + ' ' + (b - hh + 1) + '"/>';
      if (i % 3 !== 2) out += '<rect class="sky-window" style="animation-delay:' + (i * 0.37).toFixed(2) + 's" x="' + (x + w * 0.3) + '" y="' + (b - hh * 0.62) + '" width="7" height="8" rx="1" fill="#f5c93a"/>';
      if (i % 2 === 0) out += '<rect class="sky-window" style="animation-delay:' + (i * 0.61).toFixed(2) + 's" x="' + (x + w * 0.62) + '" y="' + (b - hh * 0.5) + '" width="6" height="7" rx="1" fill="#fbe27a"/>';
    });
    // igreja com a torre fina
    out += '<path fill="#1c3354" d="M700 730 L700 690 L760 690 L760 730Z"/>';
    out += '<path fill="#24406a" d="M714 690 L714 640 L722 640 L730 520 L738 640 L746 640 L746 690Z"/>';
    out += '<rect class="sky-window" x="726" y="664" width="8" height="12" rx="2" fill="#f5c93a"/>';
    return out;
  }

  // ---------- laço principal ----------
  function debounce(fn, ms) { var id; return function () { clearTimeout(id); id = setTimeout(fn, ms); }; }

  function loop() {
    pulseEnergy *= 0.94;
    for (var i = 0; i < instances.length; i++) instances[i].frame();
    requestAnimationFrame(loop);
  }

  function init() {
    var hosts = document.querySelectorAll("[data-sky]");
    for (var i = 0; i < hosts.length; i++) {
      if (hosts[i].__sky) continue;
      hosts[i].__sky = new Sky(hosts[i]);
      instances.push(hosts[i].__sky);
    }
    if (!reduced && instances.length) requestAnimationFrame(loop);
  }

  window.Sky = {
    setEnergy: function (e) { globalEnergy = Math.max(0, Math.min(1, +e || 0)) || 0; },
    pulse: function (amount) { pulseEnergy = Math.min(1, pulseEnergy + (+amount || 0.6)) || 0; },
    init: init
  };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
