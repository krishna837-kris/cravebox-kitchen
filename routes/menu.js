const express = require("express");
const { db } = require("../db/database");

const router = express.Router();

router.get("/menu", (req, res) => {
  const includeUnavailable = req.query.all === "1" && req.user?.role === "admin";
  const rows = includeUnavailable
    ? db.prepare("SELECT * FROM menu_items ORDER BY is_featured_reel ASC, id ASC").all()
    : db.prepare("SELECT * FROM menu_items WHERE is_available = 1 ORDER BY is_featured_reel ASC, id ASC").all();
  res.json({ items: rows });
});

router.post("/promos/validate", (req, res) => {
  const code = String(req.body?.code || "").trim().toUpperCase();
  const subtotal = Number(req.body?.subtotal || 0);

  if (!code) {
    return res.status(400).json({ error: "Please enter a promo code." });
  }

  const promo = db.prepare("SELECT * FROM promos WHERE code = ? AND is_active = 1").get(code);
  if (!promo) {
    return res.status(404).json({ error: `Promo "${code}" is not valid. Try CRISP20 or LATE15.` });
  }

  if (subtotal < promo.min_subtotal) {
    return res.status(400).json({
      error: `${promo.code} requires at least $${promo.min_subtotal.toFixed(2)} subtotal.`,
    });
  }

  const discountAmount = Number(((subtotal * promo.discount_percent) / 100).toFixed(2));
  res.json({
    code: promo.code,
    discount_percent: promo.discount_percent,
    discount_amount: discountAmount,
    label: `${promo.code} (-${promo.discount_percent}%)`,
  });
});

router.post("/catering", (req, res) => {
  const name = String(req.body?.name || "").trim();
  const email = String(req.body?.email || "").trim();
  const inquiryType = String(req.body?.inquiryType || "Office Team Catering").trim();
  const message = String(req.body?.message || "").trim();

  if (name.length < 2 || !email.includes("@") || message.length < 5) {
    return res.status(400).json({
      error: "Please enter your name, a valid email, and request details.",
    });
  }

  const result = db
    .prepare(`
      INSERT INTO catering_inquiries (name, email, inquiry_type, message)
      VALUES (?, ?, ?, ?)
    `)
    .run(name, email, inquiryType, message);

  res.status(201).json({
    id: result.lastInsertRowid,
    message: `Thanks, ${name}! Your catering request (#CAT-${result.lastInsertRowid}) has been logged for our kitchen coordinator.`,
  });
});

module.exports = router;
