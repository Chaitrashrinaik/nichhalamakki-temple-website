/* ==========================================================================
   Seva cart + dynamic-language helper
   - TempleLang.t(kn, en): bilingual strings for JS-rendered content
   - TempleCart: localStorage-backed cart
   - Injects "Add to cart" buttons into seva list rows
   - Paints the header cart badge
   ========================================================================== */
(function () {
  "use strict";

  /* ---------- dynamic i18n helper ---------- */
  function lang() {
    return document.documentElement.lang === "en" ? "en" : "kn";
  }
  function t(kn, en) {
    return lang() === "en" ? en : kn;
  }
  /* translate a stored Kannada string (e.g. seva names) when in English */
  function tr(s) {
    if (lang() === "en") {
      var d = window.I18N_DICT;
      var k = String(s == null ? "" : s).replace(/\s+/g, " ").trim();
      if (d && Object.prototype.hasOwnProperty.call(d, k)) return d[k];
    }
    return s;
  }
  /* canonical Kannada original of a (possibly swapped) string */
  function kn(s) {
    return window.I18N_ORIG ? window.I18N_ORIG(s) : s;
  }
  window.TempleLang = { t: t, lang: lang, tr: tr, kn: kn };

  /* ---------- cart store ---------- */
  var KEY = "templeCart";

  function read() {
    try {
      var v = JSON.parse(localStorage.getItem(KEY));
      return Array.isArray(v) ? v : [];
    } catch (e) { return []; }
  }
  function write(items) {
    try { localStorage.setItem(KEY, JSON.stringify(items)); } catch (e) {}
    paint();
    document.dispatchEvent(new CustomEvent("temple-cartchange", { detail: { count: count() } }));
  }
  function slug(name, sub) {
    return (name + "|" + (sub || "")).toLowerCase();
  }
  function add(item) {
    var items = read(), id = slug(item.name, item.sub), i;
    for (i = 0; i < items.length; i++) {
      if (items[i].id === id) { items[i].qty++; write(items); return; }
    }
    items.push({ id: id, name: item.name, sub: item.sub || "", price: item.price, qty: 1 });
    write(items);
  }
  function setQty(id, q) {
    var items = read();
    for (var i = 0; i < items.length; i++) {
      if (items[i].id === id) {
        if (q <= 0) items.splice(i, 1);
        else items[i].qty = Math.min(q, 99);
        break;
      }
    }
    write(items);
  }
  function remove(id) {
    write(read().filter(function (i) { return i.id !== id; }));
  }
  function clear() { write([]); }
  function count() {
    return read().reduce(function (n, i) { return n + i.qty; }, 0);
  }
  function total() {
    return read().reduce(function (n, i) { return n + i.qty * i.price; }, 0);
  }

  window.TempleCart = {
    items: read, add: add, setQty: setQty, remove: remove,
    clear: clear, count: count, total: total, slug: slug
  };

  /* ---------- header badge ---------- */
  function paint() {
    var el = document.getElementById("cartCount");
    if (!el) return;
    var n = count();
    el.textContent = n > 99 ? "99+" : String(n);
    el.hidden = n === 0;
    var link = document.getElementById("headerCart");
    if (link) link.classList.toggle("has-items", n > 0);
  }

  /* ---------- add-to-cart buttons ---------- */
  function parsePrice(txt) {
    var m = /₹\s*([\d,]+)/.exec(txt || "");
    return m ? parseInt(m[1].replace(/,/g, ""), 10) : 0;
  }
  function inCart(id) {
    return read().some(function (i) { return i.id === id; });
  }
  function syncBtn(btn) {
    var on = inCart(btn.getAttribute("data-item"));
    btn.classList.toggle("in-cart", on);
    btn.textContent = on ? t("ಕಾರ್ಟ್‌ನಲ್ಲಿ ✓", "In cart ✓") : t("ಕಾರ್ಟ್‌ಗೆ ಸೇರಿಸಿ", "Add to cart");
  }
  function makeBtn(name, sub, price) {
    var id = slug(name, sub);
    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "cart-add";
    btn.setAttribute("data-item", id);
    btn.addEventListener("click", function () {
      if (inCart(id)) {
        location.href = "booking.html";
        return;
      }
      add({ name: name, sub: sub, price: price });
    });
    syncBtn(btn);
    return btn;
  }
  function inject() {
    document.querySelectorAll(".seva-item").forEach(function (row) {
      if (row.querySelector(".cart-add")) return;
      var amount = row.querySelector(".amount");
      if (!amount || amount.classList.contains("on-request")) return;
      var price = parsePrice(amount.textContent);
      if (!price) return;
      var nameEl = row.querySelector(".name");
      if (!nameEl) return;
      row.classList.add("has-cart");
      var nameNode = nameEl.childNodes[0];
      var name = kn((nameNode ? nameNode.textContent : nameEl.textContent).trim());
      var small = nameEl.querySelector("small");
      var sub = small ? kn(small.textContent.trim()) : "";
      row.appendChild(makeBtn(name, sub, price));
    });

    document.querySelectorAll(".seva-feature").forEach(function (card) {
      if (card.querySelector(".cart-add")) return;
      var priceEl = card.querySelector(".price");
      var h3 = card.querySelector("h3");
      if (!priceEl || !h3) return;
      var price = parsePrice(priceEl.textContent);
      if (!price) return;
      var name = kn(h3.textContent.trim());
      priceEl.insertAdjacentElement("afterend", makeBtn(name, "", price));
    });
  }
  function resync() {
    document.querySelectorAll(".cart-add").forEach(syncBtn);
  }

  document.addEventListener("temple-langchange", resync);
  document.addEventListener("temple-cartchange", resync);

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", function () { inject(); paint(); });
  } else {
    inject(); paint();
  }
})();
