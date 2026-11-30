/* ನಿಚ್ಚಲಮಕ್ಕಿ ಶ್ರೀ ತಿರುಮಲ ವೆಂಕಟರಮಣ ದೇವಸ್ಥಾನ — site scripts */
(function () {
  "use strict";

  /* Mobile navigation */
  var toggle = document.querySelector(".nav-toggle");
  var nav = document.querySelector(".main-nav");
  if (toggle && nav) {
    toggle.addEventListener("click", function () {
      var open = nav.classList.toggle("open");
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
    });
    nav.addEventListener("click", function (e) {
      if (e.target.tagName === "A") {
        nav.classList.remove("open");
        toggle.setAttribute("aria-expanded", "false");
      }
    });
  }

  /* Lightbox for gallery */
  var lightbox = document.querySelector(".lightbox");
  if (lightbox) {
    var lbImg = lightbox.querySelector("img");
    var closeBtn = lightbox.querySelector(".lightbox-close");

    document.querySelectorAll(".gallery-grid a").forEach(function (link) {
      link.addEventListener("click", function (e) {
        e.preventDefault();
        var img = link.querySelector("img");
        if (!img) return;
        lbImg.src = img.src;
        lbImg.alt = img.alt || "";
        lightbox.classList.add("open");
        lightbox.setAttribute("aria-hidden", "false");
        closeBtn.focus();
      });
    });

    function closeLb() {
      lightbox.classList.remove("open");
      lightbox.setAttribute("aria-hidden", "true");
    }
    closeBtn.addEventListener("click", closeLb);
    lightbox.addEventListener("click", function (e) {
      if (e.target === lightbox) closeLb();
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && lightbox.classList.contains("open")) closeLb();
    });
  }

  /* Copy UPI ID helper */
  document.querySelectorAll("[data-copy]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var text = btn.getAttribute("data-copy");
      var done = function () {
        var old = btn.textContent;
        btn.textContent = "ಕಾಪಿ ಆಯ್ತು ✓";
        setTimeout(function () { btn.textContent = old; }, 1800);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(done, done);
      } else {
        done();
      }
    });
  });

  /* Enquiry form (contact page) — saves to temple database via API,
     falls back to WhatsApp when the server is not available */
  var enqForm = document.getElementById("enquiryForm");
  if (enqForm) {
    enqForm.addEventListener("submit", function (e) {
      e.preventDefault();
      var errEl = document.getElementById("enqErr");
      var okEl = document.getElementById("enqOk");
      var lang = document.documentElement.lang === "en" ? "en" : "kn";
      var L = function (kn, en) { return lang === "en" ? en : kn; };
      var name = (document.getElementById("enq-name").value || "").replace(/\s+/g, " ").trim();
      var mobile = (document.getElementById("enq-mobile").value || "").replace(/\D/g, "");
      var subject = (document.getElementById("enq-subject").value || "").trim();
      var message = (document.getElementById("enq-message").value || "").trim();

      var err = "";
      if (name.length < 2) err = L("ದಯವಿಟ್ಟು ಸರಿಯಾದ ಹೆಸರು ನಮೂದಿಸಿ.", "Please enter a valid name.");
      else if (!/^[6-9]\d{9}$/.test(mobile)) err = L("ದಯವಿಟ್ಟು ಸರಿಯಾದ 10 ಅಂಕಿಯ ಮೊಬೈಲ್ ಸಂಖ್ಯೆ ನಮೂದಿಸಿ.", "Please enter a valid 10-digit mobile number.");
      else if (message.length < 5) err = L("ದಯವಿಟ್ಟು ಸಂದೇಶ ಬರೆಯಿರಿ.", "Please write a message.");
      if (err) { okEl.hidden = true; errEl.textContent = err; errEl.hidden = false; return; }
      errEl.hidden = true;

      var showOk = function (text) {
        okEl.textContent = text;
        okEl.hidden = false;
        enqForm.reset();
      };
      var submit = function () {
        showOk(L("✓ ನಿಮ್ಮ ಸಂದೇಶ ಕಳುಹಿಸಲಾಗಿದೆ — ನಾವು ಬೇಗ ಸಂಪರ್ಕಿಸುತ್ತೇವೆ.",
          "✓ Your message has been sent — we will contact you soon."));
      };

      if (typeof fetch === "function") {
        fetch("/api/enquiries", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name: name, mobile: mobile, subject: subject, message: message })
        }).then(function (r) {
          if (r.ok) return r.json();
          throw new Error("fail");
        }).then(function (j) {
          if (j && j.ok) submit();
          else throw new Error("fail");
        }).catch(function () {
          /* no server (static hosting): hand the message to WhatsApp instead */
          var txt = encodeURIComponent(name + " / " + mobile + (subject ? " / " + subject : "") + "\n" + message);
          window.open("https://wa.me/919353128863?text=" + txt, "_blank", "noopener");
          showOk(L("ವಾಟ್ಸಾಪ್‌ನಲ್ಲಿ ಕಳುಹಿಸಲಾಗಿದೆ ✓", "Sent via WhatsApp ✓"));
        });
      } else {
        submit();
      }
    });
  }

  /* Footer year */
  var yr = document.getElementById("year");
  if (yr) yr.textContent = new Date().getFullYear();
})();
