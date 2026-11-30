/* ==========================================================================
   ನಿಚ್ಚಲಮಕ್ಕಿ ಶ್ರೀ ತಿರುಮಲ ವೆಂಕಟರಮಣ ದೇವಸ್ಥಾನ — temple server
   Static site + bookings/enquiries API + admin login
   Node >= 22.5 (uses built-in node:sqlite — zero npm dependencies)

   Run:   node server.js
   Env:   PORT=8080  ADMIN_USER=admin  ADMIN_PASSWORD=temple@2026
   DB:    data/temple.db  (SQLite, WAL mode — back up this file)
   ========================================================================== */
"use strict";

const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { DatabaseSync } = require("node:sqlite");

const PORT = Number(process.env.PORT) || 8080;
const ROOT = __dirname;
const DATA_DIR = path.join(ROOT, "data");
const SESSION_MS = 12 * 60 * 60 * 1000; // 12 hours

/* ---------------------------------------------------------------- database */
fs.mkdirSync(DATA_DIR, { recursive: true });
const db = new DatabaseSync(path.join(DATA_DIR, "temple.db"));

db.exec(`
PRAGMA journal_mode = WAL;
CREATE TABLE IF NOT EXISTS admins (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT UNIQUE NOT NULL,
  pass_hash TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY,
  admin_id INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS bookings (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ref TEXT UNIQUE NOT NULL,
  created_at TEXT NOT NULL,
  lang TEXT DEFAULT 'kn',
  name TEXT NOT NULL,
  mobile TEXT NOT NULL,
  gotra TEXT DEFAULT '',
  nakshatra TEXT DEFAULT '',
  seva_date TEXT DEFAULT '',
  address TEXT DEFAULT '',
  notes TEXT DEFAULT '',
  items_json TEXT NOT NULL,
  total INTEGER NOT NULL,
  txn TEXT DEFAULT '',
  status TEXT DEFAULT 'pending',
  source TEXT DEFAULT 'web',
  admin_note TEXT DEFAULT ''
);
CREATE TABLE IF NOT EXISTS enquiries (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  created_at TEXT NOT NULL,
  name TEXT NOT NULL,
  mobile TEXT DEFAULT '',
  subject TEXT DEFAULT '',
  message TEXT NOT NULL,
  read INTEGER DEFAULT 0
);
`);

/* ------------------------------------------------------------ auth helpers */
function nowIso() { return new Date().toISOString(); }

function hashPassword(password, salt) {
  salt = salt || crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(String(password), salt, 64).toString("hex");
  return salt + ":" + hash;
}
function verifyPassword(password, stored) {
  const parts = String(stored || "").split(":");
  if (parts.length !== 2) return false;
  const test = crypto.scryptSync(String(password), parts[0], 64);
  const orig = Buffer.from(parts[1], "hex");
  return orig.length === test.length && crypto.timingSafeEqual(orig, test);
}

const ADMIN_USER = process.env.ADMIN_USER || "admin";
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "temple@2026";
if (!db.prepare("SELECT id FROM admins WHERE username = ?").get(ADMIN_USER)) {
  db.prepare("INSERT INTO admins (username, pass_hash, created_at) VALUES (?, ?, ?)")
    .run(ADMIN_USER, hashPassword(ADMIN_PASSWORD), nowIso());
  console.log('[seed] created admin user "' + ADMIN_USER + '" (change the password after first login)');
}

function createSession(adminId) {
  const token = crypto.randomBytes(32).toString("hex");
  db.prepare("INSERT INTO sessions (token, admin_id, expires_at) VALUES (?, ?, ?)")
    .run(token, adminId, Date.now() + SESSION_MS);
  return token;
}
function adminFromToken(token) {
  if (!token) return null;
  const row = db.prepare(
    "SELECT s.expires_at, a.id, a.username FROM sessions s JOIN admins a ON a.id = s.admin_id WHERE s.token = ?"
  ).get(token);
  if (!row) return null;
  if (row.expires_at < Date.now()) {
    db.prepare("DELETE FROM sessions WHERE token = ?").run(token);
    return null;
  }
  return { id: row.id, username: row.username };
}
function cookieToken(req) {
  const raw = req.headers.cookie || "";
  for (const part of raw.split(";")) {
    const i = part.indexOf("=");
    if (i > -1 && part.slice(0, i).trim() === "temple_admin") return part.slice(i + 1).trim();
  }
  return null;
}

