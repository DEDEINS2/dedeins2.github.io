/* common.js · navegação, entrada da página e utilidades compartilhadas */
(function () {
  "use strict";

  // marca a página como pronta: dispara as entradas [data-enter] uma única vez
  function ready() {
    requestAnimationFrame(function () {
      requestAnimationFrame(function () { document.documentElement.classList.add("is-ready"); });
    });
  }

  // destaca o link da página atual
  function markCurrent() {
    var here = location.pathname.split("/").pop() || "index.html";
    document.querySelectorAll(".nav-links a").forEach(function (a) {
      if (a.getAttribute("href") === here) a.setAttribute("aria-current", "page");
    });
  }

  // menu do celular
  function menu() {
    var btn = document.querySelector(".nav-toggle");
    var list = document.getElementById("nav-links");
    if (!btn || !list) return;
    function set(open) {
      btn.setAttribute("aria-expanded", String(open));
      btn.setAttribute("aria-label", open ? "Fechar menu" : "Abrir menu");
      list.classList.toggle("is-open", open);
      var nav = btn.closest(".site-nav");
      if (nav) nav.classList.toggle("menu-open", open);
      document.body.style.overflow = open ? "hidden" : "";
      if (open) { var cur = list.querySelector("a"); if (cur) setTimeout(function () { cur.focus({ preventScroll: true }); }, 50); }
    }
    btn.addEventListener("click", function () { set(btn.getAttribute("aria-expanded") !== "true"); });
    list.addEventListener("click", function (e) { if (e.target.closest("a")) set(false); });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && btn.getAttribute("aria-expanded") === "true") { set(false); btn.focus(); }
    });
    // se a tela crescer (girar o celular), fecha o menu
    window.addEventListener("resize", function () { if (window.innerWidth > 860) set(false); });
  }

  // fundo da navegação aparece depois de rolar
  function navScroll() {
    var nav = document.querySelector(".site-nav");
    if (!nav) return;
    var on = function () { nav.classList.toggle("is-scrolled", window.scrollY > 24); };
    on();
    window.addEventListener("scroll", on, { passive: true });
  }

  // dias juntos desde 09/05/2022 (o pedido de namoro)
  window.Neneins = {
    since: new Date(2022, 4, 9),
    daysTogether: function () {
      var now = new Date();
      var a = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
      var b = Date.UTC(2022, 4, 9);
      return Math.floor((a - b) / 86400000);
    },
    // "3 anos e 6 meses" etc.
    timeTogether: function () {
      var s = this.since, n = new Date();
      var months = (n.getFullYear() - s.getFullYear()) * 12 + (n.getMonth() - s.getMonth());
      if (n.getDate() < s.getDate()) months--;
      var y = Math.floor(months / 12), m = months % 12;
      var parts = [];
      if (y) parts.push(y + (y === 1 ? " ano" : " anos"));
      if (m) parts.push(m + (m === 1 ? " mês" : " meses"));
      return parts.join(" e ") || "menos de um mês";
    }
  };

  function init() {
    markCurrent();
    menu();
    navScroll();
    document.querySelectorAll("[data-days]").forEach(function (el) {
      el.textContent = window.Neneins.daysTogether().toLocaleString("pt-BR");
    });
    document.querySelectorAll("[data-time-together]").forEach(function (el) {
      el.textContent = window.Neneins.timeTogether();
    });
    var y = document.querySelectorAll("[data-year]");
    y.forEach(function (el) { el.textContent = new Date().getFullYear(); });
    ready();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
