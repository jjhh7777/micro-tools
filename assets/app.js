/* Micro Tools — shared helpers. No tracking, no dependencies. */
(function () {
  "use strict";

  var MT = (window.MT = window.MT || {});

  /* ---- number formatting ---- */

  MT.money = function (n, currency, digits) {
    if (!isFinite(n)) return "—";
    var d = typeof digits === "number" ? digits : (Math.abs(n) >= 1000 ? 0 : 2);
    try {
      return new Intl.NumberFormat(undefined, {
        style: "currency",
        currency: currency || "USD",
        minimumFractionDigits: d,
        maximumFractionDigits: d
      }).format(n);
    } catch (e) {
      return (currency || "USD") + " " + MT.num(n, d);
    }
  };

  MT.num = function (n, digits) {
    if (!isFinite(n)) return "—";
    var d = typeof digits === "number" ? digits : 0;
    try {
      return new Intl.NumberFormat(undefined, {
        minimumFractionDigits: d,
        maximumFractionDigits: d
      }).format(n);
    } catch (e) {
      return d > 0 ? n.toFixed(d) : String(Math.round(n));
    }
  };

  MT.pct = function (n, digits) {
    if (!isFinite(n)) return "—";
    return MT.num(n, typeof digits === "number" ? digits : 1) + "%";
  };

  MT.numFrom = function (el, fallback) {
    if (!el) return fallback;
    var v = parseFloat(String(el.value).replace(/,/g, ""));
    return isFinite(v) ? v : fallback;
  };

  /* ---- clipboard ---- */

  MT.copy = function (text, statusEl, message) {
    var done = function (ok) {
      if (!statusEl) return;
      statusEl.textContent = ok ? (message || "Copied") : "Press Ctrl/Cmd+C to copy";
      statusEl.hidden = false;
      clearTimeout(statusEl._t);
      statusEl._t = setTimeout(function () { statusEl.hidden = true; }, 2200);
    };

    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(function () { done(true); }, function () { done(false); });
      return;
    }
    var ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.top = "-1000px";
    document.body.appendChild(ta);
    ta.select();
    var ok = false;
    try { ok = document.execCommand("copy"); } catch (e) { ok = false; }
    document.body.removeChild(ta);
    done(ok);
  };

  /* ---- misc ---- */

  MT.share = function (title, text, statusEl) {
    var url = location.href;
    if (navigator.share) {
      navigator.share({ title: title, text: text, url: url }).catch(function () {});
      return;
    }
    MT.copy(url, statusEl, "Link copied");
  };

  MT.debounce = function (fn, ms) {
    var t;
    return function () {
      var args = arguments, self = this;
      clearTimeout(t);
      t = setTimeout(function () { fn.apply(self, args); }, ms || 150);
    };
  };

  document.addEventListener("DOMContentLoaded", function () {
    document.querySelectorAll("[data-year]").forEach(function (el) {
      el.textContent = String(new Date().getFullYear());
    });
  });
})();