/* login rate limit (per IP): 5 fails -> 10 minute lock */
const attempts = new Map();
function locked(ip) {
  const a = attempts.get(ip);
  return !!(a && a.until > Date.now());
}
function loginFailed(ip) {
  const a = attempts.get(ip) || { count: 0, until: 0 };
  a.count += 1;
  if (a.count >= 5) { a.count = 0; a.until = Date.now() + 10 * 60 * 1000; }
  attempts.set(ip, a);
}
function loginOk(ip) { attempts.delete(ip); }

/* ----------------------------------------------------------- validation --- */
function clean(s, max) {
  return String(s == null ? "" : s).replace(/\s+/g, " ").trim().slice(0, max || 500);
}
function cleanMultiline(s, max) {
  return String(s == null ? "" : s).replace(/\r/g, "").trim().slice(0, max || 4000);
}

function validateBooking(body) {
  const errors = [];
  const out = {};

  out.name = clean(body.name, 100);
  if (out.name.length < 2) errors.push("name");

  out.mobile = String(body.mobile == null ? "" : body.mobile).replace(/\D/g, "");
  if (!/^[6-9]\d{9}$/.test(out.mobile)) errors.push("mobile");

  out.gotra = clean(body.gotra, 80);
  out.nakshatra = clean(body.nakshatra, 80);
  out.seva_date = /^\d{4}-\d{2}-\d{2}$/.test(String(body.date || "")) ? String(body.date) : "";
  out.address = cleanMultiline(body.address, 300);
  out.notes = cleanMultiline(body.notes, 500);
  out.lang = body.lang === "en" ? "en" : "kn";
  out.txn = clean(body.txn, 40).replace(/\s+/g, "");
  if (out.txn && !/^[A-Za-z0-9]{6,40}$/.test(out.txn)) errors.push("txn");

  const rawItems = Array.isArray(body.items) ? body.items : [];
  out.items = [];
  for (const it of rawItems.slice(0, 40)) {
    const name = clean(it && it.name, 120);
    if (!name) continue;
    const price = Math.max(0, Math.min(10000000, Math.round(Number(it.price) || 0)));
    const qty = Math.max(1, Math.min(99, Math.round(Number(it.qty) || 1)));
    out.items.push({ name: name, sub: clean(it && it.sub, 160), price: price, qty: qty });
  }
  if (!out.items.length) errors.push("items");

  /* total is always recomputed server-side — never trusted from the client */
  out.total = out.items.reduce((n, i) => n + i.price * i.qty, 0);

  const src = String(body.source || "");
  out.source = src === "admin" ? "admin" : "web";
  out.status = body.status === "verified" || body.status === "cancelled" ? body.status : "pending";
  out.admin_note = clean(body.admin_note, 300);

  return { errors: errors, booking: out };
}

function makeRef() {
  const d = new Date();
  const p = (n) => (n < 10 ? "0" : "") + n;
  let ref;
  do {
    ref = "NVT-" + String(d.getFullYear()).slice(2) + p(d.getMonth() + 1) + p(d.getDate()) +
      "-" + String(Math.floor(1000 + Math.random() * 9000));
  } while (db.prepare("SELECT 1 FROM bookings WHERE ref = ?").get(ref));
  return ref;
}
function storeBooking(v) {
  let ref = clean(v.ref, 30).replace(/\s+/g, "").toUpperCase();
  if (!/^NVT-[A-Z0-9-]{4,24}$/.test(ref) || db.prepare("SELECT 1 FROM bookings WHERE ref = ?").get(ref)) {
    ref = makeRef();
  }
  db.prepare(
    "INSERT INTO bookings (ref, created_at, lang, name, mobile, gotra, nakshatra, seva_date, address, notes, items_json, total, txn, status, source, admin_note)" +
    " VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
  ).run(ref, nowIso(), v.lang, v.name, v.mobile, v.gotra, v.nakshatra, v.seva_date,
    v.address, v.notes, JSON.stringify(v.items), v.total, v.txn, v.status, v.source, v.admin_note);
  return db.prepare("SELECT * FROM bookings WHERE ref = ?").get(ref);
}
function rowBooking(r) {
  let items = [];
  try { items = JSON.parse(r.items_json); } catch (e) {}
  return {
    id: r.id, ref: r.ref, created_at: r.created_at, lang: r.lang,
    details: {
      name: r.name, mobile: r.mobile, gotra: r.gotra, nakshatra: r.nakshatra,
      date: r.seva_date, address: r.address, notes: r.notes
    },
    items: items, total: r.total, txn: r.txn, status: r.status,
    source: r.source, admin_note: r.admin_note
  };
}

