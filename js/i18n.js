/* ==========================================================================
   Kannada ⇄ English language toggle
   - Records every Kannada text/attribute on load (original kept).
   - Switching to English swaps in I18N_DICT translations; switching back
     restores the originals exactly.
   - Choice saved in localStorage.
   ========================================================================== */
(function () {
  "use strict";

  var KN = /[\u0C80-\u0CFF]/;
  var records = [];
  var origMap = {};
  var lang = "kn";

  function norm(s) {
    return String(s).replace(/\s+/g, " ").trim();
  }

  /* Kannada original for a string that may already be swapped to English */
  var revMap = null;
  function buildRev() {
    revMap = {};
    var d = window.I18N_DICT;
    if (d) {
      for (var k in d) {
        if (Object.prototype.hasOwnProperty.call(d, k)) revMap[norm(d[k])] = k;
      }
    }
  }
  window.I18N_ORIG = function (s) {
    var k = norm(s);
    if (Object.prototype.hasOwnProperty.call(origMap, k)) return origMap[k];
    // reverse lookup: English → Kannada (page loaded while already in English)
    if (!revMap) buildRev();
    if (Object.prototype.hasOwnProperty.call(revMap, k)) return revMap[k];
    return s;
  };

  function lookup(key) {
    var d = window.I18N_DICT;
    if (!d) return null;
    var k = norm(key);
    return Object.prototype.hasOwnProperty.call(d, k) ? d[k] : null;
  }

  function collect() {
    records.length = 0;

    // <title>
    if (KN.test(document.title)) {
      records.push({ kind: "title", orig: document.title });
      origMap[norm(document.title)] = document.title;
    }

    // text nodes
    var walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, null);
    var n;
    while ((n = walker.nextNode())) {
      var p = n.parentElement;
      if (!p) continue;
      var tag = p.tagName;
      if (tag === "SCRIPT" || tag === "STYLE" || tag === "TITLE") continue;
      if (p.closest("[data-no-lang]")) continue;
      if (KN.test(n.nodeValue)) {
        records.push({ kind: "text", node: n, orig: n.nodeValue });
        origMap[norm(n.nodeValue)] = n.nodeValue;
      }
    }

    // attributes
    var els = document.querySelectorAll("[alt],[title],[aria-label],[content]");
    for (var i = 0; i < els.length; i++) {
      var el = els[i];
      if (el.tagName === "SCRIPT" || el.closest("[data-no-lang]")) continue;
      var attrs = ["alt", "title", "aria-label", "content"];
      for (var j = 0; j < attrs.length; j++) {
        var v = el.getAttribute(attrs[j]);
        if (v && KN.test(v)) {
          records.push({ kind: "attr", node: el, attr: attrs[j], orig: v });
          origMap[norm(v)] = v;
        }
      }
    }
  }

  function swapped(orig, useEn) {
    if (!useEn) return orig;
    var t = lookup(orig);
    return t !== null ? t : orig;
  }

  function apply(next) {
    lang = next;
    var en = lang === "en";

    for (var i = 0; i < records.length; i++) {
      var r = records[i];
      if (r.kind === "title") {
        document.title = swapped(r.orig, en);
      } else if (r.kind === "text") {
        var lead = (r.orig.match(/^\s*/) || [""])[0];
        var trail = (r.orig.match(/\s*$/) || [""])[0];
        var val = swapped(r.orig.trim(), en);
        r.node.nodeValue = lead + val + trail;
      } else {
        r.node.setAttribute(r.attr, swapped(r.orig, en));
      }
    }

    document.documentElement.lang = en ? "en" : "kn";
    paintToggle();
    try { localStorage.setItem("templeLang", lang); } catch (e) {}
    document.dispatchEvent(new CustomEvent("temple-langchange", { detail: { lang: lang } }));
  }

  function paintToggle() {
    var btn = document.getElementById("langToggle");
    if (!btn) return;
    var spans = btn.querySelectorAll("[data-lang]");
    for (var i = 0; i < spans.length; i++) {
      var on = spans[i].getAttribute("data-lang") === lang;
      spans[i].classList.toggle("is-active", on);
      spans[i].setAttribute("aria-pressed", on ? "true" : "false");
    }
  }

  function init() {
    collect();
    var saved = null;
    try { saved = localStorage.getItem("templeLang"); } catch (e) {}
    if (saved === "en") apply("en");
    else paintToggle();

    var btn = document.getElementById("langToggle");
    if (btn) {
      btn.addEventListener("click", function () {
        apply(lang === "en" ? "kn" : "en");
      });
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
