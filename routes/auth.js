const express = require("express");
const { db, hashPassword, verifyPassword } = require("../db/database");
const { createSession, clearSession, requireAuth } = require("../middleware/auth");

const router = express.Router();

function sanitizeUser(u) {
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    role: u.role,
    phone: u.phone || "",
    default_address: u.default_address || "",
  };
}

router.get("/me", (req, res) => {
  res.json({ user: req.user ? sanitizeUser(req.user) : null });
});

router.post("/register", (req, res) => {
  const name = String(req.body?.name || "").trim();
  const email = String(req.body?.email || "").trim().toLowerCase();
  const password = String(req.body?.password || "");
  const phone = String(req.body?.phone || "").trim();
  const defaultAddress = String(req.body?.default_address || "").trim();

  if (name.length < 2) {
    return res.status(400).json({ error: "Please enter your full name." });
  }
  if (!email.includes("@") || email.length < 5) {
    return res.status(400).json({ error: "Please enter a valid email address." });
  }
  if (password.length < 6) {
    return res.status(400).json({ error: "Password must be at least 6 characters." });
  }

  const existing = db.prepare("SELECT id FROM users WHERE email = ?").get(email);
  if (existing) {
    return res.status(409).json({ error: "An account with this email already exists." });
  }

  const result = db
    .prepare(`
      INSERT INTO users (name, email, password_hash, role, phone, default_address)
      VALUES (?, ?, ?, 'customer', ?, ?)
    `)
    .run(name, email, hashPassword(password), phone, defaultAddress);

  const user = db.prepare("SELECT * FROM users WHERE id = ?").get(result.lastInsertRowid);
  createSession(res, user.id);
  res.status(201).json({ user: sanitizeUser(user) });
});

router.post("/login", (req, res) => {
  const email = String(req.body?.email || "").trim().toLowerCase();
  const password = String(req.body?.password || "");

  if (!email || !password) {
    return res.status(400).json({ error: "Email and password are required." });
  }

  const user = db.prepare("SELECT * FROM users WHERE email = ?").get(email);
  if (!user || !verifyPassword(password, user.password_hash)) {
    return res.status(401).json({ error: "Invalid email or password." });
  }

  createSession(res, user.id);
  res.json({ user: sanitizeUser(user) });
});

router.post("/logout", (req, res) => {
  clearSession(req, res);
  res.json({ ok: true });
});

router.patch("/profile", requireAuth, (req, res) => {
  const name = String(req.body?.name || req.user.name).trim();
  const phone = String(req.body?.phone ?? req.user.phone).trim();
  const defaultAddress = String(req.body?.default_address ?? req.user.default_address).trim();

  if (name.length < 2) {
    return res.status(400).json({ error: "Name must be at least 2 characters." });
  }

  db.prepare("UPDATE users SET name = ?, phone = ?, default_address = ? WHERE id = ?").run(
    name,
    phone,
    defaultAddress,
    req.user.id
  );

  const updated = db.prepare("SELECT * FROM users WHERE id = ?").get(req.user.id);
  res.json({ user: sanitizeUser(updated) });
});

module.exports = router;
