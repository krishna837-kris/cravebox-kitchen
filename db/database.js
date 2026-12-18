const path = require("node:path");
const crypto = require("node:crypto");
const { DatabaseSync } = require("node:sqlite");

const DB_PATH = path.join(__dirname, "hearth_dash.db");
const db = new DatabaseSync(DB_PATH);

db.exec("PRAGMA journal_mode = WAL;");
db.exec("PRAGMA foreign_keys = ON;");

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(String(password), salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

function verifyPassword(password, storedHash) {
  if (!storedHash || !storedHash.includes(":")) return false;
  const [salt, keyHex] = storedHash.split(":");
  const keyBuf = Buffer.from(keyHex, "hex");
  const derivedBuf = crypto.scryptSync(String(password), salt, 64);
  if (keyBuf.length !== derivedBuf.length) return false;
  return crypto.timingSafeEqual(keyBuf, derivedBuf);
}

function initDatabase() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'customer',
      phone TEXT DEFAULT '',
      default_address TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS menu_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      brand TEXT NOT NULL,
      category TEXT NOT NULL,
      description TEXT NOT NULL,
      full_details TEXT NOT NULL DEFAULT '',
      price REAL NOT NULL,
      kcal INTEGER NOT NULL DEFAULT 550,
      prep_mins INTEGER NOT NULL DEFAULT 15,
      rating REAL NOT NULL DEFAULT 4.9,
      review_count INTEGER NOT NULL DEFAULT 120,
      badge TEXT NOT NULL DEFAULT 'Popular',
      diet_tag TEXT NOT NULL DEFAULT 'Chef Special',
      svg_key TEXT NOT NULL DEFAULT 'noodles',
      is_available INTEGER NOT NULL DEFAULT 1,
      is_featured_reel INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS promos (
      code TEXT PRIMARY KEY,
      discount_percent INTEGER NOT NULL,
      min_subtotal REAL NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_code TEXT NOT NULL UNIQUE,
      user_id INTEGER,
      customer_name TEXT NOT NULL,
      customer_phone TEXT NOT NULL,
      delivery_address TEXT NOT NULL,
      delivery_notes TEXT DEFAULT '',
      items_json TEXT NOT NULL,
      subtotal REAL NOT NULL,
      discount_amount REAL NOT NULL DEFAULT 0,
      promo_code TEXT DEFAULT '',
      delivery_fee REAL NOT NULL DEFAULT 0,
      tip_amount REAL NOT NULL DEFAULT 0,
      total REAL NOT NULL,
      status TEXT NOT NULL DEFAULT 'received',
      probe_temp_c INTEGER NOT NULL DEFAULT 68,
      station_summary TEXT NOT NULL DEFAULT 'Wok & Ember',
      estimated_mins INTEGER NOT NULL DEFAULT 25,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS catering_inquiries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL,
      inquiry_type TEXT NOT NULL,
      message TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'new',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  seedInitialData();
}

function seedInitialData() {
  const userCount = db.prepare("SELECT COUNT(*) AS cnt FROM users").get().cnt;
  if (userCount === 0) {
    const insertUser = db.prepare(`
      INSERT INTO users (name, email, password_hash, role, phone, default_address)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    insertUser.run(
      "Priya Sharma",
      "priya@hearthanddash.local",
      hashPassword("Customer123!"),
      "customer",
      "+1 (555) 234-8910",
      "420 Market St, Apt 8B, Downtown"
    );
    insertUser.run(
      "Chef Vikram (Kitchen Admin)",
      "chef@hearthanddash.local",
      hashPassword("KitchenAdmin123!"),
      "admin",
      "+1 (555) 900-1122",
      "CraveBox Kitchen Central Hub"
    );
  }

  const promoCount = db.prepare("SELECT COUNT(*) AS cnt FROM promos").get().cnt;
  if (promoCount === 0) {
    const insertPromo = db.prepare(
      "INSERT INTO promos (code, discount_percent, min_subtotal, is_active) VALUES (?, ?, ?, 1)"
    );
    insertPromo.run("CRISP20", 20, 0);
    insertPromo.run("LATE15", 15, 20);
  }

  const insertMenu = db.prepare(`
    INSERT OR IGNORE INTO menu_items (
      name, brand, category, description, full_details, price, kcal, prep_mins,
      rating, review_count, badge, diet_tag, svg_key, is_available, is_featured_reel
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
  `);

  const items = [
    [
      "Chili Sesame Noodles",
      "Wok & Ember",
      "bowls",
      "Wok-tossed noodles with charred bok choy, scallions, and smoky chili oil.",
      "Chili Sesame Noodles — Hand-pulled wheat noodles, wok-charred bok choy, crispy shallots, toasted sesame, and house chili oil (620 kcal • 15 min prep).",
      13.5,
      620,
      15,
      4.9,
      410,
      "🌶 Spicy",
      "Vegan",
      "noodles",
      0,
    ],
    [
      "Charred Tikka Rice Bowl",
      "Saffron & Clay",
      "curries",
      "Velvet makhani gravy over saffron basmati with mint chutney and slaw.",
      "Charred Tikka Rice Bowl — Tandoor-roasted protein, velvet tomato-fenugreek makhani sauce, saffron basmati, and pickled onions (710 kcal • 38g protein).",
      15.0,
      710,
      18,
      4.9,
      680,
      "Bestseller",
      "38g Protein",
      "tikka",
      0,
    ],
    [
      "Pesto Burrata Flatbread",
      "Pesto & Crust",
      "flatbreads",
      "Crisp fermented sourdough topped with basil pesto, burrata, and blistered tomatoes.",
      "Pesto Burrata Flatbread — 48-hour sourdough crust, San Marzano tomatoes, fresh basil pesto, creamy burrata, and aged parmesan (680 kcal).",
      14.25,
      680,
      16,
      4.8,
      320,
      "Veg",
      "Vegetarian",
      "flatbread",
      0,
    ],
    [
      "Harvest Quinoa Bowl",
      "GreenFork Lab",
      "salads",
      "Roasted sweet potato, crispy chickpeas, avocado, and zesty lemon-tahini.",
      "Harvest Quinoa Bowl — Herb-roasted sweet potato, avocado, crispy chickpeas, baby kale, toasted pumpkin seeds, and lemon-tahini dressing (540 kcal).",
      12.75,
      540,
      12,
      4.9,
      295,
      "High-Protein",
      "Gluten-Free",
      "quinoa",
      0,
    ],
    [
      "Gochujang Crunch Bowl",
      "Wok & Ember",
      "bowls",
      "Sweet-heat Korean glaze over jasmine rice with crunchy pickled cucumbers.",
      "Gochujang Crunch Bowl — Sweet-heat Korean glaze over sticky jasmine rice with quick-pickled cucumber, kimchi slaw, and sesame seeds (660 kcal).",
      14.5,
      660,
      15,
      4.8,
      512,
      "Chef's Pick",
      "Medium Heat",
      "gochujang",
      0,
    ],
    [
      "Yuzu Mint Cooler",
      "GreenFork Lab",
      "salads",
      "Bright cold-pressed citrus sparkle with fresh crushed mint and ginger.",
      "Yuzu Mint Cold-Pressed Cooler — Japanese yuzu citrus, muddled garden mint, sparkling spring water, and ginger zest (65 kcal).",
      4.75,
      65,
      3,
      4.9,
      230,
      "0g Sugar",
      "Refreshing",
      "cooler",
      0,
    ],
    [
      "Crispy Honey Garlic Tofu Bowl",
      "Wok & Ember",
      "bowls",
      "Golden glazed tofu cubes over steamed jasmine rice with edamame and scallions.",
      "Crispy Honey Garlic Tofu Bowl — Twice-crisped organic tofu, sticky roasted garlic glaze, edamame, sesame, and steamed jasmine rice (590 kcal).",
      13.75,
      590,
      14,
      4.9,
      184,
      "New Drop",
      "Plant-Based",
      "gochujang",
      0,
    ],
    [
      "Butter Paneer Naan Wrap",
      "Saffron & Clay",
      "curries",
      "Charred cottage cheese cubes rolled in garlic naan with makhani drizzle and slaw.",
      "Butter Paneer Naan Wrap — Tandoor-seared paneer, smoky makhani sauce, pickled red onions, and mint yogurt wrapped in warm garlic naan (640 kcal).",
      13.25,
      640,
      13,
      4.8,
      260,
      "Tandoor",
      "Vegetarian",
      "tikka",
      0,
    ],
    [
      "Smoky Chicken Tikka Wrap",
      "Saffron & Clay",
      "curries",
      "Flame-kissed chicken tikka, crunchy cabbage slaw, and mint crema in warm flatbread.",
      "Smoky Chicken Tikka Wrap — Marinated chicken tikka roasted at 350°C, pickled onions, fresh coriander, and garlic mint crema (620 kcal • 40g protein).",
      14.5,
      620,
      14,
      4.9,
      340,
      "40g Protein",
      "High-Protein",
      "tikka",
      0,
    ],
    [
      "Hot Honey Pepperoni Flatbread",
      "Pesto & Crust",
      "flatbreads",
      "Blistered sourdough with crispy cupped pepperoni, mozzarella, and chili hot honey.",
      "Hot Honey Pepperoni Flatbread — 48h fermented dough, San Marzano sauce, aged mozzarella, crispy pepperoni, and Calabrian chili honey (730 kcal).",
      15.5,
      730,
      16,
      4.9,
      415,
      "🔥 Crowd Fav",
      "Sweet-Heat",
      "flatbread",
      0,
    ],
    [
      "Roasted Garlic Mushroom Melt",
      "Pesto & Crust",
      "flatbreads",
      "Thyme-roasted cremini mushrooms, whipped ricotta, and caramelized onions on sourdough.",
      "Roasted Garlic Mushroom Melt — Wood-fired sourdough topped with garlic-thyme mushrooms, melted provolone, and truffle parsley oil (650 kcal).",
      13.95,
      650,
      15,
      4.8,
      190,
      "48h Dough",
      "Vegetarian",
      "flatbread",
      0,
    ],
    [
      "Mango Mint Chia Cooler",
      "GreenFork Lab",
      "salads",
      "Alphonso mango puree shaken with lime, hydrated chia seeds, and chilled soda.",
      "Mango Mint Chia Cooler — Real Alphonso mango, crushed garden mint, chia pearls, and sparkling spring water (85 kcal).",
      5.25,
      85,
      3,
      4.9,
      165,
      "Vitamin C",
      "Refreshing",
      "cooler",
      0,
    ],
    [
      "Crispy Lotus Bao Trio",
      "Wok & Ember",
      "bowls",
      "Steamed pillow bao with honey-chili lotus stem and pickled slaw.",
      "Crispy Lotus Bao Trio — Three fluffy steamed bao buns stuffed with crispy honey-chili lotus stem, scallions, and yuzu slaw (490 kcal).",
      11.5,
      490,
      14,
      4.9,
      198,
      "🔥 Drop #01",
      "Crispy Veg",
      "noodles",
      1,
    ],
    [
      "Truffle Burrata Melt",
      "Pesto & Crust",
      "flatbreads",
      "48-hour sourdough folded around melted mozzarella and truffle oil.",
      "Truffle Burrata Melt — 48h fermented sourdough folded hot with fresh burrata, mozzarella, roasted garlic, and black truffle oil (740 kcal).",
      14.75,
      740,
      16,
      4.9,
      245,
      "⚡ Late Night",
      "Vegetarian",
      "flatbread",
      1,
    ],
    [
      "Smoky Peri-Peri Bowl",
      "Saffron & Clay",
      "curries",
      "Charred chicken, cilantro lime rice, roasted corn, and garlic crema.",
      "Smoky Peri-Peri Bowl — Flame-grilled peri-peri chicken, cilantro lime rice, charred corn, and cool garlic crema (640 kcal • 42g protein).",
      15.25,
      640,
      17,
      4.9,
      310,
      "💪 42g Protein",
      "High-Protein",
      "tikka",
      1,
    ],
    [
      "Iced Matcha Yuzu Fizz",
      "GreenFork Lab",
      "salads",
      "Ceremonial-grade matcha layered over sparkling yuzu citrus.",
      "Iced Matcha Yuzu Fizz — Whisked Uji ceremonial matcha poured over chilled sparkling yuzu tonic (75 kcal).",
      5.5,
      75,
      4,
      4.8,
      180,
      "🥤 Gen-Z Fav",
      "Antioxidant",
      "cooler",
      1,
    ],
    [
      "Korean Loaded Fries",
      "Wok & Ember",
      "bowls",
      "Gochujang mayo, crispy shallots, toasted sesame, and scallions.",
      "Korean Loaded Fries — Double-crisp skin-on fries tossed with smoky gochujang mayo, shallots, and sesame (560 kcal).",
      8.25,
      560,
      10,
      4.8,
      275,
      "🌶️ Extra Crunch",
      "Shareable",
      "gochujang",
      1,
    ],
  ];

  for (const item of items) {
    insertMenu.run(...item);
  }

  const orderCount = db.prepare("SELECT COUNT(*) AS cnt FROM orders").get().cnt;
  if (orderCount === 0) {
    const insertOrder = db.prepare(`
      INSERT INTO orders (
        order_code, user_id, customer_name, customer_phone, delivery_address,
        delivery_notes, items_json, subtotal, discount_amount, promo_code,
        delivery_fee, tip_amount, total, status, probe_temp_c, station_summary, estimated_mins
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    insertOrder.run(
      "HD-1042",
      1,
      "Priya Sharma",
      "+1 (555) 234-8910",
      "420 Market St, Apt 8B, Downtown",
      "Ring bell #8B on arrival",
      JSON.stringify([
        { name: "Charred Tikka Rice Bowl", price: 15.0, qty: 1 },
        { name: "Chili Sesame Noodles", price: 13.5, qty: 1 },
        { name: "Yuzu Mint Cooler", price: 4.75, qty: 1 },
      ]),
      33.25,
      6.65,
      "CRISP20",
      0,
      2.66,
      29.26,
      "firing",
      67,
      "Saffron & Clay • Wok & Ember • GreenFork Lab",
      16
    );

    insertOrder.run(
      "HD-1039",
      1,
      "Priya Sharma",
      "+1 (555) 234-8910",
      "420 Market St, Apt 8B, Downtown",
      "Leave with lobby concierge",
      JSON.stringify([
        { name: "Pesto Burrata Flatbread", price: 14.25, qty: 2 },
      ]),
      28.5,
      0,
      "",
      2.5,
      0,
      31.0,
      "delivered",
      69,
      "Pesto & Crust",
      0
    );
  }
}

module.exports = {
  db,
  initDatabase,
  hashPassword,
  verifyPassword,
};