/* ------------------------------------------------------------ http helpers */
function json(res, code, obj) {
  const data = JSON.stringify(obj);
  res.writeHead(code, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store"
  });
  res.end(data);
}
function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on("data", (c) => {
      size += c.length;
      if (size > 512 * 1024) { reject(new Error("too large")); req.destroy(); return; }
      chunks.push(c);
    });
    req.on("end", () => {
      if (!chunks.length) return resolve({});
      try { resolve(JSON.parse(Buffer.concat(chunks).toString("utf8"))); }
      catch (e) { reject(new Error("bad json")); }
    });
    req.on("error", reject);
  });
}

/* ------------------------------------------------------------- api: auth --- */
async function apiLogin(req, res) {
  const ip = req.socket.remoteAddress || "?";
  if (locked(ip)) return json(res, 429, { ok: false, error: "locked" });
  const body = await readBody(req);
  const username = clean(body.username, 60).toLowerCase();
  const row = db.prepare("SELECT * FROM admins WHERE username = ?").get(username);
  if (!row || !verifyPassword(body.password || "", row.pass_hash)) {
    loginFailed(ip);
    return json(res, 401, { ok: false, error: "invalid" });
  }
  loginOk(ip);
  db.prepare("DELETE FROM sessions WHERE expires_at < ?").run(Date.now());
  const token = createSession(row.id);
  res.setHeader("Set-Cookie", "temple_admin=" + token + "; HttpOnly; SameSite=Lax; Path=/; Max-Age=" +
    Math.floor(SESSION_MS / 1000) + "; " + (req.headers["x-forwarded-proto"] === "https" ? "Secure" : ""));
  json(res, 200, { ok: true, user: { username: row.username } });
}
function apiLogout(req, res) {
  const token = cookieToken(req);
  if (token) db.prepare("DELETE FROM sessions WHERE token = ?").run(token);
  res.setHeader("Set-Cookie", "temple_admin=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0");
  json(res, 200, { ok: true });
}
function apiMe(req, res) {
  const admin = adminFromToken(cookieToken(req));
  if (!admin) return json(res, 401, { ok: false, error: "auth" });
  json(res, 200, { ok: true, user: { username: admin.username } });
}
async function apiPassword(req, res) {
  const admin = adminFromToken(cookieToken(req));
  if (!admin) return json(res, 401, { ok: false, error: "auth" });
  const body = await readBody(req);
  const row = db.prepare("SELECT * FROM admins WHERE id = ?").get(admin.id);
  if (!verifyPassword(body.old || "", row.pass_hash)) return json(res, 400, { ok: false, error: "old" });
  const nw = String(body.next || "");
  if (nw.length < 8) return json(res, 400, { ok: false, error: "short" });
  db.prepare("UPDATE admins SET pass_hash = ? WHERE id = ?").run(hashPassword(nw), admin.id);
  json(res, 200, { ok: true });
}

