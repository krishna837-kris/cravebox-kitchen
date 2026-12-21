const path = require("node:path");
const express = require("express");
const { initDatabase } = require("./db/database");
const { attachUser } = require("./middleware/auth");
const authRoutes = require("./routes/auth");
const menuRoutes = require("./routes/menu");
const { router: ordersRoutes } = require("./routes/orders");
const adminRoutes = require("./routes/admin");

initDatabase();

const app = express();
const PORT = Number(process.env.PORT || 8000);

app.use(express.json({ limit: "256kb" }));
app.use(attachUser);

// API Routes
app.use("/api/auth", authRoutes);
app.use("/api", menuRoutes);
app.use("/api/orders", ordersRoutes);
app.use("/api/admin", adminRoutes);

// Explicitly expose only client assets and HTML pages (never db/, routes/, server.js)
const noCacheStatic = {
  etag: false,
  setHeaders: (res) => {
    res.setHeader("Cache-Control", "no-store");
  },
};
app.use("/css", express.static(path.join(__dirname, "css"), noCacheStatic));
app.use("/js", express.static(path.join(__dirname, "js"), noCacheStatic));

const PUBLIC_PAGES = new Set([
  "index.html",
  "about.html",
  "contact.html",
  "track.html",
  "admin.html",
]);

app.get("/", (_req, res) => {
  res.sendFile(path.join(__dirname, "index.html"));
});

app.get("/:page", (req, res, next) => {
  if (PUBLIC_PAGES.has(req.params.page)) {
    return res.sendFile(path.join(__dirname, req.params.page));
  }
  next();
});

app.use((err, _req, res, _next) => {
  console.error("Server error:", err);
  res.status(500).json({ error: "Internal server error." });
});

app.listen(PORT, () => {
  console.log(`CraveBox Kitchen server running at http://localhost:${PORT}`);
});
