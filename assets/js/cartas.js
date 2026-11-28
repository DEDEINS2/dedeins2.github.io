/* ==========================================================
   cartas.js · envelopes que abrem
   ----------------------------------------------------------
   Cada <article class="carta"> do projetos.html ganha um
   envelope (copiado do <template id="envelope-modelo">).
   Clicar no envelope rompe o selo, abre a aba e a carta sai
   do envelope e se desdobra. Sem JS, as cartas aparecem
   abertas e legíveis normalmente.
   Links:  projetos.html#aberta        abre a primeira carta
           projetos.html#<id-da-carta> abre aquela carta
   ========================================================== */
(function () {
  "use strict";

  var tplEnvelope = document.getElementById("envelope-modelo");
  var tplDobrar = document.getElementById("dobrar-modelo");
  var cartas = Array.prototype.slice.call(document.querySelectorAll(".carta"));
  if (!tplEnvelope || !cartas.length) return;

  var reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var MESES = ["JAN", "FEV", "MAR", "ABR", "MAI", "JUN", "JUL", "AGO", "SET", "OUT", "NOV", "DEZ"];
  var NAV_H = 76;

  // ---------- rolagem animada (sem plugin) ----------
  var scrollTween = null;
  function stopScroll() { if (scrollTween) { scrollTween.kill(); scrollTween = null; } }
  ["wheel", "touchstart"].forEach(function (ev) { window.addEventListener(ev, stopScroll, { passive: true }); });

  function scrollToY(y, duration, delay) {
    stopScroll();
    y = Math.max(0, Math.min(y, document.documentElement.scrollHeight - window.innerHeight));
    if (!window.gsap || reduced || !duration) {
      window.scrollTo({ top: y, behavior: "instant" });
      return;
    }
    var p = { y: window.scrollY };
    if (Math.abs(p.y - y) < 4) return;
    scrollTween = gsap.to(p, {
      y: y, duration: duration, delay: delay || 0, ease: "power2.inOut",
      onUpdate: function () { window.scrollTo({ top: p.y, behavior: "instant" }); },
      onComplete: function () { scrollTween = null; }
    });
  }

  // onde a página deve parar: a aba aberta logo abaixo do menu
  function alvoEnvelope(c) {
    var corpo = c.corpo.getBoundingClientRect();
    var aba = c.aba.offsetHeight;
    return window.scrollY + corpo.top - aba - NAV_H - 8;
  }

  function montar(carta, i) {
    var papel = carta.querySelector(".carta__papel");
    if (!papel) return null;
    var titulo = papel.querySelector(".carta__titulo");
    if (!carta.id) carta.id = "carta-" + (i + 1);
    papel.id = papel.id || carta.id + "-papel";

    var frag = tplEnvelope.content.cloneNode(true);
    var btn = frag.querySelector(".envelope");
    var tituloTxt = titulo ? titulo.textContent.trim() : "Carta";
    btn.setAttribute("aria-controls", papel.id);
    frag.querySelector(".envelope__titulo").textContent = tituloTxt;

    // carimbo do correio com a data (DD/MM/AAAA)
    var data = (carta.getAttribute("data-data") || "").trim();
    var d = data.split("/");
    var carimbo = frag.querySelector(".envelope__carimbo");
    if (d.length === 3 && MESES[+d[1] - 1]) {
      var alvo = frag.querySelector(".envelope__carimbo-data");
      [d[0], MESES[+d[1] - 1], d[2]].forEach(function (t, k) {
        if (k) alvo.appendChild(document.createElement("br"));
        alvo.appendChild(document.createTextNode(t));
      });
    } else if (carimbo) {
      carimbo.parentNode.removeChild(carimbo);
    }

    var acao = frag.querySelector(".envelope__acao");
    var nome = "“" + tituloTxt + "”" + (data ? ", de " + data : "");
    acao.textContent = "Abrir a carta " + nome;

    carta.insertBefore(frag, papel);

    // camada dos vincos (some quando o papel se desdobra) + botão de dobrar
    var dobras = document.createElement("span");
    dobras.className = "carta__dobras";
    dobras.setAttribute("aria-hidden", "true");
    papel.insertBefore(dobras, papel.firstChild);
    if (tplDobrar) papel.appendChild(tplDobrar.content.cloneNode(true));
    if (titulo) titulo.setAttribute("tabindex", "-1");
    papel.setAttribute("role", "region");
    if (titulo) {
      titulo.id = titulo.id || carta.id + "-titulo";
      papel.setAttribute("aria-labelledby", titulo.id);
    }

    var c = {
      carta: carta,
      papel: papel,
      titulo: titulo,
      btn: carta.querySelector(".envelope"),
      corpo: carta.querySelector(".envelope__corpo"),
      aba: carta.querySelector(".envelope__aba"),
      sombra: carta.querySelector(".envelope__sombra-aba"),
      espiada: carta.querySelector(".envelope__espiada"),
      selo: carta.querySelectorAll(".selo-metade"),
      dobras: dobras,
      itens: [titulo].concat(
        Array.prototype.slice.call(papel.querySelectorAll(".carta__texto > *")),
        [papel.querySelector(".carta__assinatura"), papel.querySelector(".carta__ps"), papel.querySelector(".carta__dobrar")]
      ).filter(Boolean),
      aberta: false,
      tl: null,
      nome: nome
    };

    c.btn.addEventListener("click", function () { c.aberta ? fechar(c) : abrir(c); });
    var dobrar = papel.querySelector(".carta__dobrar");
    if (dobrar) dobrar.addEventListener("click", function () { fechar(c); });
    return c;
  }

  function marcar(c, aberta) {
    c.aberta = aberta;
    c.btn.setAttribute("aria-expanded", String(aberta));
    c.btn.querySelector(".envelope__acao").textContent = (aberta ? "Fechar a carta " : "Abrir a carta ") + c.nome;
    try {
      if (aberta) history.replaceState(null, "", "#" + c.carta.id);
      else if (location.hash) history.replaceState(null, "", location.pathname + location.search);
    } catch (e) { /* file:// em alguns navegadores */ }
  }

  function focar(el) { if (el) try { el.focus({ preventScroll: true }); } catch (e) { el.focus(); } }

  // ---------- abrir ----------
  function abrir(c, opts) {
    opts = opts || {};
    if (c.aberta) return;

    // estava fechando? só volta a abrir de onde parou
    if (c.tl && c.tl.reversed()) {
      marcar(c, true);
      c.carta.classList.add("is-animating");
      c.tl.timeScale(1).play();
      return;
    }
    marcar(c, true);

    if (!window.gsap || reduced) {
      c.carta.classList.add("is-shown", "is-open");
      if (!opts.semRolar) scrollToY(alvoEnvelope(c), 0);
      focar(c.titulo);
      return;
    }

    var hover = c.btn.matches(":hover");
    var antes = c.espiada.getBoundingClientRect();
    c.carta.classList.add("is-shown", "is-animating");

    // FLIP: o papel de verdade começa exatamente onde está a pontinha da carta
    var R = c.papel.getBoundingClientRect();
    var subida = antes.height * 0.58;
    var P = { left: antes.left, top: antes.top - subida, width: antes.width, height: antes.height };

    gsap.set(c.aba, { zIndex: 3 });
    var tl = gsap.timeline({
      defaults: { ease: "power3.out" },
      onComplete: function () {
        c.carta.classList.remove("is-animating");
        focar(c.titulo);
      },
      onReverseComplete: function () {
        c.carta.classList.remove("is-shown", "is-open", "is-animating");
        gsap.set([c.aba, c.sombra, c.espiada, c.papel, c.dobras].concat(Array.prototype.slice.call(c.selo), c.itens), { clearProps: "all" });
        tl.kill();
        c.tl = null;
      }
    });
    c.tl = tl;

    // 1. o selo de cera afunda e racha em duas metades
    tl.fromTo(c.selo, { scale: 1, x: 0, y: 0, rotation: 0, opacity: 1 },
      { scale: 0.9, duration: 0.14, ease: "power2.in", transformOrigin: "50% 50%" }, 0)
      .to(c.selo[0], { xPercent: -24, y: 34, rotation: -24, scale: 0.94, duration: 0.85, ease: "power2.out" }, 0.14)
      .to(c.selo[1], { xPercent: 24, y: 40, rotation: 20, scale: 0.94, duration: 0.85, ease: "power2.out" }, 0.14)
      .to(c.selo, { opacity: 0, duration: 0.4, ease: "power1.in" }, 0.5);

    // 2. a aba gira para trás e mostra o forro estrelado
    tl.fromTo(c.aba, { rotationX: hover ? 9 : 0 }, { rotationX: 180, duration: 0.95, ease: "power2.inOut" }, 0.2)
      .fromTo(c.sombra, { opacity: 0.22 }, { opacity: 0, duration: 0.4, ease: "none" }, 0.2)
      .set(c.aba, { zIndex: 0 }, 0.62);

    // 3. a carta sobe de dentro do envelope
    tl.fromTo(c.espiada, { y: 0, yPercent: 0, opacity: 1 }, { yPercent: -58, duration: 0.75 }, 0.82);

    // 4. troca pela carta de verdade, que desce e se desdobra na frente do envelope
    var T = 1.5;
    tl.fromTo(c.papel, {
      x: P.left - R.left, y: P.top - R.top,
      scaleX: P.width / R.width, scaleY: P.height / R.height,
      rotation: -1.5, transformOrigin: "0 0", opacity: 0
    }, {
      x: 0, y: 0, scaleX: 1, scaleY: 1, rotation: 0, duration: 1.15, ease: "expo.inOut"
    }, T)
      .to(c.papel, { opacity: 1, duration: 0.12, ease: "none" }, T)
      .to(c.espiada, { opacity: 0, duration: 0.2, ease: "none" }, T + 0.06)
      .fromTo(c.dobras, { opacity: 1 }, { opacity: 0, duration: 0.7, ease: "power1.inOut" }, T + 0.75);

    // 5. as palavras aparecem, uma linha de cada vez
    tl.fromTo(c.itens, { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.7, stagger: 0.06 }, T + 0.95);

    if (!opts.semRolar) scrollToY(alvoEnvelope(c), 1.2, T - 0.1);
  }

  // ---------- fechar ----------
  function fechar(c) {
    if (!c.aberta) return;
    marcar(c, false);
    focar(c.btn);

    if (!c.tl) {
      c.carta.classList.remove("is-shown", "is-open", "is-animating");
      scrollToY(alvoEnvelope(c), 0);
      return;
    }
    c.carta.classList.add("is-animating");
    scrollToY(alvoEnvelope(c), 1.1);
    c.tl.timeScale(2.2).reverse();
  }

  var lista = cartas.map(montar).filter(Boolean);

  document.addEventListener("keydown", function (e) {
    if (e.key !== "Escape") return;
    var dentro = lista.filter(function (c) { return c.aberta && c.carta.contains(document.activeElement); })[0];
    if (dentro) fechar(dentro);
  });

  // abrir pelo link: #aberta (primeira carta) ou #id-da-carta
  function peloLink() {
    var h = decodeURIComponent((location.hash || "").slice(1));
    if (!h) return;
    var alvo = h === "aberta" ? lista[0] : lista.filter(function (c) { return c.carta.id === h; })[0];
    if (!alvo || alvo.aberta) return;
    if (reduced || !window.gsap) { abrir(alvo); return; }
    setTimeout(function () { abrir(alvo); }, 700);
  }
  if (document.readyState === "complete") peloLink();
  else window.addEventListener("load", peloLink);
  window.addEventListener("hashchange", peloLink);
})();
