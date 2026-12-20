const express = require("express");
const { db } = require("../db/database");
const { requireAuth } = require("../middleware/auth");
const {
  addOrderWatcher,
  removeOrderWatcher,
  broadcastOrderUpdate,
} = require("../lib/sse");

const router = express.Router();

function formatOrder(row) {
  if (!row) return null;
  let items = [];
  try {
    items = JSON.parse(row.items_json || "[]");
  } catch (_) {
    items = [];
  }
  return {
    id: row.id,
    order_code: row.order_code,
    user_id: row.user_id,
    customer_name: row.customer_name,
    customer_phone: row.customer_phone,
    delivery_address: row.delivery_address,
    delivery_notes: row.delivery_notes,
    items,
    subtotal: Number(row.subtotal),
    discount_amount: Number(row.discount_amount),
    promo_code: row.promo_code || "",
    delivery_fee: Number(row.delivery_fee),
    tip_amount: Number(row.tip_amount),
    total: Number(row.total),
    status: row.status,
    probe_temp_c: row.probe_temp_c,
    station_summary: row.station_summary,
    estimated_mins: row.estimated_mins,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

function generateOrderCode() {
  for (let i = 0; i < 8; i++) {
    const code = `HD-${Math.floor(1000 + Math.random() * 9000)}`;
    const exists = db.prepare("SELECT id FROM orders WHERE order_code = ?").get(code);
    if (!exists) return code;
  }
  return `HD-${Date.now().toString().slice(-5)}`;
}

router.post("/", (req, res) => {
  const customerName = String(req.body?.customer_name || "").trim();
  const customerPhone = String(req.body?.customer_phone || "").trim();
  const deliveryAddress = String(req.body?.delivery_address || "").trim();
  const deliveryNotes = String(req.body?.delivery_notes || "").trim();
  const rawItems = Array.isArray(req.body?.items) ? req.body.items : [];
  const promoCode = String(req.body?.promo_code || "").trim().toUpperCase();
  const tipPct = Math.max(0, Math.min(30, Number(req.body?.tip_percent || 0)));

  if (customerName.length < 2) {
    return res.status(400).json({ error: "Please enter the recipient's name." });
  }
  if (customerPhone.length < 7) {
    return res.status(400).json({ error: "Please enter a valid contact phone number." });
  }
  if (deliveryAddress.length < 6) {
    return res.status(400).json({ error: "Please enter your delivery address." });
  }
  if (!rawItems.length) {
    return res.status(400).json({ error: "Your order tray is empty." });
  }

  const menuRows = db.prepare("SELECT name, brand, price, is_available FROM menu_items").all();
  const menuByName = new Map(menuRows.map((m) => [m.name.toLowerCase(), m]));
  const stations = new Set();
  const normalizedItems = [];

  for (const raw of rawItems) {
    const name = String(raw?.name || "").trim().slice(0, 100);
    const qty = Math.max(1, Math.min(20, Math.round(Number(raw?.qty || 1))));
    if (!name) continue;

    const menuMatch = menuByName.get(name.toLowerCase());
    if (menuMatch) {
      if (!menuMatch.is_available) {
        return res.status(400).json({ error: `"${menuMatch.name}" is currently sold out.` });
      }
      stations.add(menuMatch.brand);
      normalizedItems.push({ name: menuMatch.name, price: Number(menuMatch.price), qty });
    } else {
      // Custom built bowls from the Bowl Builder (price bounded within catalog range)
      const safePrice = Math.max(4, Math.min(30, Number(raw?.price || 13)));
      stations.add("Custom Bowl Lab");
      normalizedItems.push({ name, price: Number(safePrice.toFixed(2)), qty });
    }
  }

  if (!normalizedItems.length) {
    return res.status(400).json({ error: "No valid items found in your order." });
  }

  const subtotal = Number(
    normalizedItems.reduce((sum, item) => sum + item.price * item.qty, 0).toFixed(2)
  );

  let appliedPromo = "";
  let discountAmount = 0;
  if (promoCode) {
    const promo = db.prepare("SELECT * FROM promos WHERE code = ? AND is_active = 1").get(promoCode);
    if (promo && subtotal >= promo.min_subtotal) {
      appliedPromo = promo.code;
      discountAmount = Number(((subtotal * promo.discount_percent) / 100).toFixed(2));
    }
  }

  const discountedSubtotal = Math.max(0, subtotal - discountAmount);
  const deliveryFee = subtotal >= 30 ? 0 : 2.5;
  const preTipTotal = discountedSubtotal + deliveryFee;
  const tipAmount = Number(((preTipTotal * tipPct) / 100).toFixed(2));
  const total = Number((preTipTotal + tipAmount).toFixed(2));

  const orderCode = generateOrderCode();
  const stationSummary = Array.from(stations).join(" • ") || "Wok & Ember";

  db.prepare(`
    INSERT INTO orders (
      order_code, user_id, customer_name, customer_phone, delivery_address,
      delivery_notes, items_json, subtotal, discount_amount, promo_code,
      delivery_fee, tip_amount, total, status, probe_temp_c, station_summary, estimated_mins
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'received', 68, ?, 25)
  `).run(
    orderCode,
    req.user ? req.user.id : null,
    customerName,
    customerPhone,
    deliveryAddress,
    deliveryNotes,
    JSON.stringify(normalizedItems),
    subtotal,
    discountAmount,
    appliedPromo,
    deliveryFee,
    tipAmount,
    total,
    stationSummary
  );

  const created = formatOrder(
    db.prepare("SELECT * FROM orders WHERE order_code = ?").get(orderCode)
  );

  broadcastOrderUpdate(created);
  res.status(201).json({ order: created });
});

router.get("/mine", requireAuth, (req, res) => {
  const rows = db
    .prepare("SELECT * FROM orders WHERE user_id = ? ORDER BY id DESC")
    .all(req.user.id);
  res.json({ orders: rows.map(formatOrder) });
});

router.get("/:code/stream", (req, res) => {
  const code = String(req.params.code || "").trim().toUpperCase();
  const row = db.prepare("SELECT * FROM orders WHERE order_code = ?").get(code);
  if (!row) {
    return res.status(404).json({ error: "Order not found." });
  }

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  res.flushHeaders?.();

  res.write(`event: order_update\ndata: ${JSON.stringify(formatOrder(row))}\n\n`);
  addOrderWatcher(code, res);

  const keepAlive = setInterval(() => {
    res.write(": ping\n\n");
  }, 25000);

  req.on("close", () => {
    clearInterval(keepAlive);
    removeOrderWatcher(code, res);
  });
});

router.get("/:code", (req, res) => {
  const code = String(req.params.code || "").trim().toUpperCase();
  const row = db.prepare("SELECT * FROM orders WHERE order_code = ?").get(code);
  if (!row) {
    return res.status(404).json({ error: `Order ${code} was not found.` });
  }
  res.json({ order: formatOrder(row) });
});

module.exports = { router, formatOrder };
