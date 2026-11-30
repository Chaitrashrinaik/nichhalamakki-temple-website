# ನಿಚ್ಚಲಮಕ್ಕಿ ಶ್ರೀ ತಿರುಮಲ ವೆಂಕಟರಮಣ ದೇವಸ್ಥಾನ — ಅಧಿಕೃತ ಜಾಲತಾಣ

**ಶ್ರೀ ನಿಚ್ಚಲಮಕ್ಕಿ ತಿರುಮಲ ವೆಂಕಟರಮಣ ದೇವಸ್ಥಾನ, ಆಸರಕೇರಿ, ಭಟ್ಕಳ**

Static temple website (HTML/CSS/JS) — no build step, no dependencies. Open `index.html` in any browser.

---

## 📁 ಫೈಲ್ ರಚನೆ

```
nichhalamakki-temple-website/
├── index.html        ← ಮುಖಪುಟ (home)
├── seva.html         ← ಸೇವೆ ಮತ್ತು ದಾನ (full 40+ seva list + UPI payment)
├── booking.html      ← ಸೇವೆ ಬುಕಿಂಗ್ (cart → details → QR payment → transaction ID → invoice)
├── about.html        ← ದೇವಸ್ಥಾನದ ಬಗ್ಗೆ (history, facilities, festivals, map)
├── gallery.html      ← ಫೋಟೊ ಗ್ಯಾಲರಿ (lightbox gallery)
├── contact.html      ← ಸಂಪರ್ಕ (address, phone, WhatsApp, UPI, map)
├── css/style.css     ← ಎಲ್ಲಾ ವಿನ್ಯಾಸ (design system)
├── js/main.js        ← ಮೆನು, ಲೈಟ್‌ಬಾಕ್ಸ್, UPI copy
├── js/i18n.js        ← ಕನ್ನಡ ⇄ English ಭಾಷಾ ಟಾಗಲ್ ಎಂಜಿನ್
├── js/dict1..5.js    ← ಅನುವಾದ ನಿಘಂಟುಗಳು (258+ ಸ್ಟ್ರಿಂಗ್‌ಗಳು)
├── js/cart.js        ← ಕಾರ್ಟ್ (localStorage) + ಭಾಷಾ ಸಹಾಯಕ
├── js/booking.js     ← 5-ಹಂತದ ಬುಕಿಂಗ್ ವಿಝಾರ್ಡ್ + ಇನ್‌ವಾಯ್ಸ್
├── js/qrcode.min.js  ← ಸ್ಥಳೀಯ QR ಜನರೇಟರ್ (self-hosted, 20KB)
├── images/           ← ದೇವರ 8 ಫೋಟೊಗಳು
├── sitemap.xml       ← SEO sitemap
├── robots.txt
└── README.md
```

## 🛒 ಆನ್‌ಲೈನ್ ಸೇವಾ ಬುಕಿಂಗ್ (booking.html)

**ಹಂತ 1 — ಕಾರ್ಟ್:** `seva.html` ನಲ್ಲಿ ಪ್ರತಿ ಸೇವೆಯ ಪಕ್ಕದ "ಕಾರ್ಟ್‌ಗೆ ಸೇರಿಸಿ" ಬಟನ್ → ಹೆಡರ್‌ನ 🛒 ಐಕಾನ್‌ನಲ್ಲಿ ಸಂಖ್ಯೆ. ಪ್ರಮಾಣ ±, ತೆಗೆದುಹಾಕುವಿಕೆ, ಐಚ್ಛಿಕ "ಇತರ ದಾನ".
**ಹಂತ 2 — ವಿವರಗಳು:** ಹೆಸರು*, ಮೊಬೈಲ್* (ವೈದ್ಯಕೀಯ ಪರಿಶೀಲನೆ), ಗೋತ್ರ, ನಕ್ಷತ್ರ, ದಿನಾಂಕ, ವಿಳಾಸ, ಗಮನಿಸೆ.
**ಹಂತ 3 — QR ಪಾವತಿ:** UPI QR (ಸ್ಥಳೀಯವಾಗಿ ಜನರೇಟ್) + UPI ಐಡಿ ಕಾಪಿ + ಬುಕಿಂಗ್ ಉಲ್ಲೇಖ (NVT-YYMMDD-XXXX).
**ಹಂತ 4 — ಟ್ರಾನ್ಸಾಕ್ಷನ್ ಐಡಿ:** UTR ನಮೂದಿಸಿ (6-32 ಅಕ್ಷರ) + ಪಾವತಿ ಸ್ಕ್ರೀನ್‌ಶಾಟ್ WhatsApp.
**ಹಂತ 5 — ಇನ್‌ವಾಯ್ಸ್:** ಡೌನ್‌ಲೋಡ್ (.html ಫೈಲ್), ಪ್ರಿಂಟ್/PDF, WhatsApp ಸಾರಾಂಶ, ಕಳೆದ ಬುಕಿಂಗ್‌ಗಳು.

