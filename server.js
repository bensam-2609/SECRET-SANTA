// Secret Santa server — zero dependencies, Node 18+. Run: node server.js
const http = require("http"), fs = require("fs"), path = require("path"), crypto = require("crypto");
const PORT = process.env.PORT || 3000;
const FILE = process.env.DATA_FILE || path.join(__dirname, "data.json");
let db = { names: [], pairs: {}, claimed: {}, locked: false, salt: "", hash: "", gen: 0 };
try { db = Object.assign(db, JSON.parse(fs.readFileSync(FILE, "utf8"))); } catch (e) {}
const save = () => { fs.writeFileSync(FILE + ".tmp", JSON.stringify(db)); fs.renameSync(FILE + ".tmp", FILE); };
const hashPw = (p, s) => crypto.scryptSync(p, s, 32).toString("hex");
const okPw = p => {
  if (!db.hash || typeof p !== "string") return false;
  return crypto.timingSafeEqual(Buffer.from(hashPw(p, db.salt), "hex"), Buffer.from(db.hash, "hex"));
};
const sleep = ms => new Promise(r => setTimeout(r, ms));
function makePairs(names) {
  const a = names.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = crypto.randomInt(i + 1); [a[i], a[j]] = [a[j], a[i]]; }
  const m = {}; a.forEach((n, i) => m[n] = a[(i + 1) % a.length]); return m;
}
const send = (res, code, obj) => { res.writeHead(code, { "Content-Type": "application/json", "Cache-Control": "no-store" }); res.end(JSON.stringify(obj)); };
const body = req => new Promise((ok, no) => {
  let d = ""; req.on("data", c => { d += c; if (d.length > 1e5) { req.destroy(); no(); } });
  req.on("end", () => { try { ok(JSON.parse(d || "{}")); } catch (e) { ok({}); } });
});
async function admin(res, b) {
  if (okPw(b.password)) return true;
  await sleep(500); send(res, 401, { error: "Wrong password" }); return false;
}
http.createServer(async (req, res) => {
  try {
    const url = req.url.split("?")[0];
    if (req.method === "GET" && (url === "/" || url === "/index.html")) {
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" });
      return res.end(fs.readFileSync(path.join(__dirname, "index.html")));
    }
    if (req.method === "GET" && url === "/api/status")
      return send(res, 200, { locked: db.locked, hasAdmin: !!db.hash, gen: db.gen,
        names: db.locked ? db.names.map(n => ({ name: n, claimed: !!db.claimed[n] })) : [] });
    if (req.method !== "POST") return send(res, 404, { error: "Not found" });
    const b = await body(req);

    if (url === "/api/setup") {
      if (db.hash) { if (!(await admin(res, b))) return; }
      const names = [...new Set((Array.isArray(b.names) ? b.names : []).map(n => String(n).trim().slice(0, 30)).filter(Boolean))];
      if (names.length < 3) return send(res, 400, { error: "Add at least 3 names" });
      if (!db.hash) {
        if (typeof b.password !== "string" || b.password.length < 4) return send(res, 400, { error: "Password must be at least 4 characters" });
        db.salt = crypto.randomBytes(16).toString("hex"); db.hash = hashPw(b.password, db.salt);
      }
      db.names = names; db.pairs = makePairs(names); db.claimed = {}; db.locked = true; db.gen++;
      save(); return send(res, 200, { ok: true });
    }
    if (url === "/api/reveal") {
      if (!db.locked || !db.pairs[b.name]) return send(res, 400, { error: "Unknown name" });
      if (db.claimed[b.name]) return send(res, 409, { error: "This name has already been revealed. Ask the organizer if you lost it." });
      db.claimed[b.name] = true; save();
      return send(res, 200, { target: db.pairs[b.name], gen: db.gen });
    }
    if (url === "/api/admin/pairs") {
      if (!(await admin(res, b))) return;
      return send(res, 200, { locked: db.locked, names: db.names, pairs: db.pairs, claimed: db.claimed });
    }
    if (url === "/api/admin/release") {
      if (!(await admin(res, b))) return;
      delete db.claimed[b.name]; save(); return send(res, 200, { ok: true });
    }
    if (url === "/api/admin/reset") {
      if (!(await admin(res, b))) return;
      db.pairs = {}; db.claimed = {}; db.locked = false; db.gen++; save();
      return send(res, 200, { names: db.names });
    }
    send(res, 404, { error: "Not found" });
  } catch (e) { send(res, 500, { error: "Server error" }); }
}).listen(PORT, () => console.log("Secret Santa running on http://localhost:" + PORT));
