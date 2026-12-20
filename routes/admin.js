const express = require("express");
const { db } = require("../db/database");
const { requireAdmin } = require("../middleware/auth");
const {
  addAdminWatcher,
  removeAdminWatcher,
  broadcastOrderUpdate,
} = require("../lib/sse");
const { formatOrder } = require("./orders");

const router = express.Router();

const VALID_STATUSES = [
  "received",
  "firing",
  "temp_check",
  "out_for_delivery",
  "delivered",
  "cancelled",
];

const ETA_BY_STATUS = {
  received: 25,
  firing: 16,
  temp_check: 11,
  out_for_delivery: 7,
  delivered: 0,
  cancelled: 0,
};

router.use(requireAdmin);

router.get("/overview", (_req, res) => {
  const revenueRow = db
    .prepare("SELECT COALESCE(SUM(total), 0) AS revenue, COUNT(*) AS total_orders FROM orders WHERE status != 'cancelled'")
    .get();
  const activeRow = db
    .prepare("SELECT COUNT(*) AS active_orders FROM orders WHERE status IN ('received', 'firing', 'temp_check', 'out_for_delivery')")
    .get();
  const menuRow = db
    .prepare("SELECT COUNT(*) AS total_items, SUM(CASE WHEN is_available = 1 THEN 1 ELSE 0 END) AS live_items FROM menu_items")
    .get();
  const cateringRow = db
    .prepare("SELECT COUNT(*) AS new_inquiries FROM catering_inquiries WHERE status = 'new'")
    .get();

  res.json({
    revenue: Number(revenueRow.revenue || 0),
    total_orders: revenueRow.total_orders || 0,
    active_orders: activeRow.active_orders || 0,
    total_menu_items: menuRow.total_items || 0,
    live_menu_items: menuRow.live_items || 0,
    new_catering_inquiries: cateringRow.new_inquiries || 0,
  });
});

router.get("/orders", (req, res) => {
  const status = String(req.query.status || "").trim();
  const rows =
    status && VALID_STATUSES.includes(status)
      ? db.prepare("SELECT * FROM orders WHERE status = ? ORDER BY id DESC").all(status)
      : db.prepare("SELECT * FROM orders ORDER BY id DESC").all();

  res.json({ orders: rows.map(formatOrder) });
});

router.get("/orders/stream", (req, res) => {
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  res.flushHeaders?.();

  res.write(`event: connected\ndata: {"ok":true}\n\n`);
  addAdminWatcher(res);

  const keepAlive = setInterval(() => {
    res.write(": ping\n\n");
  }, 25000);

  req.on("close", () => {
    clearInterval(keepAlive);
    removeAdminWatcher(res);
  });
});

router.patch("/orders/:code/status", (req, res) => {
  const code = String(req.params.code || "").trim().toUpperCase();
  const nextStatus = String(req.body?.status || "").trim();
  const probeTemp = req.body?.probe_temp_c;

  if (!VALID_STATUSES.includes(nextStatus)) {
    return res.status(400).json({ error: "Invalid order status." });
  }

  const existing = db.prepare("SELECT * FROM orders WHERE order_code = ?").get(code);
  if (!existing) {
    return res.status(404).json({ error: "Order not found." });
  }

  const safeTemp =
    probeTemp !== undefined && Number.isFinite(Number(probeTemp))
      ? Math.max(40, Math.min(99, Math.round(Number(probeTemp))))
      : existing.probe_temp_c;
  const nextEta = ETA_BY_STATUS[nextStatus] ?? existing.estimated_mins;

  db.prepare(`
    UPDATE orders
    SET status = ?, probe_temp_c = ?, estimated_mins = ?, updated_at = datetime('now')
    WHERE order_code = ?
  `).run(nextStatus, safeTemp, nextEta, code);

  const updated = formatOrder(
    db.prepare("SELECT * FROM orders WHERE order_code = ?").get(code)
  );
  broadcastOrderUpdate(updated);
  res.json({ order: updated });
});

