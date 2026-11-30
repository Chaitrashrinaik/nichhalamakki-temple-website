/* ==========================================================================
   Seva & Donation booking wizard
   Step 1 cart → Step 2 details → Step 3 QR payment → Step 4 transaction ID
   → Step 5 invoice (view / download / print / WhatsApp)
   ========================================================================== */
(function () {
  "use strict";

  var app = document.getElementById("bookingApp");
  if (!app) return;

  var UPI_ID = "nichhalamakkishreevenkatramanadevastana@sbi";
  var UPI_NAME = "Nichchalamakki Sri Tirumala Venkataramana Temple";
  var WA_NUM = "919353128863";
  var DRAFT_KEY = "templeBookingDraft";
  var BOOKINGS_KEY = "templeBookings";

  function t(kn, en) { return window.TempleLang.t(kn, en); }
  function tr(s) { return window.TempleLang.tr(s); }
  function money(n) { return "₹" + Number(n).toLocaleString("en-IN"); }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  var state = {
    step: 1,
    details: {},
    txn: "",
    ref: "",
    invoice: null,
    pastView: false
  };
  var lastStep = 0;

  /* ---------- draft persistence ---------- */
  function saveDraft() {
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify({
        step: state.invoice ? 5 : state.step,
        details: state.details,
        txn: state.txn,
        ref: state.ref
      }));
    } catch (e) {}
  }
  function loadDraft() {
    try {
      var d = JSON.parse(localStorage.getItem(DRAFT_KEY));
      if (d && typeof d === "object") {
        state.details = d.details || {};
        state.txn = d.txn || "";
        state.ref = d.ref || "";
        state.step = d.step || 1;
      }
    } catch (e) {}
    if (state.step >= 5) {
      var past = getBookings();
      if (past.length) { state.invoice = past[0]; state.pastView = false; state.step = 5; }
      else state.step = 1;
    }
  }
  function clearDraft() { try { localStorage.removeItem(DRAFT_KEY); } catch (e) {} }

  /* ---------- bookings store ---------- */
  function getBookings() {
    try {
      var list = JSON.parse(localStorage.getItem(BOOKINGS_KEY));
      return Array.isArray(list) ? list : [];
    } catch (e) { return []; }
  }
  function saveBooking(b) {
    var list = getBookings();
    list.unshift(b);
    try { localStorage.setItem(BOOKINGS_KEY, JSON.stringify(list.slice(0, 20))); } catch (e) {}
  }

  /* ---------- ids & time ---------- */
  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function makeRef() {
    var d = new Date();
    return "NVT-" + String(d.getFullYear()).slice(2) + pad(d.getMonth() + 1) + pad(d.getDate()) +
      "-" + String(Math.floor(1000 + Math.random() * 9000));
  }
  function nowStr() {
    var d = new Date();
    return pad(d.getDate()) + "-" + pad(d.getMonth() + 1) + "-" + d.getFullYear() +
      " " + pad(d.getHours()) + ":" + pad(d.getMinutes());
  }

  /* ---------- stepper ---------- */
  function stepper(cur) {
    var labels = [
      t("ಕಾರ್ಟ್", "Cart"),
      t("ವಿವರಗಳು", "Details"),
      t("ಪಾವತಿ", "Payment"),
      t("ಟ್ರಾನ್ಸಾಕ್ಷನ್", "Transaction"),
      t("ಇನ್‌ವಾಯ್ಸ್", "Invoice")
    ];
    var h = '<ol class="stepper">';
    for (var i = 0; i < labels.length; i++) {
      var cls = i + 1 < cur ? "done" : (i + 1 === cur ? "on" : "");
      h += '<li class="' + cls + '"><span>' + (i + 1) + "</span>" + esc(labels[i]) + "</li>";
    }
    return h + "</ol>";
  }

  /* ---------- step 1: cart ---------- */
  function viewCart() {
    var items = window.TempleCart.items();
    if (!items.length) {
      var past = getBookings();
      var h = '<div class="bk-card bk-empty">';
      h += "<p>🛒 " + t("ನಿಮ್ಮ ಕಾರ್ಟ್ ಖಾಲಿಯಾಗಿದೆ.", "Your cart is empty.") + "</p>";
      h += '<a class="btn btn-primary" href="seva.html">' + t("ಸೇವೆಗಳನ್ನು ನೋಡಿ", "Browse sevas") + "</a>";
      if (past.length) {
        h += '<div class="bk-past"><h3>' + t("ಕಳೆದ ಬುಕಿಂಗ್‌ಗಳು", "Past bookings") + "</h3><ul>";
        past.slice(0, 5).forEach(function (b, i) {
          h += '<li><button type="button" class="link-btn" data-act="view-past" data-i="' + i + '">' +
            esc(b.id) + " · " + esc(b.date) + " · " + money(b.total) + "</button></li>";
        });
        h += "</ul></div>";
      }
      return h + "</div>";
    }

    var h = stepper(1);
    h += '<div class="bk-card"><h2>' + t("ನಿಮ್ಮ ಕಾರ್ಟ್", "Your cart") + "</h2>";
    h += '<ul class="bk-lines">';
    items.forEach(function (it) {
      h += '<li class="bk-line">' +
        '<div class="bk-line-main"><strong>' + esc(tr(it.name)) + "</strong>" +
        (it.sub ? "<small>" + esc(tr(it.sub)) + "</small>" : "") + "</div>" +
        '<div class="qty">' +
        '<button type="button" data-act="dec" data-id="' + esc(it.id) + '" aria-label="' + t("ಕಡಿಮೆ ಮಾಡಿ", "Decrease") + '">−</button>' +
        "<span>" + it.qty + "</span>" +
        '<button type="button" data-act="inc" data-id="' + esc(it.id) + '" aria-label="' + t("ಹೆಚ್ಚಿಸಿ", "Increase") + '">+</button>' +
        "</div>" +
        '<div class="bk-amt">' + money(it.price * it.qty) + "</div>" +
        '<button type="button" class="bk-x" data-act="rm" data-id="' + esc(it.id) + '" aria-label="' + t("ತೆಗೆದುಹಾಕಿ", "Remove") + '">✕</button>' +
        "</li>";
    });
    h += "</ul>";
    h += '<div class="bk-donate">' +
      '<label for="donAmt">' + t("ಇತರ ದಾನ (ಐಚ್ಛಿಕ)", "Other donation (optional)") + "</label>" +
      '<input type="number" id="donAmt" min="1" inputmode="numeric" placeholder="₹">' +
      '<button type="button" class="btn btn-ghost" data-act="add-don">' + t("ದಾನ ಸೇರಿಸಿ", "Add donation") + "</button>" +
      "</div>";
    h += '<div class="bk-total"><span>' + t("ಒಟ್ಟು", "Total") + "</span><strong>" + money(window.TempleCart.total()) + "</strong></div>";
    h += '<div class="bk-actions">' +
      '<button type="button" class="btn btn-primary" data-act="to-details">' + t("ವಿವರಗಳಿಗೆ ಹೋಗಿ →", "Proceed to details →") + "</button>" +
      '<button type="button" class="btn btn-ghost" data-act="clear">' + t("ಕಾರ್ಟ್ ಖಾಲಿ ಮಾಡಿ", "Clear cart") + "</button>" +
      "</div></div>";
    return h;
  }

  /* ---------- step 2: details ---------- */
  function field(id, label, type, val, ph) {
    return '<div class="bk-field"><label for="f-' + id + '">' + label + "</label>" +
      '<input class="bk-input" id="f-' + id + '" type="' + type + '" value="' + esc(val) + '" placeholder="' + esc(ph || "") + '"></div>';
  }
  function area(id, label, val) {
    return '<div class="bk-field"><label for="f-' + id + '">' + label + "</label>" +
      '<textarea class="bk-input" id="f-' + id + '" rows="2">' + esc(val) + "</textarea></div>";
  }
  function viewDetails() {
    var d = state.details;
    var h = stepper(2);
    h += '<div class="bk-card"><h2>' + t("ಭಕ್ತರ ವಿವರಗಳು", "Devotee details") + "</h2>";
    h += '<form id="detForm" novalidate class="bk-form">';
    h += field("name", t("ಹೆಸರು*", "Name*"), "text", d.name || "", t("ನಿಮ್ಮ ಹೆಸರು", "Your name"));
    h += field("mobile", t("ಮೊಬೈಲ್ ಸಂಖ್ಯೆ*", "Mobile number*"), "tel", d.mobile || "", "9XXXXXXXXX");
    h += field("gotra", t("ಗೋತ್ರ", "Gotra"), "text", d.gotra || "", t("ಉದಾ: ಕಶ್ಯಪ", "e.g. Kashyapa"));
    h += field("nakshatra", t("ನಕ್ಷತ್ರ", "Nakshatra"), "text", d.nakshatra || "", t("ಉದಾ: ರೋಹಿಣಿ", "e.g. Rohini"));
    h += field("date", t("ಸೇವಾ ದಿನಾಂಕ", "Seva date"), "date", d.date || "", "");
    h += area("address", t("ವಿಳಾಸ", "Address"), d.address || "");
    h += area("notes", t("ಗಮನಿಸೆ", "Notes"), d.notes || "");
    h += '<p class="bk-err" id="detErr" hidden></p>';
    h += '<div class="bk-actions">' +
      '<button type="button" class="btn btn-ghost" data-act="back">← ' + t("ಹಿಂದೆ", "Back") + "</button>" +
      '<button type="submit" class="btn btn-primary">' + t("ಪಾವತಿಗೆ ಹೋಗಿ →", "Proceed to payment →") + "</button>" +
      "</div></form></div>";
    return h;
  }
  function readDetails() {
    var g = function (id) { var el = document.getElementById(id); return el ? el.value.trim() : ""; };
    state.details = {
      name: g("f-name"),
      mobile: g("f-mobile"),
      gotra: g("f-gotra"),
      nakshatra: g("f-nakshatra"),
      date: g("f-date"),
      address: g("f-address"),
      notes: g("f-notes")
    };
  }
  function validateDetails() {
    readDetails();
    var d = state.details;
    var mobile = (d.mobile || "").replace(/\D/g, "");
    if (d.name.replace(/\s+/g, " ").trim().length < 2)
      return t("ದಯವಿಟ್ಟು ಸರಿಯಾದ ಹೆಸರು ನಮೂದಿಸಿ.", "Please enter a valid name.");
    if (!/^[6-9]\d{9}$/.test(mobile))
      return t("ದಯವಿಟ್ಟು ಸರಿಯಾದ 10 ಅಂಕಿಯ ಮೊಬೈಲ್ ಸಂಖ್ಯೆ ನಮೂದಿಸಿ.", "Please enter a valid 10-digit mobile number.");
    state.details.mobile = mobile;
    return "";
  }

  /* ---------- step 3: payment (QR) ---------- */
  function upiLink() {
    return "upi://pay?pa=" + UPI_ID +
      "&pn=" + encodeURIComponent(UPI_NAME) +
      "&am=" + window.TempleCart.total() +
      "&cu=INR&tn=" + encodeURIComponent(state.ref);
  }
  function viewPayment() {
    var total = window.TempleCart.total();
    var h = stepper(3);
    h += '<div class="bk-card"><h2>' + t("ಪಾವತಿ — QR ಕೋಡ್", "Payment — QR code") + "</h2>";
    h += '<div class="bk-pay-grid">';
    h += '<div class="bk-qr"><div id="qrBox"></div><p class="bk-qr-cap">' +
      t("ಯುಪಿಐ ಆಪ್‌ನಿಂದ ಸ್ಕ್ಯಾನ್ ಮಾಡಿ", "Scan with any UPI app") + "</p></div>";
    h += '<div class="bk-payinfo">';
    h += '<div class="bk-amount"><span>' + t("ಪಾವತಿ ಮೊತ್ತ", "Amount payable") + "</span><strong>" + money(total) + "</strong></div>";
    h += '<div class="upi-id">' + UPI_ID + "</div>";
    h += '<button type="button" class="btn btn-primary" data-copy="' + UPI_ID + '">' + t("UPI ಐಡಿ ಕಾಪಿ ಮಾಡಿ", "Copy UPI ID") + "</button>";
    h += '<ol class="pay-steps">' +
      "<li>" + t("QR ಕೋಡ್ ಸ್ಕ್ಯಾನ್ ಮಾಡಿ ಅಥವಾ UPI ಐಡಿಗೆ ನೇರವಾಗಿ ಪಾವತಿಸಿ", "Scan the QR code or pay directly to the UPI ID") + "</li>" +
      "<li>" + t("ಒಟ್ಟು ಮೊತ್ತವನ್ನು ನಿಖರವಾಗಿ ಪಾವತಿಸಿ", "Pay the exact total amount") + "</li>" +
      "<li>" + t("UPI note ನಲ್ಲಿ ಕೆಳಗಿನ ಬುಕಿಂಗ್ ಉಲ್ಲೇಖ ಬರೆಯಿರಿ", "Write the booking reference below in the UPI note") + "</li>" +
      "</ol>";
    h += "</div></div>";
    h += '<p class="bk-ref">' + t("ಬುಕಿಂಗ್ ಉಲ್ಲೇಖ:", "Booking reference:") + " <strong>" + esc(state.ref) + "</strong></p>";
    h += '<div class="bk-actions">' +
      '<button type="button" class="btn btn-ghost" data-act="back">← ' + t("ಹಿಂದೆ", "Back") + "</button>" +
      '<button type="button" class="btn btn-primary" data-act="paid">' + t("ಪಾವತಿ ಮಾಡಿದೆ, ಮುಂದೆ →", "I have paid, continue →") + "</button>" +
      "</div></div>";
    return h;
  }

  /* ---------- step 4: transaction id ---------- */
  function waPayLink() {
    var msg = t("ನಮಸ್ತೆ, ಬುಕಿಂಗ್ ಉಲ್ಲೇಖ: ", "Hello, booking reference: ") + state.ref +
      t(", ಮೊತ್ತ: ₹", ", amount: ₹") + window.TempleCart.total() +
      t(". ಪಾವತಿ ಸ್ಕ್ರೀನ್‌ಶಾಟ್ ಕಳುಹಿಸುತ್ತೇನೆ.", ". I am sending the payment screenshot.");
    return "https://wa.me/" + WA_NUM + "?text=" + encodeURIComponent(msg);
  }
  function viewTxn() {
    var h = stepper(4);
    h += '<div class="bk-card"><h2>' + t("ಟ್ರಾನ್ಸಾಕ್ಷನ್ ಐಡಿ ನಮೂದಿಸಿ", "Enter transaction ID") + "</h2>";
    h += "<p>" + t("ಪಾವತಿ ಮಾಡಿದ ನಂತರ ನಿಮ್ಮ UPI ಆಪ್‌ನಲ್ಲಿ ಸಿಗುವ UTR / ಟ್ರಾನ್ಸಾಕ್ಷನ್ ಐಡಿಯನ್ನು ನಮೂದಿಸಿ.",
      "After paying, enter the UTR / transaction ID shown in your UPI app.") + "</p>";
    h += '<div class="bk-field"><label for="f-txn">' + t("ಟ್ರಾನ್ಸಾಕ್ಷನ್ ಐಡಿ (UTR)*", "Transaction ID (UTR)*") + "</label>" +
      '<input class="bk-input" id="f-txn" type="text" inputmode="latin" autocomplete="off" value="' + esc(state.txn) +
      '" placeholder="' + t("ಉದಾ: 4152XXXXXXXX", "e.g. 4152XXXXXXXX") + '"></div>';
    h += '<p class="bk-err" id="txnErr" hidden></p>';
    h += '<div class="bk-actions">' +
      '<button type="button" class="btn btn-ghost" data-act="back">← ' + t("ಹಿಂದೆ", "Back") + "</button>" +
      '<button type="button" class="btn btn-primary" data-act="confirm">' + t("ಧೃಢೀಕರಿಸಿ, ಇನ್‌ವಾಯ್ಸ್ ಪಡೆಯಿರಿ →", "Confirm & get invoice →") + "</button>" +
      "</div>";
    h += '<div class="bk-screenshot">📷 ' +
      '<a class="btn btn-whatsapp" href="' + waPayLink() + '" target="_blank" rel="noopener">' +
      t("ಪಾವತಿ ಸ್ಕ್ರೀನ್‌ಶಾಟ್ ವಾಟ್ಸಾಪ್ ಮಾಡಿ (ಐಚ್ಛಿಕ)", "Send payment screenshot on WhatsApp (optional)") + "</a></div>";
    h += "</div>";
    return h;
  }
  function validateTxn() {
    var el = document.getElementById("f-txn");
    var v = el ? el.value.trim() : "";
    if (!/^[A-Za-z0-9]{6,32}$/.test(v.replace(/\s+/g, "")))
      return t("ದಯವಿಟ್ಟು ಸರಿಯಾದ ಟ್ರಾನ್ಸಾಕ್ಷನ್ ಐಡಿ ನಮೂದಿಸಿ (6-32 ಅಕ್ಷರಗಳು).",
        "Please enter a valid transaction ID (6-32 characters).");
    state.txn = v.replace(/\s+/g, "");
    return "";
  }

  /* ---------- step 5: invoice ---------- */
  function complete() {
    var items = window.TempleCart.items();
    var inv = {
      id: state.ref || makeRef(),
      date: nowStr(),
      lang: window.TempleLang.lang(),
      details: state.details,
      items: items.map(function (i) { return { name: i.name, sub: i.sub, price: i.price, qty: i.qty }; }),
      total: window.TempleCart.total(),
      txn: state.txn,
      status: "pending"
    };
    saveBooking(inv);
    window.TempleCart.clear();
    clearDraft();
    state.invoice = inv;
    state.pastView = false;
    state.step = 5;
    render();
    pushToServer(inv);
  }

  /* send the booking to the temple server (silent no-op when served statically) */
  function pushToServer(inv) {
    if (typeof fetch !== "function") return;
    try {
      fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ref: inv.id, lang: inv.lang, details: inv.details,
          items: inv.items, total: inv.total, txn: inv.txn, source: "web"
        })
      }).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
        if (j && j.ok) {
          var el = app.querySelector(".bk-success");
          if (el) {
            el.insertAdjacentHTML("beforeend",
              ' <span class="bk-synced">✓ ' + t("ದೇವಸ್ಥಾನದ ದಾಖಲೆಗೆ ಸೇರಿಸಲಾಗಿದೆ", "saved to temple record") + "</span>");
          }
        }
      }).catch(function () {});
    } catch (e) {}
  }

  function invCell(label, val) {
    return '<div class="inv-cell"><span>' + esc(label) + "</span><strong>" + esc(val || "—") + "</strong></div>";
  }
  function invoiceInner(b) {
    var en = b.lang === "en";
    var L = function (kn, e) { return en ? e : kn; };
    function trn(s) {
      if (!en) return s;
      var d = window.I18N_DICT;
      var k = String(s == null ? "" : s).replace(/\s+/g, " ").trim();
      return d && Object.prototype.hasOwnProperty.call(d, k) ? d[k] : s;
    }
    var h = '<div class="inv-head">' +
      '<div class="inv-om" aria-hidden="true">ॐ</div>' +
      "<div><h2>" + L("ನಿಚ್ಚಲಮಕ್ಕಿ ಶ್ರೀ ತಿರುಮಲ ವೆಂಕಟರಮಣ ದೇವಸ್ಥಾನ", "Nichchalamakki Sri Tirumala Venkataramana Temple") + "</h2>" +
      "<p>" + L("ವಿ. ಟಿ. ರಸ್ತೆ, ಆಸರಕೇರಿ, ಭಟ್ಕಳ, ಕರ್ನಾಟಕ 581320", "V.T. Road, Asrakeri, Bhatkal, Karnataka 581320") +
      "<br>📞 +91 93531 28863</p></div>" +
      '<div class="inv-tag">' + L("ಸೇವಾ ಇನ್‌ವಾಯ್ಸ್", "Seva Invoice") + "</div></div>";
    h += '<div class="inv-meta">' +
      invCell(L("ಇನ್‌ವಾಯ್ಸ್ ಸಂಖ್ಯೆ", "Invoice No"), b.id) +
      invCell(L("ದಿನಾಂಕ", "Date"), b.date) +
      invCell(L("ಸ್ಥಿತಿ", "Status"), L("ಪಾವತಿ ಪರಿಶೀಲನೆಯಲ್ಲಿ", "Payment under verification")) +
      "</div>";
    h += '<div class="inv-sec"><h3>' + L("ಭಕ್ತರ ವಿವರಗಳು", "Devotee details") + '</h3><div class="inv-grid">' +
      invCell(L("ಹೆಸರು", "Name"), b.details.name) +
      invCell(L("ಮೊಬೈಲ್", "Mobile"), b.details.mobile) +
      invCell(L("ಗೋತ್ರ", "Gotra"), b.details.gotra) +
      invCell(L("ನಕ್ಷತ್ರ", "Nakshatra"), b.details.nakshatra) +
      invCell(L("ಸೇವಾ ದಿನಾಂಕ", "Seva date"), b.details.date) +
      (b.details.address ? invCell(L("ವಿಳಾಸ", "Address"), b.details.address) : "") +
      (b.details.notes ? invCell(L("ಗಮನಿಸೆ", "Notes"), b.details.notes) : "") +
      "</div></div>";
    h += '<div class="inv-sec"><h3>' + L("ಸೇವೆಗಳು", "Sevas") + '</h3>' +
      '<table class="inv-table"><thead><tr><th>' + L("ಸೇವೆ", "Seva") + "</th><th>" + L("ಪ್ರಮಾಣ", "Qty") +
      "</th><th>" + L("ದರ", "Rate") + "</th><th>" + L("ಮೊತ್ತ", "Amount") + "</th></tr></thead><tbody>";
    b.items.forEach(function (it) {
      h += "<tr><td>" + esc(trn(it.name)) + (it.sub ? "<br><small>" + esc(trn(it.sub)) + "</small>" : "") +
        "</td><td>" + it.qty + "</td><td>" + money(it.price) + "</td><td>" + money(it.price * it.qty) + "</td></tr>";
    });
    h += '</tbody><tfoot><tr><td colspan="3">' + L("ಒಟ್ಟು", "Total") + "</td><td>" + money(b.total) + "</td></tr></tfoot></table></div>";
    h += '<div class="inv-sec"><h3>' + L("ಪಾವತಿ ವಿವರ", "Payment details") + '</h3><div class="inv-grid">' +
      invCell("UPI", UPI_ID) +
      invCell(L("ಟ್ರಾನ್ಸಾಕ್ಷನ್ ಐಡಿ", "Transaction ID"), b.txn) +
      "</div></div>";
    h += '<div class="inv-foot">' +
      L("ಇದು ಕಂಪ್ಯೂಟರ್ ಮೂಲಕ ರಚಿಸಲಾದ ಇನ್‌ವಾಯ್ಸ್. ಯಾವುದೇ ಸಂದೇಹಕ್ಕೆ +91 93531 28863 ಸಂಪರ್ಕಿಸಿ.",
        "This is a computer-generated invoice. For any queries call +91 93531 28863.") +
      "</div>";
    return h;
  }
  function viewInvoice(b, past) {
    var h = past ? "" : stepper(5);
    h += '<div class="bk-card">';
    if (!past) h += '<div class="bk-success">✅ ' + t("ನಿಮ್ಮ ಬುಕಿಂಗ್ ದಾಖಲಾಗಿದೆ!", "Your booking has been recorded!") + "</div>";
    h += '<div class="inv-sheet" id="invSheet">' + invoiceInner(b) + "</div>";
    h += '<div class="bk-actions">' +
      '<button type="button" class="btn btn-primary" data-act="download">⬇ ' + t("ಇನ್‌ವಾಯ್ಸ್ ಡೌನ್‌ಲೋಡ್", "Download invoice") + "</button>" +
      '<button type="button" class="btn btn-ghost" data-act="print">🖨 ' + t("ಪ್ರಿಂಟ್ / PDF", "Print / PDF") + "</button>" +
      '<a class="btn btn-whatsapp" href="' + waSummary(b) + '" target="_blank" rel="noopener">' + t("WhatsApp ಕಳುಹಿಸಿ", "Send on WhatsApp") + "</a>" +
      "</div>";
    h += '<div class="bk-actions">';
    if (past) {
      h += '<button type="button" class="btn btn-ghost" data-act="back-cart">← ' + t("ಕಾರ್ಟ್‌ಗೆ ಹಿಂತಿರುಗಿ", "Back to cart") + "</button>";
    } else {
      h += '<button type="button" class="btn btn-ghost" data-act="new-booking">' + t("ಹೊಸ ಬುಕಿಂಗ್ ಆರಂಭಿಸಿ", "Start a new booking") + "</button>" +
        '<a class="btn btn-ghost" href="index.html">' + t("ಮುಖಪುಟ", "Home") + "</a>";
    }
    h += "</div></div>";
    return h;
  }
  function waSummary(b) {
    var en = b.lang === "en";
    var sevas = b.items.map(function (i) {
      var n = i.name;
      if (en) {
        var d = window.I18N_DICT;
        var k = n.replace(/\s+/g, " ").trim();
        if (d && d[k]) n = d[k];
      }
      return n + (i.sub ? " (" + i.sub + ")" : "") + " ×" + i.qty;
    }).join(", ");
    var lines = en ? [
      "Hello, seva booking:",
      "Invoice: " + b.id,
      "Name: " + (b.details.name || ""),
      "Mobile: " + (b.details.mobile || ""),
      "Sevas: " + sevas,
      "Amount: ₹" + b.total,
      "Transaction ID: " + (b.txn || "")
    ] : [
      "ನಮಸ್ತೆ, ಸೇವಾ ಬುಕಿಂಗ್:",
      "ಇನ್‌ವಾಯ್ಸ್: " + b.id,
      "ಹೆಸರು: " + (b.details.name || ""),
      "ಮೊಬೈಲ್: " + (b.details.mobile || ""),
      "ಸೇವೆಗಳು: " + sevas,
      "ಮೊತ್ತ: ₹" + b.total,
      "ಟ್ರಾನ್ಸಾಕ್ಷನ್ ಐಡಿ: " + (b.txn || "")
    ];
    return "https://wa.me/" + WA_NUM + "?text=" + encodeURIComponent(lines.join("\n"));
  }

  var INV_CSS =
    "body{font-family:'Noto Sans Kannada','Segoe UI',Arial,sans-serif;color:#2b2118;margin:24px;background:#fff}" +
    ".inv-head{display:flex;gap:14px;align-items:center;border-bottom:3px double #7b1e1e;padding-bottom:12px;margin-bottom:14px}" +
    ".inv-om{width:52px;height:52px;flex:0 0 auto;border-radius:50%;background:#e8871e;color:#5a1414;font-size:30px;display:flex;align-items:center;justify-content:center}" +
    ".inv-head h2{margin:0;font-size:1.15rem;color:#7b1e1e}.inv-head p{margin:4px 0 0;font-size:.8rem;color:#6b5b45}" +
    ".inv-tag{margin-left:auto;background:#7b1e1e;color:#fff;padding:6px 14px;border-radius:999px;font-size:.78rem;font-weight:700;white-space:nowrap}" +
    ".inv-meta,.inv-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:8px}" +
    ".inv-cell{background:#faf3e6;border:1px solid #e8dcc4;border-radius:8px;padding:8px 10px}" +
    ".inv-cell span{display:block;font-size:.7rem;color:#8a7a5f;text-transform:uppercase;letter-spacing:.04em}" +
    ".inv-cell strong{font-size:.9rem;word-break:break-word}" +
    ".inv-sec{margin-top:14px}.inv-sec h3{font-size:.92rem;color:#7b1e1e;margin:0 0 8px;border-left:4px solid #e8871e;padding-left:8px}" +
    ".inv-table{width:100%;border-collapse:collapse;font-size:.87rem}" +
    ".inv-table th,.inv-table td{border:1px solid #e8dcc4;padding:7px 9px;text-align:left}" +
    ".inv-table th{background:#7b1e1e;color:#fff;font-size:.78rem}" +
    ".inv-table tfoot td{background:#faf3e6;font-weight:700}.inv-table tfoot td:last-child{text-align:right;color:#7b1e1e}" +
    ".inv-table small{color:#8a7a5f}" +
    ".inv-foot{margin-top:16px;border-top:1px dashed #c9b48a;padding-top:10px;font-size:.76rem;color:#8a7a5f;text-align:center}";

  function downloadInvoice(b) {
    var doc = '<!DOCTYPE html><html lang="' + (b.lang === "en" ? "en" : "kn") + '"><head><meta charset="UTF-8">' +
      "<title>" + esc(b.id) + "</title><style>" + INV_CSS + "</style></head><body>" +
      invoiceInner(b) + "</body></html>";
    var blob = new Blob([doc], { type: "text/html;charset=utf-8" });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = "invoice-" + b.id + ".html";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
  }

  /* ---------- render ---------- */
  function render() {
    if (!state.invoice && state.step > 1 && !window.TempleCart.count()) state.step = 1;
    if (!state.ref && !state.invoice) state.ref = makeRef();

    var html;
    if (state.invoice) html = viewInvoice(state.invoice, state.pastView);
    else if (state.step === 1) html = viewCart();
    else if (state.step === 2) html = viewDetails();
    else if (state.step === 3) html = viewPayment();
    else html = viewTxn();

    app.innerHTML = html;
    afterRender();
    saveDraft();

    if (lastStep && lastStep !== state.step) {
      app.scrollIntoView({ behavior: "smooth", block: "start" });
    }
    lastStep = state.step;
  }

  function bindCopy(btn) {
    btn.addEventListener("click", function () {
      var text = btn.getAttribute("data-copy");
      var old = btn.textContent;
      var done = function () {
        btn.textContent = t("ಕಾಪಿ ಆಯ್ತು ✓", "Copied ✓");
        setTimeout(function () { btn.textContent = old; }, 1800);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(done, done);
      } else { done(); }
    });
  }

  function afterRender() {
    // QR code (step 3)
    var box = document.getElementById("qrBox");
    if (box && typeof QRCode !== "undefined") {
      box.innerHTML = "";
      try {
        /* eslint-disable no-new */
        new QRCode(box, {
          text: upiLink(),
          width: 220,
          height: 220,
          colorDark: "#3a1010",
          colorLight: "#ffffff",
          correctLevel: QRCode.CorrectLevel.M
        });
      } catch (e) {
        box.innerHTML = '<div class="upi-id">' + UPI_ID + "</div>";
      }
    }
    app.querySelectorAll("[data-copy]").forEach(bindCopy);
  }

  /* ---------- events ---------- */
  app.addEventListener("click", function (e) {
    var el = e.target.closest && e.target.closest("[data-act]");
    if (!el) return;
    var act = el.getAttribute("data-act");
    var id = el.getAttribute("data-id");
    var items = window.TempleCart.items();
    var i, cur;

    if (act === "inc" || act === "dec") {
      for (i = 0; i < items.length; i++) if (items[i].id === id) { cur = items[i]; break; }
      if (cur) window.TempleCart.setQty(id, act === "inc" ? cur.qty + 1 : cur.qty - 1);
      render();
    } else if (act === "rm") {
      window.TempleCart.remove(id);
      render();
    } else if (act === "clear") {
      window.TempleCart.clear();
      state.ref = "";
      render();
    } else if (act === "add-don") {
      var inp = document.getElementById("donAmt");
      var v = inp ? parseInt(inp.value, 10) : 0;
      if (v && v > 0) {
        window.TempleCart.add({ name: "ದಾನ", sub: "ಐಚ್ಛಿಕ ದಾನ", price: Math.min(v, 10000000) });
        render();
      } else if (inp) {
        inp.focus();
        inp.classList.add("shake");
        setTimeout(function () { inp.classList.remove("shake"); }, 600);
      }
    } else if (act === "to-details") {
      state.step = 2;
      render();
    } else if (act === "back") {
      state.step = Math.max(1, state.step - 1);
      render();
    } else if (act === "paid") {
      state.step = 4;
      render();
    } else if (act === "confirm") {
      var err = validateTxn();
      var errEl = document.getElementById("txnErr");
      if (err) {
        if (errEl) { errEl.textContent = err; errEl.hidden = false; }
        return;
      }
      complete();
    } else if (act === "download") {
      if (state.invoice) downloadInvoice(state.invoice);
    } else if (act === "print") {
      window.print();
    } else if (act === "new-booking") {
      state.invoice = null;
      state.pastView = false;
      state.txn = "";
      state.ref = makeRef();
      state.step = 1;
      clearDraft();
      render();
    } else if (act === "back-cart") {
      state.invoice = null;
      state.pastView = false;
      state.step = 1;
      render();
    } else if (act === "view-past") {
      var idx = parseInt(el.getAttribute("data-i"), 10);
      var past = getBookings();
      if (past[idx]) {
        state.invoice = past[idx];
        state.pastView = true;
        state.step = 5;
        render();
      }
    }
  });

  app.addEventListener("submit", function (e) {
    if (e.target && e.target.id === "detForm") {
      e.preventDefault();
      var err = validateDetails();
      var errEl = document.getElementById("detErr");
      if (err) {
        if (errEl) { errEl.textContent = err; errEl.hidden = false; }
        return;
      }
      state.step = 3;
      if (!state.ref) state.ref = makeRef();
      render();
    }
  });

  document.addEventListener("temple-langchange", render);

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", function () { loadDraft(); render(); });
  } else {
    loadDraft(); render();
  }
})();
