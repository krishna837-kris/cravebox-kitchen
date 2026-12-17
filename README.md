# CraveBox Kitchen

A full-stack **Cloud Kitchen & Food Ordering** web application built with **Node.js**, **Express**, **SQLite (`node:sqlite`)**, and vanilla **HTML / CSS / JavaScript**.

---

## Features

- **Multi-Brand Storefront (`index.html`)**
  - 4 virtual kitchen concepts in one bag (*Wok & Ember*, *Saffron & Clay*, *Pesto & Crust*, *GreenFork Lab*).
  - Dynamic menu hydrated from SQLite (`GET /api/menu`) with category filtering, quick nutrition modal, trending dish reel, and **Craving Roulette** spinner.
  - **Draggable Pull-Cord Lamp** switching smoothly between Daylight and Late-Night themes (persisted in `localStorage`).
- **Interactive 4-Layer Live Bowl Builder**
  - Choose **Base** (5 options), **Protein** (5 options), **House Glaze** (5 options), and **Crunch & Finish** (4 options).
  - Real-time layered SVG bowl preview with drop-in animations, protein & heat-level bars, auto-generated chef bowl names, and **Share Recipe** (`#bowl=...`) links.
- **Order Tray, Promo Codes & Split w/ Friends**
  - Persistent order tray with free express delivery threshold (`$30+`), server-validated promo codes (`CRISP20` for 20% off, `LATE15` for 15% off `$20+`).
  - Interactive **Split w/ Friends** calculator (2–10 people + rider tip selector) and **Shareable Order Link** (`#tray=...`).
- **Customer Accounts & Real Checkout**
  - Sign up / sign in with `scrypt` password hashing and `HttpOnly` session cookies (`hd_session`).
  - Saved phone & delivery address, order history, and Express Checkout persisting orders to SQLite.
- **Live Order Tracking (`track.html`)**
  - 5-stage thermal dispatch tracker (*Received → Firing → Temp Check → Express Rider → Delivered*) powered by **Server-Sent Events (SSE)** for real-time updates without refreshing.
- **Kitchen Admin Dashboard (`admin.html`)**
  - Role-protected kitchen command center with live SSE order queue, probe temperature (`°C`) logging, 1-click stage progression, Menu Manager (add/reprice/toggle sold-out/delete), and Catering Requests manager.
- **Catering & Standards Pages (`contact.html`, `about.html`)**
  - Catering inquiry form saved directly to SQLite (`POST /api/catering`).

---

## Tech Stack

- **Backend:** Node.js (`v22+`), Express (`^4.21.2`)
- **Database:** Built-in SQLite (`node:sqlite` `DatabaseSync` in WAL mode)
- **Auth:** `crypto.scryptSync` + `crypto.timingSafeEqual` + `HttpOnly` cookie sessions
- **Real-Time Updates:** Native Server-Sent Events (`EventSource`)
- **Frontend:** Semantic HTML5, CSS3 custom properties, Vanilla ES6+ JavaScript

---

## Project Structure

```text
website/
├── server.js              # Express app, API routes, static asset allowlist
├── package.json
├── db/
│   └── database.js        # SQLite schema, migrations & seed data
├── lib/
│   └── sse.js             # SSE broadcaster for order tracker & admin queue
├── middleware/
│   └── auth.js            # Session cookie parser & role guards
├── routes/
│   ├── auth.js            # Register, login, logout, profile endpoints
│   ├── menu.js            # Public menu, promo validation & catering form
│   ├── orders.js          # Checkout, order lookup, history & SSE stream
│   └── admin.js           # Kitchen admin dashboard APIs & SSE stream
├── css/
│   └── styles.css         # Unified Daylight / Late-Night design system
├── js/
│   ├── main.js            # Storefront, Live SVG Bowl Builder, Tray, Auth & Checkout
│   ├── track.js           # Live SSE order tracker
│   └── admin.js           # Kitchen Command Center UI
├── index.html             # Main storefront
├── track.html             # Live order tracking page
├── admin.html             # Kitchen admin dashboard
├── about.html             # Kitchen hygiene & thermal standards
└── contact.html           # Team catering & meal pass inquiry page
```

---

## Getting Started

### Prerequisites
- **Node.js v22.0.0+** (uses built-in `node:sqlite`)

### Installation & Running Locally

```bash
npm install
npm start
```

Then open:
- **Storefront:** http://localhost:8000
- **Live Order Tracker:** http://localhost:8000/track.html (seeded sample order: `HD-1042`)
- **Kitchen Admin Dashboard:** http://localhost:8000/admin.html

---

## Demo Credentials & Promo Codes

| Role | Email | Password |
| :--- | :--- | :--- |
| **Customer** | `priya@hearthanddash.local` | `Customer123!` |
| **Kitchen Admin** | `chef@hearthanddash.local` | `KitchenAdmin123!` |

- **Promo Codes:** `CRISP20` (20% off any order) • `LATE15` (15% off `$20+`)