router.get("/menu", (_req, res) => {
  const items = db.prepare("SELECT * FROM menu_items ORDER BY is_featured_reel ASC, id DESC").all();
  res.json({ items });
});

router.post("/menu", (req, res) => {
  const name = String(req.body?.name || "").trim();
  const brand = String(req.body?.brand || "Wok & Ember").trim();
  const category = String(req.body?.category || "bowls").trim();
  const description = String(req.body?.description || "").trim();
  const price = Number(req.body?.price || 0);
  const kcal = Math.max(10, Math.round(Number(req.body?.kcal || 550)));
  const prepMins = Math.max(3, Math.round(Number(req.body?.prep_mins || 15)));
  const badge = String(req.body?.badge || "New Drop").trim();
  const dietTag = String(req.body?.diet_tag || "Chef Special").trim();
  const svgKey = String(req.body?.svg_key || "noodles").trim();

  if (name.length < 2 || description.length < 5 || !Number.isFinite(price) || price <= 0) {
    return res.status(400).json({ error: "Provide valid dish name, description, and price." });
  }

  const existing = db.prepare("SELECT id FROM menu_items WHERE LOWER(name) = LOWER(?)").get(name);
  if (existing) {
    return res.status(409).json({ error: "A dish with that name already exists." });
  }

  const fullDetails = `${name} — ${description} (${kcal} kcal • ${prepMins} min prep).`;

  const result = db
    .prepare(`
      INSERT INTO menu_items (
        name, brand, category, description, full_details, price, kcal, prep_mins,
        badge, diet_tag, svg_key, is_available, is_featured_reel
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 0)
    `)
    .run(name, brand, category, description, fullDetails, Number(price.toFixed(2)), kcal, prepMins, badge, dietTag, svgKey);

  const item = db.prepare("SELECT * FROM menu_items WHERE id = ?").get(result.lastInsertRowid);
  res.status(201).json({ item });
});

router.patch("/menu/:id", (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare("SELECT * FROM menu_items WHERE id = ?").get(id);
  if (!existing) {
    return res.status(404).json({ error: "Menu item not found." });
  }

  const nextAvailable =
    req.body?.is_available !== undefined ? (req.body.is_available ? 1 : 0) : existing.is_available;
  const nextPrice =
    req.body?.price !== undefined && Number(req.body.price) > 0
      ? Number(Number(req.body.price).toFixed(2))
      : existing.price;

  db.prepare("UPDATE menu_items SET is_available = ?, price = ? WHERE id = ?").run(
    nextAvailable,
    nextPrice,
    id
  );

  const updated = db.prepare("SELECT * FROM menu_items WHERE id = ?").get(id);
  res.json({ item: updated });
});

router.delete("/menu/:id", (req, res) => {
  const id = Number(req.params.id);
  const info = db.prepare("DELETE FROM menu_items WHERE id = ?").run(id);
  if (info.changes === 0) {
    return res.status(404).json({ error: "Menu item not found." });
  }
  res.json({ ok: true });
});

router.get("/catering", (_req, res) => {
  const rows = db.prepare("SELECT * FROM catering_inquiries ORDER BY id DESC").all();
  res.json({ inquiries: rows });
});

router.patch("/catering/:id", (req, res) => {
  const id = Number(req.params.id);
  const status = String(req.body?.status || "").trim();
  if (!["new", "contacted", "booked"].includes(status)) {
    return res.status(400).json({ error: "Invalid inquiry status." });
  }

  const info = db.prepare("UPDATE catering_inquiries SET status = ? WHERE id = ?").run(status, id);
  if (info.changes === 0) {
    return res.status(404).json({ error: "Inquiry not found." });
  }
  const updated = db.prepare("SELECT * FROM catering_inquiries WHERE id = ?").get(id);
  res.json({ inquiry: updated });
});

module.exports = router;