> ⚠️ **ಬ್ಯಾಕೆಂಡ್ ಇಲ್ಲ:** ಎಲ್ಲಾ ಡೇಟಾ ಬ್ರೌಸರ್‌ನ localStorage ನಲ್ಲಿ ಉಳಿಯುತ್ತದೆ. ಬುಕಿಂಗ್ ದೇವಸ್ಥಾನಕ್ಕೆ ತಲುಪಲು ಭಕ್ತರು WhatsApp ಮೂಲಕ ಸಾರಾಂಶ/ಸ್ಕ್ರೀನ್‌ಶಾಟ್ ಕಳುಹಿಸುತ್ತಾರೆ. ನಿಜವಾದ ಆನ್‌ಲೈನ್ ಬುಕಿಂಗ್‌ಗೆ backend (form service ಅಥವಾ server) ಬೇಕು.

## ▶️ ಲೋಕಲ್‌ನಲ್ಲಿ ನೋಡುವುದು

ಫೋಲ್ಡರ್ ತೆರೆದು `index.html` ಡಬಲ್-ಕ್ಲಿಕ್ ಮಾಡಿ — ಅಥವಾ:

```powershell
cd "nichhalamakki-temple-website"
python -m http.server 8080
# ಬ್ರೌಸರ್‌ನಲ್ಲಿ http://localhost:8080 ತೆರೆಯಿರಿ
```

## 🌐 ವೆಬ್‌ನಲ್ಲಿ ಪ್ರಕಟಿಸುವುದು (ಉಚಿತ)

**Netlify (ಸುಲಭವಾದದು):**
1. https://app.netlify.com/drop ತೆರೆಯಿರಿ
2. ಈ ಫೋಲ್ಡರ್ ಅನ್ನು ಡ್ರ್ಯಾಗ್ ಮಾಡಿ ಬಿಡಿ — ತಕ್ಷಣ ಲಿಂಕ್ ಸಿಗುತ್ತದೆ

**GitHub Pages:**
1. GitHub ನಲ್ಲಿ ಹೊಸ repo ಮಾಡಿ ಫೈಲ್‌ಗಳನ್ನು push ಮಾಡಿ
2. Settings → Pages → Source: `main` branch → Save

**Vercel:** repo ಅನ್ನು import ಮಾಡಿ — auto-deploy.

## ⚙️ ಪ್ರಕಟಿಸುವ ಮೊದಲು ಬದಲಾಯಿಸಬೇಕಾದವು