/* -------------------------------------------------------------- api: data -- */
async function publicBooking(req, res) {
  const body = await readBody(req);
  const v = validateBooking(body);
  if (v.errors.length) return json(res, 400, { ok: false, errors: v.errors });
  const saved = storeBooking(v.booking);
  json(res, 201, { ok: true, ref: saved.ref, id: saved.id });
}
function adminGuard(req, res) {
  const admin = adminFromToken(cookieToken(req));
  if (!admin) { json(res, 401, { ok: false, error: "auth" }); return null; }
  return admin;
}
function listBookings(req, res) {
  if (!adminGuard(req, res)) return;
  const rows = db.prepare("SELECT * FROM bookings ORDER BY id DESC LIMIT 500").all();
  json(res, 200, { ok: true, bookings: rows.map(rowBooking) });
}
async function adminBooking(req, res) {
  if (!adminGuard(req, res)) return;
  const body = await readBody(req);
  const v = validateBooking(Object.assign({}, body, { source: "admin" }));
  if (v.errors.length) return json(res, 400, { ok: false, errors: v.errors });
  const saved = storeBooking(v.booking);
  json(res, 201, { ok: true, ref: saved.ref, id: saved.id });
}
async function patchBooking(req, res, id) {
  if (!adminGuard(req, res)) return;
  const body = await readBody(req);
  const row = db.prepare("SELECT * FROM bookings WHERE id = ?").get(id);
  if (!row) return json(res, 404, { ok: false, error: "notfound" });
  const status = body.status;
  const note = body.admin_note;
  if (status !== undefined) {
    if (!["pending", "verified", "cancelled"].includes(status)) return json(res, 400, { ok: false, error: "status" });
    db.prepare("UPDATE bookings SET status = ? WHERE id = ?").run(status, id);
  }
  if (note !== undefined) db.prepare("UPDATE bookings SET admin_note = ? WHERE id = ?").run(clean(note, 300), id);
  if (body.txn !== undefined) {
    const txn = clean(body.txn, 40).replace(/\s+/g, "");
    if (txn && !/^[A-Za-z0-9]{6,40}$/.test(txn)) return json(res, 400, { ok: false, error: "txn" });
    db.prepare("UPDATE bookings SET txn = ? WHERE id = ?").run(txn, id);
  }
  json(res, 200, { ok: true });
}
function deleteBooking(req, res, id) {
  if (!adminGuard(req, res)) return;
  db.prepare("DELETE FROM bookings WHERE id = ?").run(id);
  json(res, 200, { ok: true });
}
function listEnquiries(req, res) {
  if (!adminGuard(req, res)) return;
  const rows = db.prepare("SELECT * FROM enquiries ORDER BY id DESC LIMIT 500").all();
  json(res, 200, {
    ok: true,
    enquiries: rows.map((r) => ({
      id: r.id, created_at: r.created_at, name: r.name, mobile: r.mobile,
      subject: r.subject, message: r.message, read: !!r.read
    }))
  });
}
async function publicEnquiry(req, res) {
  const body = await readBody(req);
  const name = clean(body.name, 100);
  const mobile = String(body.mobile == null ? "" : body.mobile).replace(/\D/g, "");
  const message = cleanMultiline(body.message, 1000);
  const errors = [];
  if (name.length < 2) errors.push("name");
  if (!/^[6-9]\d{9}$/.test(mobile)) errors.push("mobile");
  if (message.length < 5) errors.push("message");
  if (errors.length) return json(res, 400, { ok: false, errors: errors });
  db.prepare("INSERT INTO enquiries (created_at, name, mobile, subject, message) VALUES (?, ?, ?, ?, ?)")
    .run(nowIso(), name, mobile, clean(body.subject, 150), message);
  json(res, 201, { ok: true });
}
async function patchEnquiry(req, res, id) {
  if (!adminGuard(req, res)) return;
  const body = await readBody(req);
  if (body.read !== undefined) db.prepare("UPDATE enquiries SET read = ? WHERE id = ?").run(body.read ? 1 : 0, id);
  json(res, 200, { ok: true });
}
function deleteEnquiry(req, res, id) {
  if (!adminGuard(req, res)) return;
  db.prepare("DELETE FROM enquiries WHERE id = ?").run(id);
  json(res, 200, { ok: true });
}

