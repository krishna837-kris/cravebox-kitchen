const crypto = require("node:crypto");
const { db } = require("../db/database");

const SESSION_COOKIE = "hd_session";
const SESSION_DAYS = 7;

function parseCookies(cookieHeader = "") {
  const result = {};
  for (const part of String(cookieHeader).split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) result[key] = decodeURIComponent(val);
  }
  return result;
}

function attachUser(req, _res, next) {
  const cookies = parseCookies(req.headers.cookie);
  const token = cookies[SESSION_COOKIE];
  req.user = null;
  req.sessionToken = null;

  if (token) {
    const row = db
      .prepare(`
        SELECT s.token, s.expires_at, u.id, u.name, u.email, u.role, u.phone, u.default_address, u.created_at
        FROM sessions s
        JOIN users u ON u.id = s.user_id
        WHERE s.token = ?
      `)
      .get(token);

    if (row && new Date(row.expires_at).getTime() > Date.now()) {
      req.sessionToken = row.token;
      req.user = {
        id: row.id,
        name: row.name,
        email: row.email,
        role: row.role,
        phone: row.phone || "",
        default_address: row.default_address || "",
        created_at: row.created_at,
      };
    } else if (row) {
      db.prepare("DELETE FROM sessions WHERE token = ?").run(token);
    }
  }
  next();
}

function createSession(res, userId) {
  const token = crypto.randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 86400 * 1000).toISOString();
  db.prepare("INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)").run(
    token,
    userId,
    expiresAt
  );
  res.setHeader(
    "Set-Cookie",
    `${SESSION_COOKIE}=${encodeURIComponent(token)}; HttpOnly; Path=/; Max-Age=${SESSION_DAYS * 86400}; SameSite=Lax`
  );
  return token;
}

function clearSession(req, res) {
  if (req.sessionToken) {
    db.prepare("DELETE FROM sessions WHERE token = ?").run(req.sessionToken);
  }
  res.setHeader(
    "Set-Cookie",
    `${SESSION_COOKIE}=; HttpOnly; Path=/; Max-Age=0; SameSite=Lax`
  );
}

function requireAuth(req, res, next) {
  if (!req.user) {
    return res.status(401).json({ error: "Please sign in to continue." });
  }
  next();
}

function requireAdmin(req, res, next) {
  if (!req.user) {
    return res.status(401).json({ error: "Kitchen admin sign-in required." });
  }
  if (req.user.role !== "admin") {
    return res.status(403).json({ error: "Kitchen admin role required." });
  }
  next();
}

module.exports = {
  attachUser,
  createSession,
  clearSession,
  requireAuth,
  requireAdmin,
};