| ಎಲ್ಲಿ | ಏನು ಬದಲಾಯಿಸಬೇಕು |
|---|---|
| `index.html`, `seva.html`, `booking.html`, `about.html`, `contact.html`, `gallery.html` | `nichchalamakki-temple.example` ಅನ್ನು ನಿಮ್ಮ ನಿಜವಾದ ಡೊಮೇನ್ ಹೆಸರಿನಿಂದ ಬದಲಾಯಿಸಿ (canonical + sitemap + OG URLs) |
| `sitemap.xml` | `https://nichchalamakki-temple.example` → ನಿಮ್ಮ ಡೊಮೇನ್ |
| `robots.txt` | Sitemap URL → ನಿಮ್ಮ ಡೊಮೇನ್ |
| `index.html` footer + `contact.html` | ಸಾಮಾಜಿಕ ಮಾಧ್ಯಮ ಲಿಂಕ್‌ಗಳು (YouTube/Facebook) ಈಗ ಸಾಮಾನ್ಯ URL — ನಿಜವಾದ ಪುಟಗಳಿಗೆ ಬದಲಾಯಿಸಿ |
| `about.html` | ಉತ್ಸವ ದಿನಾಂಕಗಳು ಸೇರಿಸಿ (ನೀಡಿದ ಮಾಹಿತಿಯಲ್ಲಿ ದಿನಾಂಕಗಳಿಲ್ಲ) |
| ಇಮೇಲ್ | ಇಮೇಲ್ ವಿಳಾಸ ನೀಡಿಲ್ಲ — ಇದ್ದರೆ header/footer ಗೆ ಸೇರಿಸಿ |

## 📝 ವಿಷಯ ನವೀಕರಿಸುವುದು

- **ಸೇವಾ ಶುಲ್ಕ** → `seva.html` ನಲ್ಲಿ `₹` ಮೌಲ್ಯಗಳು
- **ಘೋಷಣೆಗಳು / ಹೊಸ ಸೇವೆಗಳು** → `index.html` + `seva.html` ನ `announce` ವಿಭಾಗ
- **ಫೋಟೊ** → `images/` ಫೋಲ್ಡರ್‌ಗೆ ಹೊಸ ಫೋಟೊ ಸೇರಿಸಿ, `gallery.html` + `index.html` ನಲ್ಲಿ `<a><img>` ಸೇರಿಸಿ
- **UPI ಐಡಿ / ಫೋನ್** → ಎಲ್ಲಾ HTML ಫೈಲ್‌ಗಳಲ್ಲಿ `nichhalamakkishreevenkatramanadevastana@sbi` ಮತ್ತು `919353128863` ಹುಡುಕಿ-ಬದಲಾಯಿಸಿ

## ✅ ಈ ಸೈಟ್‌ನಲ್ಲಿ ಏನಿದೆ (reference site ನ ತಪ್ಪುಗಳಿಲ್ಲ)

- ✅ `sitemap.xml` + `robots.txt` ಇವೆ (reference site ನಲ್ಲಿ 404 ಆಗಿತ್ತು)
- ✅ Canonical URL, Open Graph, Twitter card, JSON-LD `PlaceOfWorship` schema
- ✅ ಎಲ್ಲಾ ಫೋಟೊಗಳಿಗೆ alt ಪಠ್ಯ
- ✅ ಯಾವುದೇ ಹೊರ ಕೆಟ್ಟ scripts ಇಲ್ಲ (lylhelp-style broken cert script ಇಲ್ಲ)
- ✅ `NaN.NaN.NaN` date bug ಇಲ್ಲ — ಯಾವುದೇ client-side date rendering ಇಲ್ಲ
- ✅ WCAG contrast + 44px touch targets + skip-link + keyboard-friendly lightbox
- ✅ Mobile responsive (hamburger menu)
- ✅ ಕನ್ನಡ ⇄ English ಭಾಷಾ ಟಾಗಲ್ (navbar, localStorage ನಲ್ಲಿ ನೆನಪಿಡುತ್ತದೆ, 258+ ಸ್ಟ್ರಿಂಗ್‌ಗಳ ಅನುವಾದ)
- ✅ ಆನ್‌ಲೈನ್ ಸೇವಾ ಬುಕಿಂಗ್ + UPI QR + ಇನ್‌ವಾಯ್ಸ್ ಡೌನ್‌ಲೋಡ್ (ಯಾವುದೇ ಹೊರ scripts ಇಲ್ಲ)