/* ------------------------------------------------------------ static files - */
const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png",
  ".webp": "image/webp", ".gif": "image/gif", ".svg": "image/svg+xml",
  ".ico": "image/x-icon", ".xml": "application/xml; charset=utf-8",
  ".txt": "text/plain; charset=utf-8", ".woff2": "font/woff2", ".pdf": "application/pdf"
};
function serveStatic(req, res, urlPath) {
  let p = decodeURIComponent(urlPath);
  if (p === "/") p = "/index.html";
  const abs = path.normalize(path.join(ROOT, p));
  if (abs !== ROOT && !abs.startsWith(ROOT + path.sep)) return sendCode(res, 404);
  const rel = path.relative(ROOT, abs);
  if (rel.toLowerCase().startsWith("data" + path.sep)) return sendCode(res, 403);
  if ([".db", ".db-wal", ".db-shm"].includes(path.extname(abs).toLowerCase())) return sendCode(res, 403);
  if (path.basename(abs) === "server.js") return sendCode(res, 403);

  fs.stat(abs, (err, st) => {
    if (err || !st.isFile()) return sendCode(res, 404);
    const type = MIME[path.extname(abs).toLowerCase()] || "application/octet-stream";
    const head = { "Content-Type": type, "Content-Length": st.size };
    if (path.basename(abs) === "admin.html") head["Cache-Control"] = "no-store";
    res.writeHead(200, head);
    if (req.method === "HEAD") return res.end();
    fs.createReadStream(abs).pipe(res);
  });
}
function sendCode(res, code) {
  res.writeHead(code, { "Content-Type": "text/plain; charset=utf-8" });
  res.end(code === 404 ? "404 Not Found" : String(code));
}

/* ------------------------------------------------------------- router ----- */
const server = http.createServer(async (req, res) => {
  let url;
  try { url = new URL(req.url, "http://localhost"); }
  catch (e) { return sendCode(res, 400); }
  const p = url.pathname;
  const method = req.method;

  try {
    /* auth */
    if (p === "/api/auth/login" && method === "POST") return await apiLogin(req, res);
    if (p === "/api/auth/logout" && method === "POST") return apiLogout(req, res);
    if (p === "/api/auth/me" && method === "GET") return apiMe(req, res);
    if (p === "/api/auth/password" && method === "POST") return await apiPassword(req, res);

    /* public */
    if (p === "/api/bookings" && method === "POST") return await publicBooking(req, res);
    if (p === "/api/enquiries" && method === "POST") return await publicEnquiry(req, res);

    /* admin */
    if (p === "/api/bookings" && method === "GET") return listBookings(req, res);
    if (p === "/api/admin/bookings" && method === "POST") return await adminBooking(req, res);
    let m = /^\/api\/bookings\/(\d+)$/.exec(p);
    if (m && method === "PATCH") return await patchBooking(req, res, Number(m[1]));
    if (m && method === "DELETE") return deleteBooking(req, res, Number(m[1]));

    if (p === "/api/enquiries" && method === "GET") return listEnquiries(req, res);
    m = /^\/api\/enquiries\/(\d+)$/.exec(p);
    if (m && method === "PATCH") return await patchEnquiry(req, res, Number(m[1]));
    if (m && method === "DELETE") return deleteEnquiry(req, res, Number(m[1]));

    if (p.startsWith("/api/")) return json(res, 404, { ok: false, error: "route" });

    if (method === "GET" || method === "HEAD") return serveStatic(req, res, p);
    sendCode(res, 405);
  } catch (e) {
    const msg = String(e && e.message);
    if (msg === "bad json") return json(res, 400, { ok: false, error: "json" });
    if (msg === "too large") return json(res, 413, { ok: false, error: "size" });
    console.error("[error]", method, p, msg);
    json(res, 500, { ok: false, error: "server" });
  }
});

server.listen(PORT, "0.0.0.0", () => {
  console.log("◆ ನಿಚ್ಚಲಮಕ್ಕಿ ದೇವಸ್ಥಾನ server → http://localhost:" + PORT);
  console.log("◆ admin panel    → http://localhost:" + PORT + "/admin.html");
  console.log("◆ database       → data/temple.db");
});
