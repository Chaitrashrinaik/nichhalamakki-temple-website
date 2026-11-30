/* ==========================================================================
   ದೇವಸ್ಥಾನ ಆಡಳಿತ ಪ್ಯಾನಲ್ — login, bookings, enquiries, book for others
   Talks to server.js API (shared SQLite database).
   ========================================================================== */
(function () {
  "use strict";

  var app = document.getElementById("adminApp");
  if (!app) return;

  /* ----------------------------- language -------------------------------- */
  function getLang() {
    try { return localStorage.getItem("templeLang") === "en" ? "en" : "kn"; }
    catch (e) { return "kn"; }
  }
  function t(kn, en) { return getLang() === "en" ? en : kn; }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function money(n) { return "₹" + Number(n || 0).toLocaleString("en-IN"); }
  function when(iso) {
    var d = new Date(iso);
    if (isNaN(d.getTime())) return String(iso || "");
    var p = function (n) { return (n < 10 ? "0" : "") + n; };
    return p(d.getDate()) + "-" + p(d.getMonth() + 1) + "-" + d.getFullYear() + " " +
      p(d.getHours()) + ":" + p(d.getMinutes());
  }
  function today() {
    var d = new Date(), p = function (n) { return (n < 10 ? "0" : "") + n; };
    return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate());
  }

  /* ------------------------------ state ---------------------------------- */
  var state = {
    user: null,
    view: "bookings",
    bookings: [],
    enquiries: [],
    q: "",
    status: "all",
    detail: null,
    newItems: [],
    loadError: false
  };

  function api(path, opts) {
    opts = opts || {};
    opts.headers = Object.assign({ "Content-Type": "application/json" }, opts.headers || {});
    opts.credentials = "same-origin";
    return fetch(path, opts).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) {
        return { status: r.status, body: j };
      });
    });
  }

  function loadAll() {
    return Promise.all([api("/api/bookings"), api("/api/enquiries")]).then(function (rs) {
      if (rs[0].status === 401 || rs[1].status === 401) { state.user = null; render(); return; }
      state.bookings = (rs[0].body.bookings || []);
      state.enquiries = (rs[1].body.enquiries || []);
      state.loadError = false;
      render();
    }).catch(function () {
      state.loadError = true;
      render();
    });
  }

  /* ----------------------------- rendering -------------------------------- */
  function render() {
    document.documentElement.lang = getLang();
    if (!state.user) return renderLogin();
    var unread = state.enquiries.filter(function (e) { return !e.read; }).length;
    var pending = state.bookings.filter(function (b) { return b.status === "pending"; }).length;

    app.innerHTML =
      '<header class="ad-top">' +
        '<div class="ad-brand"><span class="ad-om" aria-hidden="true">ॐ</span>' +
          "<span>" + t("ದೇವಸ್ಥಾನ ಆಡಳಿತ", "Temple Admin") +
            "<small>" + t("ನಿಚ್ಚಲಮಕ್ಕಿ ಶ್ರೀ ತಿರುಮಲ ವೆಂಕಟರಮಣ ದೇವಸ್ಥಾನ", "Nichchalamakki Sri Tirumala Venkataramana Temple") + "</small></span>" +
        "</div>" +
        '<nav class="ad-nav">' +
          navBtn("bookings", t("ಬುಕಿಂಗ್‌ಗಳು", "Bookings"), state.bookings.length) +
          navBtn("enquiries", t("ವಿಚಾರಣೆಗಳು", "Enquiries"), unread) +
          navBtn("new", t("ಹೊಸ ಬುಕಿಂಗ್", "New booking"), 0) +
          navBtn("password", t("ಪಾಸ್‌ವರ್ಡ್", "Password"), 0) +
        "</nav>" +
        '<div class="ad-right">' +
          '<span class="ad-user">👤 ' + esc(state.user.username) + (pending ? " · ⏳" + pending : "") + "</span>" +
          '<button class="ad-btn ghost" type="button" data-act="lang">' +
            (getLang() === "en" ? "ಕನ್ನಡ" : "ENGLISH") + "</button>" +
          '<button class="ad-btn ghost" type="button" data-act="logout">' + t("ಲಾಗ್ ಔಟ್", "Logout") + "</button>" +
        "</div>" +
      "</header>" +
      '<main class="ad-main" id="adMain"></main>';

    renderView();
  }
  function navBtn(view, label, badge) {
    return '<button type="button" data-act="nav" data-view="' + view + '"' +
      (state.view === view ? ' class="on"' : "") + ">" + esc(label) +
      (badge ? '<span class="ad-badge">' + badge + "</span>" : "") + "</button>";
  }

  function renderView() {
    var main = document.getElementById("adMain");
    if (!main) return;
    if (state.view === "bookings") main.innerHTML = bookingsView();
    else if (state.view === "enquiries") main.innerHTML = enquiriesView();
    else if (state.view === "new") main.innerHTML = newBookingView();
    else main.innerHTML = passwordView();
  }

  /* ----------------------------- login view ------------------------------- */
  function renderLogin() {
    app.innerHTML =
      '<div class="ad-login"><div class="ad-login-card">' +
        '<div class="ad-om" aria-hidden="true">ॐ</div>' +
        "<h1>" + t("ದೇವಸ್ಥಾನ ಆಡಳಿತ", "Temple Admin") + "</h1>" +
        '<p class="ad-sub">' + t("ಬುಕಿಂಗ್ ಮತ್ತು ವಿಚಾರಣೆ ನೋಡಲು ಲಾಗಿನ್ ಮಾಡಿ", "Log in to view bookings and enquiries") + "</p>" +
        '<form id="loginForm">' +
          '<div><label for="lgUser">' + t("ಬಳಕೆದಾರ ಹೆಸರು", "Username") + "</label>" +
          '<input class="ad-input" id="lgUser" type="text" autocomplete="username" required></div>' +
          '<div><label for="lgPass">' + t("ಪಾಸ್‌ವರ್ಡ್", "Password") + "</label>" +
          '<input class="ad-input" id="lgPass" type="password" autocomplete="current-password" required></div>' +
          '<p class="ad-err" id="lgErr" hidden></p>' +
          '<button class="ad-btn primary ad-full" id="lgBtn" type="submit">' + t("ಲಾಗಿನ್", "Log in") + "</button>" +
        "</form>" +
        '<div class="ad-langrow"><button type="button" data-act="lang">' +
          (getLang() === "en" ? "ಕನ್ನಡ" : "ENGLISH") + "</button></div>" +
      "</div></div>";
    var u = document.getElementById("lgUser");
    if (u) u.focus();
  }

  /* --------------------------- bookings view ------------------------------ */
  function stats() {
    var pending = state.bookings.filter(function (b) { return b.status === "pending"; }).length;
    var verified = state.bookings.filter(function (b) { return b.status === "verified"; }).length;
    var amount = state.bookings.reduce(function (n, b) {
      return n + (b.status === "cancelled" ? 0 : b.total || 0);
    }, 0);
    var unread = state.enquiries.filter(function (e) { return !e.read; }).length;
    return '<div class="ad-stats">' +
      statCard(t("ಒಟ್ಟು ಬುಕಿಂಗ್", "Total bookings"), state.bookings.length) +
      statCard(t("ಪರಿಶೀಲನೆಯಲ್ಲಿ", "Pending verification"), pending, true) +
      statCard(t("ದೃಢೀಕೃತ", "Verified"), verified) +
      statCard(t("ಒಟ್ಟು ಮೊತ್ತ", "Total amount"), money(amount)) +
      statCard(t("ಹೊಸ ವಿಚಾರಣೆ", "New enquiries"), unread, true) +
      "</div>";
  }
  function statCard(label, value, alert) {
    return '<div class="ad-stat' + (alert ? " alert" : "") + '"><span>' + esc(label) + "</span><strong>" +
      esc(String(value)) + "</strong></div>";
  }

  function filtered() {
    var q = state.q.toLowerCase().trim();
    var st = state.status;
    return state.bookings.filter(function (b) {
      if (st !== "all" && b.status !== st) return false;
      if (!q) return true;
      var hay = (b.ref + " " + b.details.name + " " + b.details.mobile + " " + (b.txn || "")).toLowerCase();
      return hay.indexOf(q) > -1;
    });
  }

  function bookingsView() {
    return '<h2 class="ad-h1">' + t("ಬುಕಿಂಗ್‌ಗಳು", "Bookings") + "</h2>" +
      '<p class="ad-lead">' + t("ಭಕ್ತರು ಆನ್‌ಲೈನ್‌ನಲ್ಲಿ ಮತ್ತು ನೀವು ಆಡಳಿತದ ಮೂಲಕ ಮಾಡಿದ ಎಲ್ಲಾ ಬುಕಿಂಗ್‌ಗಳು — ಇಲ್ಲಿ ಪರಿಶೀಲಿಸಿ, ಸ್ಥಿತಿ ಬದಲಾಯಿಸಿ.",
        "All bookings made by devotees online and by you through the admin panel — verify and update their status here.") +
      (state.loadError ? '<p class="ad-err">' + t("ಸರ್ವರ್‌ನಿಂದ ಡೇಟಾ ತರಲಾಗಲಿಲ್ಲ — ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.", "Could not fetch data from the server — try again.") + "</p>" : "") +
      stats() +
      '<div class="ad-toolbar">' +
        '<input class="ad-input" id="bkSearch" type="search" placeholder="' +
          t("ಹೆಸರು, ಮೊಬೈಲ್, ಉಲ್ಲೇಖ ಹುಡುಕಿ…", "Search name, mobile, reference…") + '" value="' + esc(state.q) + '">' +
        '<select class="ad-input" id="bkStatus">' +
          opt("all", t("ಎಲ್ಲಾ ಸ್ಥಿತಿ", "All statuses"), state.status) +
          opt("pending", t("ಪರಿಶೀಲನೆಯಲ್ಲಿ", "Pending"), state.status) +
          opt("verified", t("ದೃಢೀಕೃತ", "Verified"), state.status) +
          opt("cancelled", t("ರದ್ದು", "Cancelled"), state.status) +
        "</select>" +
        '<button class="ad-btn" type="button" data-act="refresh">⟳ ' + t("ರಿಫ್ರೆಶ್", "Refresh") + "</button>" +
        '<span class="ad-summary" id="bkSummary"></span>' +
      "</div>" +
      '<div class="ad-card"><div class="ad-tablewrap"><table class="ad-table"><thead><tr>' +
        "<th>" + t("ಉಲ್ಲೇಖ / ದಿನಾಂಕ", "Reference / Date") + "</th>" +
        "<th>" + t("ಭಕ್ತ", "Devotee") + "</th>" +
        "<th>" + t("ಸೇವೆಗಳು", "Sevas") + "</th>" +
        "<th>" + t("ಮೊತ್ತ", "Amount") + "</th>" +
        "<th>UTR</th>" +
        "<th>" + t("ಸ್ಥಿತಿ", "Status") + "</th>" +
        "<th>" + t("ಮೂಲ", "Source") + "</th>" +
        "<th></th>" +
      '</tr></thead><tbody id="bkTbody"></tbody></table></div></div>';
  }
  function opt(v, label, cur) {
    return '<option value="' + v + '"' + (cur === v ? " selected" : "") + ">" + esc(label) + "</option>";
  }

  function statusSel(b) {
    return '<select class="ad-status ' + b.status + '" data-act="status" data-id="' + b.id + '">' +
      opt("pending", t("ಪರಿಶೀಲನೆಯಲ್ಲಿ", "Pending"), b.status) +
      opt("verified", t("ದೃಢೀಕೃತ", "Verified"), b.status) +
      opt("cancelled", t("ರದ್ದು", "Cancelled"), b.status) +
      "</select>";
  }

  function itemsSummary(b) {
    return b.items.map(function (i) {
      return esc(i.name) + (i.qty > 1 ? " ×" + i.qty : "");
    }).join(", ");
  }

  function detailHtml(b) {
    var d = b.details;
    var cell = function (label, val) {
      return '<div class="ad-cell"><span>' + esc(label) + "</span><strong>" + esc(val || "—") + "</strong></div>";
    };
    var h = '<tr class="ad-detail"><td colspan="8">' +
      '<div class="ad-detail-grid">' +
        cell(t("ಹೆಸರು", "Name"), d.name) +
        cell(t("ಮೊಬೈಲ್", "Mobile"), d.mobile) +
        cell(t("ಗೋತ್ರ", "Gotra"), d.gotra) +
        cell(t("ನಕ್ಷತ್ರ", "Nakshatra"), d.nakshatra) +
        cell(t("ಸೇವಾ ದಿನಾಂಕ", "Seva date"), d.date) +
        cell("UTR", b.txn) +
        (d.address ? cell(t("ವಿಳಾಸ", "Address"), d.address) : "") +
        (d.notes ? cell(t("ಗಮನಿಸೆ", "Notes"), d.notes) : "") +
        cell(t("ಸೇರಿಸಿದ ದಿನಾಂಕ", "Added on"), when(b.created_at)) +
      "</div>" +
      '<div class="ad-tablewrap"><table class="ad-items-table"><thead><tr>' +
        "<th>" + t("ಸೇವೆ", "Seva") + "</th><th>" + t("ಪ್ರಮಾಣ", "Qty") + "</th><th>" + t("ದರ", "Rate") +
        "</th><th>" + t("ಮೊತ್ತ", "Amount") + "</th></tr></thead><tbody>" +
      b.items.map(function (i) {
        return "<tr><td>" + esc(i.name) + (i.sub ? "<br><small>" + esc(i.sub) + "</small>" : "") +
          "</td><td>" + i.qty + "</td><td>" + money(i.price) + "</td><td>" + money(i.price * i.qty) + "</td></tr>";
      }).join("") +
      '</tbody><tfoot><tr><td colspan="3">' + t("ಒಟ್ಟು", "Total") + "</td><td>" + money(b.total) + "</td></tr></tfoot></table></div>" +
      '<div class="ad-note">' +
        '<input class="ad-input" id="note-' + b.id + '" type="text" placeholder="' +
          t("ಆಡಳಿತ ಟಿಪ್ಪಣಿ (ಐಚ್ಛಿಕ)", "Admin note (optional)") + '" value="' + esc(b.admin_note || "") + '">' +
        '<button class="ad-btn" type="button" data-act="savenote" data-id="' + b.id + '">' + t("ಉಳಿಸಿ", "Save note") + "</button>" +
        '<a class="ad-btn green" target="_blank" rel="noopener" href="https://wa.me/91' + esc(b.details.mobile) +
          "?text=" + encodeURIComponent(t("ನಮಸ್ತೆ ", "Hello ") + (d.name || "") + ", " +
            t("ನಿಮ್ಮ ಬುಕಿಂಗ್ ಉಲ್ಲೇಖ: ", "your booking reference: ") + b.ref) + '">' +
          "💬 " + t("WhatsApp", "WhatsApp") + "</a>" +
      "</div>" +
      "</td></tr>";
    return h;
  }

  function bookRows() {
    var list = filtered();
    document.getElementById("bkSummary").textContent = list.length + " " +
      t("ಬುಕಿಂಗ್", "booking") + (list.length === 1 ? "" : t("‌ಗಳು", "s")) + " · " +
      money(list.reduce(function (n, b) { return n + (b.status === "cancelled" ? 0 : b.total); }, 0));
    if (!list.length) {
      document.getElementById("bkTbody").innerHTML =
        '<tr><td colspan="8"><div class="ad-empty"><span class="big">📭</span>' +
        t("ಬುಕಿಂಗ್‌ಗಳು ಕಂಡುಬಂದಿಲ್ಲ", "No bookings found") + "</div></td></tr>";
      return;
    }
    document.getElementById("bkTbody").innerHTML = list.map(function (b) {
      var h = "<tr>" +
        '<td><span class="ad-ref">' + esc(b.ref) + '</span><br><span class="ad-date">' + when(b.created_at) + "</span></td>" +
        '<td class="ad-who"><strong>' + esc(b.details.name) + "</strong><small>+" + esc(b.details.mobile) + "</small></td>" +
        '<td class="ad-items">' + itemsSummary(b) + "</td>" +
        '<td class="ad-amt">' + money(b.total) + "</td>" +
        '<td class="ad-txn">' + esc(b.txn || "—") + "</td>" +
        "<td>" + statusSel(b) + "</td>" +
        '<td><span class="ad-src">' + (b.source === "admin" ? "🏛 " + t("ಆಡಳಿತ", "Admin") : "🌐 " + t("ವೆಬ್", "Web")) + "</span></td>" +
        '<td class="ad-actions">' +
          '<button class="ad-btn sm" type="button" data-act="toggle" data-id="' + b.id + '">' +
            (state.detail === b.id ? t("ಮುಚ್ಚಿ", "Close") : t("ವಿವರ", "Details")) + "</button>" +
          '<button class="ad-btn sm danger" type="button" data-act="delbk" data-id="' + b.id + '">✕</button>' +
        "</td></tr>";
      if (state.detail === b.id) h += detailHtml(b);
      return h;
    }).join("");
  }

  /* --------------------------- enquiries view ----------------------------- */
  function enquiriesView() {
    var unread = state.enquiries.filter(function (e) { return !e.read; }).length;
    var body = state.enquiries.length ? state.enquiries.map(function (e) {
      return '<div class="ad-enq' + (e.read ? "" : " unread") + '">' +
        '<div class="ad-enq-head"><strong>' + esc(e.name) + "</strong>" +
          (e.read ? "" : '<span class="ad-new">' + t("ಹೊಸದು", "New") + "</span>") +
          '<span class="ad-date">' + when(e.created_at) + "</span>" +
          (e.subject ? "<span>· " + esc(e.subject) + "</span>" : "") + "</div>" +
        '<div class="ad-enq-msg">' + esc(e.message) + "</div>" +
        '<div class="ad-enq-actions">' +
          '<a class="ad-btn sm green" target="_blank" rel="noopener" href="https://wa.me/91' + esc(e.mobile) +
            "?text=" + encodeURIComponent(t("ನಮಸ್ತೆ ", "Hello ") + e.name + ", " +
              t("ನಿಮ್ಮ ವಿಚಾರಣೆಗೆ ಉತ್ತರ:", "reply to your enquiry:")) + '">💬 +' + esc(e.mobile) + "</a>" +
          '<button class="ad-btn sm" type="button" data-act="read" data-id="' + e.id + '">' +
            (e.read ? t("ಓದಿದ್ದಾಗಿ ಗುರುತಿಸಿ", "Mark unread") : t("ಓದಿದೆನೆ", "Mark read")) + "</button>" +
          '<button class="ad-btn sm danger" type="button" data-act="delenq" data-id="' + e.id + '">✕ ' + t("ಅಳಿಸಿ", "Delete") + "</button>" +
        "</div></div>";
    }).join("") :
      '<div class="ad-card"><div class="ad-empty"><span class="big">✉️</span>' +
      t("ವಿಚಾರಣೆಗಳಿಲ್ಲ", "No enquiries yet") + "</div></div>";

    return '<h2 class="ad-h1">' + t("ವಿಚಾರಣೆಗಳು", "Enquiries") +
      (unread ? ' <span class="ad-new">' + unread + " " + t("ಹೊಸದು", "new") + "</span>" : "") + "</h2>" +
      '<p class="ad-lead">' + t("ಸಂಪರ್ಕ ಪುಟದ ಫಾರ್ಮ್‌ನಿಂದ ಬಂದ ಸಂದೇಶಗಳು — ಉತ್ತರಿಸಲು WhatsApp ಬಳಸಿ.",
        "Messages from the contact page form — use WhatsApp to reply.") +
      '<button class="ad-btn" style="margin-left:10px" type="button" data-act="refresh">⟳ ' + t("ರಿಫ್ರೆಶ್", "Refresh") + "</button></p>" +
      body;
  }

  /* ------------------------- new booking (for others) --------------------- */
  function catalogOptions() {
    var cat = window.SEVA_CATALOG || [];
    return cat.map(function (s) {
      return '<option value="' + esc(s.name) + '">₹' + s.price + "</option>";
    }).join("");
  }

  function newBookingView() {
    var list = state.newItems;
    var total = list.reduce(function (n, i) { return n + i.price * i.qty; }, 0);
    var f = function (id, label, type, ph) {
      return '<div class="ad-field"><label for="' + id + '">' + label + "</label>" +
        '<input class="ad-input" id="' + id + '" type="' + type + '" placeholder="' + esc(ph || "") + '"></div>';
    };
    return '<h2 class="ad-h1">' + t("ಹೊಸ ಬುಕಿಂಗ್ — ಭಕ್ತರ ಪರವಾಗಿ", "New booking — on behalf of a devotee") + "</h2>" +
      '<p class="ad-lead">' + t("ಫೋನ್‌ನಲ್ಲಿ ಬಂದ ಕರೆ ಅಥವಾ ನೇರ ಬೇಡಿಕೆಯಿಂದ ಬುಕಿಂಗ್ ಮಾಡಿ — ಇದು ದಾಖಲೆಗೆ ಸೇರುತ್ತದೆ.",
        "Book from a phone call or walk-in request — it is saved to the temple record.") + "</p>" +
      '<form class="ad-card" id="newBkForm" style="padding:22px 24px" novalidate>' +
        '<div class="ad-form">' +
          f("nbName", t("ಹೆಸರು", "Name") + " *", "text", t("ಭಕ್ತರ ಹೆಸರು", "Devotee name")) +
          f("nbMobile", t("ಮೊಬೈಲ್ ಸಂಖ್ಯೆ", "Mobile number") + " *", "tel", "9XXXXXXXXX") +
          f("nbGotra", t("ಗೋತ್ರ", "Gotra"), "text", "") +
          f("nbNak", t("ನಕ್ಷತ್ರ", "Nakshatra"), "text", "") +
          f("nbDate", t("ಸೇವಾ ದಿನಾಂಕ", "Seva date"), "date", "") +
          f("nbTxn", "UTR / " + t("ಟ್ರಾನ್ಸಾಕ್ಷನ್ ಐಡಿ", "Transaction ID"), "text", t("ಇದ್ದರೆ", "if any")) +
          '<div class="ad-field full"><label for="nbAddress">' + t("ವಿಳಾಸ", "Address") + "</label>" +
            '<input class="ad-input" id="nbAddress" type="text"></div>' +
          '<div class="ad-field full"><label for="nbNotes">' + t("ಗಮನಿಸೆ", "Notes") + "</label>" +
            '<textarea class="ad-input" id="nbNotes" rows="2"></textarea></div>' +

          '<div class="ad-picker">' +
            '<div class="ad-field"><label for="niName">' + t("ಸೇವೆ ಹುಡುಕಿ ಅಥವಾ ಬರೆಯಿರಿ", "Find or type a seva") + "</label>" +
              '<input class="ad-input" id="niName" list="sevaList" autocomplete="off">' +
              '<datalist id="sevaList">' + catalogOptions() + "</datalist></div>" +
            '<div class="ad-field sm"><label for="niPrice">' + t("ದರ (₹)", "Rate (₹)") + "</label>" +
              '<input class="ad-input" id="niPrice" type="number" min="0" inputmode="numeric" value=""></div>' +
            '<div class="ad-field sm"><label for="niQty">' + t("ಪ್ರಮಾಣ", "Qty") + "</label>" +
              '<input class="ad-input" id="niQty" type="number" min="1" max="99" value="1"></div>' +
            '<button class="ad-btn" type="button" data-act="additem">＋ ' + t("ಸೇರಿಸಿ", "Add") + "</button>" +
          "</div>" +

          '<ul class="ad-itemlist" id="niList">' + itemsHtml(list) + "</ul>" +
          '<div class="ad-total"><span>' + t("ಒಟ್ಟು ಮೊತ್ತ", "Total amount") + "</span><strong id=" +
            '"nbTotal">' + money(total) + "</strong></div>" +
          '<p class="ad-err" id="nbErr" hidden></p>' +
          '<p class="ad-ok" id="nbOk" hidden></p>' +
          '<div class="ad-form-actions">' +
            '<button class="ad-btn primary" type="submit">✓ ' + t("ಬುಕಿಂಗ್ ಉಳಿಸಿ", "Save booking") + "</button>" +
            '<button class="ad-btn" type="button" data-act="clearnew">' + t("ಖಾಲಿ ಮಾಡಿ", "Clear") + "</button>" +
          "</div>" +
        "</div></form>";
  }
  function itemsHtml(list) {
    if (!list.length) {
      return '<li style="justify-content:center;color:var(--ink-soft)">' +
        t("ಇನ್ನೂ ಸೇವೆ ಸೇರಿಸಿಲ್ಲ — ಮೇಲಿನ ಹುಡುಕಾಟದಿಂದ ಸೇರಿಸಿ.", "No sevas added yet — add from the search above.") + "</li>";
    }
    return list.map(function (it, i) {
      return '<li><span class="nm"><b>' + esc(it.name) + "</b>" +
        (it.sub ? "<small>" + esc(it.sub) + "</small>" : "") + "</span>" +
        '<span class="qty">×' + it.qty + "</span>" +
        '<span class="amt">' + money(it.price * it.qty) + "</span>" +
        '<button class="ad-x" type="button" data-act="rmitem" data-i="' + i + '">x</button></li>';
    }).join("");
  }

  /* --------------------------- password view ------------------------------ */
  function passwordView() {
    return '<h2 class="ad-h1">' + t("ಪಾಸ್‌ವರ್ಡ್ ಬದಲಾಯಿಸಿ", "Change password") + "</h2>" +
      '<p class="ad-lead">' + t("ಕನಿಷ್ಠ 8 ಅಕ್ಷರಗಳು. ಬದಲಾಯಿಸಿದ ನಂತರ ಮತ್ತೆ ಲಾಗಿನ್ ಮಾಡಬೇಕಾಗುತ್ತದೆ.",
        "Minimum 8 characters. You will need to log in again after changing.") + "</p>" +
      '<form class="ad-pw" id="pwForm" novalidate><div class="ad-form">' +
        '<div class="ad-field"><label for="pwOld">' + t("ಹಳೆಯ ಪಾಸ್‌ವರ್ಡ್", "Old password") + "</label>" +
          '<input class="ad-input" id="pwOld" type="password" autocomplete="current-password"></div>' +
        '<div class="ad-field"><label for="pwNew">' + t("ಹೊಸ ಪಾಸ್‌ವರ್ಡ್", "New password") + "</label>" +
          '<input class="ad-input" id="pwNew" type="password" autocomplete="new-password"></div>' +
        '<div class="ad-field"><label for="pwNew2">' + t("ಹೊಸ ಪಾಸ್‌ವರ್ಡ್ ಮತ್ತೆ", "Repeat new password") + "</label>" +
          '<input class="ad-input" id="pwNew2" type="password" autocomplete="new-password"></div>' +
        '<p class="ad-err" id="pwErr" hidden></p>' +
        '<p class="ad-ok" id="pwOk" hidden></p>' +
        '<div class="ad-form-actions"><button class="ad-btn primary" type="submit">' +
          t("ಉಳಿಸಿ", "Save") + "</button></div>" +
      "</div></form>";
  }

  /* ------------------------------ events ---------------------------------- */
  function showErr(id, msg) {
    var el = document.getElementById(id);
    if (!el) return;
    el.textContent = msg;
    el.hidden = false;
  }

  app.addEventListener("click", function (e) {
    var el = e.target.closest && e.target.closest("[data-act]");
    if (!el) return;
    var act = el.getAttribute("data-act");
    var id = Number(el.getAttribute("data-id"));

    if (act === "lang") {
      try { localStorage.setItem("templeLang", getLang() === "en" ? "kn" : "en"); } catch (err) {}
      render();
    } else if (act === "logout") {
      api("/api/auth/logout", { method: "POST" }).then(function () {
        state.user = null;
        render();
      });
    } else if (act === "nav") {
      var view = el.getAttribute("data-view");
      state.detail = null;
      if ((view === "bookings" || view === "enquiries") && state.view !== view) {
        state.view = view;
        loadAll();
        return;
      }
      state.view = view;
      render();
    } else if (act === "refresh") {
      loadAll();
    } else if (act === "toggle") {
      state.detail = state.detail === id ? null : id;
      bookRows();
    } else if (act === "delbk") {
      if (!confirm(t("ಈ ಬುಕಿಂಗ್ ಅಳಿಸಬೇಕೇ? ಇದು ಶಾಶ್ವತ.", "Delete this booking? This cannot be undone."))) return;
      api("/api/bookings/" + id, { method: "DELETE" }).then(function () {
        state.bookings = state.bookings.filter(function (b) { return b.id !== id; });
        state.detail = null;
        render();
      });
    } else if (act === "savenote") {
      var inp = document.getElementById("note-" + id);
      api("/api/bookings/" + id, {
        method: "PATCH",
        body: JSON.stringify({ admin_note: inp ? inp.value : "" })
      }).then(function (r) {
        if (r.status === 200) {
          state.bookings.forEach(function (b) {
            if (b.id === id) b.admin_note = inp ? inp.value : "";
          });
          bookRows();
        }
      });
    } else if (act === "read") {
      var enq = state.enquiries.filter(function (e) { return e.id === id; })[0];
      if (!enq) return;
      api("/api/enquiries/" + id, {
        method: "PATCH",
        body: JSON.stringify({ read: !enq.read })
      }).then(function () {
        enq.read = !enq.read;
        render();
      });
    } else if (act === "delenq") {
      if (!confirm(t("ಈ ವಿಚಾರಣೆ ಅಳಿಸಬೇಕೇ?", "Delete this enquiry?"))) return;
      api("/api/enquiries/" + id, { method: "DELETE" }).then(function () {
        state.enquiries = state.enquiries.filter(function (x) { return x.id !== id; });
        render();
      });
    } else if (act === "additem") {
      addItem();
    } else if (act === "rmitem") {
      var i = Number(el.getAttribute("data-i"));
      state.newItems.splice(i, 1);
      refreshItemList();
    } else if (act === "clearnew") {
      state.newItems = [];
      var form = document.getElementById("newBkForm");
      if (form) form.reset();
      refreshItemList();
    }
  });

  app.addEventListener("submit", function (e) {
    e.preventDefault();
    var form = e.target;
    if (form.id === "loginForm") doLogin();
    else if (form.id === "newBkForm") saveNewBooking();
    else if (form.id === "pwForm") changePassword();
  });

  app.addEventListener("input", function (e) {
    if (e.target.id === "bkSearch") {
      state.q = e.target.value;
      bookRows();
    } else if (e.target.id === "niName") {
      var cat = window.SEVA_CATALOG || [];
      var v = e.target.value.replace(/\s+/g, " ").trim();
      for (var i = 0; i < cat.length; i++) {
        if (cat[i].name === v) {
          var p = document.getElementById("niPrice");
          if (p) p.value = cat[i].price;
          break;
        }
      }
    }
  });

  app.addEventListener("change", function (e) {
    if (e.target.id === "bkStatus") {
      state.status = e.target.value;
      bookRows();
    } else if (e.target.classList && e.target.classList.contains("ad-status")) {
      var id = Number(e.target.getAttribute("data-id"));
      var status = e.target.value;
      api("/api/bookings/" + id, {
        method: "PATCH",
        body: JSON.stringify({ status: status })
      }).then(function (r) {
        if (r.status === 200) {
          state.bookings.forEach(function (b) { if (b.id === id) b.status = status; });
        }
        bookRows();
      });
    }
  });

  /* ------------------------------ actions --------------------------------- */
  function doLogin() {
    var u = document.getElementById("lgUser");
    var p = document.getElementById("lgPass");
    var btn = document.getElementById("lgBtn");
    btn.disabled = true;
    api("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ username: u.value, password: p.value })
    }).then(function (r) {
      btn.disabled = false;
      if (r.status === 200 && r.body.ok) {
        state.user = r.body.user;
        state.view = "bookings";
        loadAll();
      } else if (r.status === 429) {
        showErr("lgErr", t("5 ಪ್ರಯತ್ನಗಳ ನಂತರ 10 ನಿಮಿಷ ಕಾಯಬೇಕು.",
          "Please wait 10 minutes after 5 failed attempts."));
      } else {
        showErr("lgErr", t("ತಪ್ಪು ಬಳಕೆದಾರ ಹೆಸರು ಅಥವಾ ಪಾಸ್‌ವರ್ಡ್.", "Wrong username or password."));
      }
    }).catch(function () {
      btn.disabled = false;
      showErr("lgErr", t("ಸರ್ವರ್ ಸಂಪರ್ಕವಿಲ್ಲ — ಸರ್ವರ್ ಚಲಿಸುತ್ತಿದೆಯೇ ನೋಡಿ.", "Cannot reach the server — check that it is running."));
    });
  }

  function addItem() {
    var nameEl = document.getElementById("niName");
    var priceEl = document.getElementById("niPrice");
    var qtyEl = document.getElementById("niQty");
    var name = (nameEl.value || "").replace(/\s+/g, " ").trim();
    var price = Math.max(0, Math.round(Number(priceEl.value) || 0));
    var qty = Math.max(1, Math.min(99, Math.round(Number(qtyEl.value) || 1)));
    if (!name) { nameEl.focus(); return; }
    state.newItems.push({ name: name, sub: "", price: price, qty: qty });
    refreshItemList();
    nameEl.value = "";
    priceEl.value = "";
    qtyEl.value = "1";
    nameEl.focus();
  }
  function refreshItemList() {
    var ul = document.getElementById("niList");
    if (ul) ul.innerHTML = itemsHtml(state.newItems);
    var tot = document.getElementById("nbTotal");
    if (tot) tot.textContent = money(state.newItems.reduce(function (n, i) { return n + i.price * i.qty; }, 0));
  }

  function saveNewBooking() {
    var g = function (id) { var el = document.getElementById(id); return el ? el.value : ""; };
    var name = g("nbName").replace(/\s+/g, " ").trim();
    var mobile = g("nbMobile").replace(/\D/g, "");
    var errs = [];
    if (name.length < 2) errs.push(t("ಹೆಸರು ಬೇಕು.", "Name is required."));
    if (!/^[6-9]\d{9}$/.test(mobile)) errs.push(t("ಸರಿಯಾದ 10 ಅಂಕಿಯ ಮೊಬೈಲ್ ಬೇಕು.", "A valid 10-digit mobile is required."));
    if (!state.newItems.length) errs.push(t("ಕನಿಷ್ಠ ಒಂದು ಸೇವೆ ಸೇರಿಸಿ.", "Add at least one seva."));
    if (errs.length) return showErr("nbErr", errs.join(" "));
    document.getElementById("nbErr").hidden = true;

    api("/api/admin/bookings", {
      method: "POST",
      body: JSON.stringify({
        source: "admin",
        lang: "kn",
        name: name,
        mobile: mobile,
        gotra: g("nbGotra"),
        nakshatra: g("nbNak"),
        date: g("nbDate"),
        address: g("nbAddress"),
        notes: g("nbNotes"),
        txn: g("nbTxn"),
        items: state.newItems,
        status: "pending"
      })
    }).then(function (r) {
      if (r.status === 401) { state.user = null; render(); return; }
      if (r.status === 201 && r.body.ok) {
        var ref = r.body.ref;
        state.newItems = [];
        document.getElementById("newBkForm").reset();
        refreshItemList();
        var ok = document.getElementById("nbOk");
        ok.textContent = "✓ " + t("ಬುಕಿಂಗ್ ಸೇರಿಸಲಾಗಿದೆ: ", "Booking saved: ") + ref;
        ok.hidden = false;
        loadAll();
      } else {
        showErr("nbErr", t("ಸರಿಯಾದ ಮಾಹಿತಿ ಪರಿಶೀಲಿಸಿ.", "Please check the information."));
      }
    }).catch(function () {
      showErr("nbErr", t("ಸರ್ವರ್ ಸಂಪರ್ಕವಿಲ್ಲ.", "Cannot reach the server."));
    });
  }

  function changePassword() {
    var oldP = document.getElementById("pwOld").value;
    var newP = document.getElementById("pwNew").value;
    var newP2 = document.getElementById("pwNew2").value;
    document.getElementById("pwOk").hidden = true;
    if (newP.length < 8) return showErr("pwErr", t("ಹೊಸ ಪಾಸ್‌ವರ್ಡ್ ಕನಿಷ್ಠ 8 ಅಕ್ಷರ ಬೇಕು.", "New password must be at least 8 characters."));
    if (newP !== newP2) return showErr("pwErr", t("ಪಾಸ್‌ವರ್ಡ್ ಎರಡೂ ಒಂದೇ ಇರಬೇಕು.", "The passwords do not match."));
    document.getElementById("pwErr").hidden = true;
    api("/api/auth/password", {
      method: "POST",
      body: JSON.stringify({ old: oldP, next: newP })
    }).then(function (r) {
      if (r.status === 401) { state.user = null; render(); return; }
      if (r.status === 200 && r.body.ok) {
        var ok = document.getElementById("pwOk");
        ok.textContent = "✓ " + t("ಪಾಸ್‌ವರ್ಡ್ ಬದಲಾಗಿದೆ.", "Password changed.");
        ok.hidden = false;
        document.getElementById("pwForm").reset();
      } else if (r.body.error === "old") {
        showErr("pwErr", t("ಹಳೆಯ ಪಾಸ್‌ವರ್ಡ್ ತಪ್ಪಾಗಿದೆ.", "Old password is wrong."));
      } else {
        showErr("pwErr", t("ಪಾಸ್‌ವರ್ಡ್ ಬದಲಾಯಿಸಲಾಗಲಿಲ್ಲ.", "Could not change the password."));
      }
    }).catch(function () {
      showErr("pwErr", t("ಸರ್ವರ್ ಸಂಪರ್ಕವಿಲ್ಲ.", "Cannot reach the server."));
    });
  }

  /* ------------------------------- boot ----------------------------------- */
  api("/api/auth/me").then(function (r) {
    if (r.status === 200 && r.body.ok) {
      state.user = r.body.user;
      loadAll();
    } else {
      render();
    }
  }).catch(function () {
    state.loadError = true;
    render();
  });
})();
