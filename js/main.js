/**
 * Hearth & Dash Cloud Kitchen — Interactive Storefront Script
 * Includes Draggable Pull-Cord Lamp (Day/Night), Moving Dish Reel,
 * Gen-Z Craving Roulette, Custom Bowl Builder, Order Tray + Split Bill,
 * Menu Filtering, Modals, FAQ Accordion, and Scroll Reveal.
 */
(function () {
  const LAMP_STORAGE_KEY = "hearth-dash-lamp";
  const TRAY_STORAGE_KEY = "hearth-dash-tray";
  const PROMO_STORAGE_KEY = "hearth-dash-promo";

  const PROMO_CODES = {
    CRISP20: { rate: 0.2, label: "CRISP20 (-20%)" },
  };

  function escapeHtml(str) {
    return String(str).replace(/[&<>"']/g, (ch) => {
      const map = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
      return map[ch];
    });
  }

  async function copyText(text, successMessage) {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
        showToast(successMessage);
        return;
      }
    } catch (_) {}

    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand("copy");
      showToast(successMessage);
    } catch (_) {
      showToast("Link ready in address bar!");
    }
    document.body.removeChild(ta);
  }

  const htmlEl = document.documentElement;
  const toastEl = document.getElementById("toast");
  let toastTimer = null;

  function showToast(message) {
    if (!toastEl || !message) return;
    toastEl.textContent = message;
    toastEl.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.classList.remove("show");
    }, 2800);
  }

  window.HearthDash = { showToast };

  /* ---------- Draggable Pull-Cord Lamp (Day / Night Mode) ---------- */
  const lampRope = document.getElementById("lampRope");
  const lampCord = document.getElementById("lampCord");
  const lampHint = document.getElementById("lampHint");
  const BASE_CORD = 54;
  const MAX_PULL = 78;
  const TRIGGER_PULL = 28;

  function setLampMode(mode, announce = false) {
    const safeMode = mode === "night" ? "night" : "day";
    htmlEl.setAttribute("data-lamp", safeMode);
    try {
      localStorage.setItem(LAMP_STORAGE_KEY, safeMode);
    } catch (_) {}

    if (lampHint) {
      lampHint.textContent =
        safeMode === "night"
          ? "Pull cord to turn lights back on"
          : "Pull cord down for Late-Night mode";
    }

    if (announce) {
      showToast(
        safeMode === "night"
          ? "🌙 Late-Night Lamp ON — Cozy dark mode active"
          : "☀️ Daylight Studio ON — Crisp light mode active"
      );
    }
  }

  function toggleLampMode() {
    const current = htmlEl.getAttribute("data-lamp") === "night" ? "night" : "day";
    setLampMode(current === "night" ? "day" : "night", true);
  }

  let savedLamp = "day";
  try {
    savedLamp = localStorage.getItem(LAMP_STORAGE_KEY) || "day";
  } catch (_) {}
  setLampMode(savedLamp, false);

  if (lampRope && lampCord) {
    let isDragging = false;
    let startY = 0;
    let currentDelta = 0;

    lampRope.addEventListener("pointerdown", (e) => {
      isDragging = true;
      startY = e.clientY;
      currentDelta = 0;
      lampRope.classList.add("dragging");
      lampRope.setPointerCapture(e.pointerId);
    });

    lampRope.addEventListener("pointermove", (e) => {
      if (!isDragging) return;
      const rawDelta = Math.max(0, e.clientY - startY);
      currentDelta = Math.min(MAX_PULL, rawDelta);
      lampCord.style.height = `${BASE_CORD + currentDelta}px`;
    });

    function releaseRope() {
      if (!isDragging) return;
      isDragging = false;
      lampRope.classList.remove("dragging");

      if (currentDelta >= TRIGGER_PULL) {
        toggleLampMode();
      } else if (currentDelta < 6) {
        // Quick click/tap tug animation + toggle
        lampCord.style.height = `${BASE_CORD + 34}px`;
        setTimeout(() => {
          lampCord.style.height = `${BASE_CORD}px`;
        }, 120);
        toggleLampMode();
        return;
      }

      lampCord.style.height = `${BASE_CORD}px`;
    }

    lampRope.addEventListener("pointerup", releaseRope);
    lampRope.addEventListener("pointercancel", releaseRope);

    lampRope.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        lampCord.style.height = `${BASE_CORD + 32}px`;
        setTimeout(() => {
          lampCord.style.height = `${BASE_CORD}px`;
        }, 140);
        toggleLampMode();
      }
    });
  }

  /* ---------- Mobile Navigation ---------- */
  const mobileToggle = document.getElementById("mobileToggle");
  const navLinks = document.getElementById("navLinks");
  if (mobileToggle && navLinks) {
    mobileToggle.addEventListener("click", () => {
      const isOpen = navLinks.classList.toggle("open");
      mobileToggle.setAttribute("aria-expanded", String(isOpen));
    });

    navLinks.querySelectorAll("a").forEach((link) => {
      link.addEventListener("click", () => {
        navLinks.classList.remove("open");
        mobileToggle.setAttribute("aria-expanded", "false");
      });
    });
  }

  /* ---------- Horizontal Sliding Dish Reel ---------- */
  const reelViewport = document.getElementById("reelViewport");
  const reelPrev = document.getElementById("reelPrev");
  const reelNext = document.getElementById("reelNext");

  if (reelViewport) {
    const SLIDE_STEP = 320;
    let reelPaused = false;

    function slideReel(dir) {
      const maxScroll = reelViewport.scrollWidth - reelViewport.clientWidth;
      if (dir > 0 && reelViewport.scrollLeft >= maxScroll - 8) {
        reelViewport.scrollTo({ left: 0, behavior: "smooth" });
      } else if (dir < 0 && reelViewport.scrollLeft <= 8) {
        reelViewport.scrollTo({ left: maxScroll, behavior: "smooth" });
      } else {
        reelViewport.scrollBy({ left: dir * SLIDE_STEP, behavior: "smooth" });
      }
    }

    if (reelPrev) reelPrev.addEventListener("click", () => slideReel(-1));
    if (reelNext) reelNext.addEventListener("click", () => slideReel(1));

    reelViewport.addEventListener("mouseenter", () => { reelPaused = true; });
    reelViewport.addEventListener("mouseleave", () => { reelPaused = false; });

    setInterval(() => {
      if (!reelPaused) slideReel(1);
    }, 3600);
  }

  /* ---------- Menu Category Filtering ---------- */
  const filterButtons = document.querySelectorAll(".filter-btn");
  let activeMenuCategory = "all";

  function setMenuFilter(category) {
    activeMenuCategory = category || "all";
    const dishCards = document.querySelectorAll("#menuGrid [data-category]");
    if (!filterButtons.length || !dishCards.length) return;
    filterButtons.forEach((b) => {
      b.classList.toggle("active", b.getAttribute("data-filter") === activeMenuCategory);
    });
    dishCards.forEach((card) => {
      const matches = activeMenuCategory === "all" || card.getAttribute("data-category") === activeMenuCategory;
      card.style.display = matches ? "flex" : "none";
    });
  }

  filterButtons.forEach((btn) => {
    btn.addEventListener("click", () => setMenuFilter(btn.getAttribute("data-filter")));
  });

  document.querySelectorAll("[data-filter-jump]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const targetCategory = btn.getAttribute("data-filter-jump");
      setMenuFilter(targetCategory);
      document.getElementById("menu")?.scrollIntoView({ behavior: "smooth" });
    });
  });

  /* ---------- Database Menu & Reel Hydration ---------- */
  const DISH_SVG_MAP = {
    noodles: `<svg class="dish-art" viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="64" r="46" fill="#121215" /><circle cx="60" cy="62" r="39" fill="#fff7ed" /><path d="M32 58 Q60 44 88 58 Q60 72 32 58" fill="#f59e0b" /><path d="M34 68 Q60 54 86 68" stroke="#ff4d2e" stroke-width="5" fill="none" stroke-linecap="round" /><circle cx="48" cy="48" r="8" fill="#16a34a" /><circle cx="74" cy="48" r="8" fill="#ff4d2e" /><line x1="78" y1="16" x2="106" y2="82" stroke="#451a03" stroke-width="3.5" stroke-linecap="round" /></svg>`,
    tikka: `<svg class="dish-art" viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="64" r="46" fill="#121215" /><circle cx="60" cy="62" r="39" fill="#fffbeb" /><path d="M26 64 A34 34 0 0 0 94 64 Z" fill="#ff4d2e" /><circle cx="48" cy="72" r="7" fill="#9a3412" /><circle cx="68" cy="76" r="6" fill="#c2410c" /><ellipse cx="60" cy="48" rx="22" ry="12" fill="#fde68a" /><circle cx="58" cy="46" r="4" fill="#16a34a" /></svg>`,
    flatbread: `<svg class="dish-art" viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="62" r="45" fill="#d97706" /><circle cx="60" cy="62" r="37" fill="#ff4d2e" /><circle cx="60" cy="62" r="33" fill="#fef08a" /><circle cx="46" cy="52" r="7" fill="#ffffff" /><circle cx="72" cy="56" r="8" fill="#ffffff" /><circle cx="58" cy="76" r="7" fill="#ffffff" /><ellipse cx="48" cy="70" rx="5" ry="3" fill="#16a34a" /><ellipse cx="72" cy="44" rx="5" ry="3" fill="#16a34a" /></svg>`,
    quinoa: `<svg class="dish-art" viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="62" r="45" fill="#121215" /><circle cx="60" cy="62" r="38" fill="#ecfdf5" /><circle cx="48" cy="54" r="14" fill="#22c55e" /><circle cx="72" cy="54" r="13" fill="#84cc16" /><circle cx="60" cy="74" r="14" fill="#ff4d2e" /><circle cx="72" cy="72" r="6" fill="#fde047" /></svg>`,
    gochujang: `<svg class="dish-art" viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="62" r="45" fill="#121215" /><circle cx="60" cy="62" r="38" fill="#fff7ed" /><rect x="38" y="42" width="22" height="18" rx="6" fill="#dc2626" /><rect x="62" y="46" width="20" height="16" rx="6" fill="#ff4d2e" /><circle cx="52" cy="74" r="12" fill="#22c55e" /><circle cx="74" cy="74" r="9" fill="#fde047" /></svg>`,
    cooler: `<svg class="dish-art" viewBox="0 0 120 120" aria-hidden="true"><path d="M40 30 L80 30 L72 96 L48 96 Z" fill="#fef08a" stroke="#ff4d2e" stroke-width="3" /><circle cx="58" cy="54" r="8" fill="#fde047" /><ellipse cx="66" cy="44" rx="8" ry="4" fill="#16a34a" /><line x1="68" y1="16" x2="58" y2="80" stroke="#ff4d2e" stroke-width="4" stroke-linecap="round" /></svg>`,
  };

  async function hydrateLiveMenu() {
    const menuGrid = document.getElementById("menuGrid");
    if (!menuGrid) return;
    try {
      const res = await fetch("/api/menu");
      if (!res.ok) return;
      const data = await res.json();
      const allItems = data.items || [];
      if (!allItems.length) return;

      const mainItems = allItems.filter((i) => !i.is_featured_reel);
      const reelItems = allItems.filter((i) => i.is_featured_reel);

      if (mainItems.length) {
        menuGrid.innerHTML = mainItems
          .map(
            (item) => `
          <article class="card dish-card card-hover" data-category="${escapeHtml(item.category)}">
            <div class="dish-visual">
              <div style="display:flex; justify-content:space-between;">
                <span class="tag">${escapeHtml(item.brand)}</span>
                <span class="tag">${escapeHtml(item.badge)}</span>
              </div>
              ${DISH_SVG_MAP[item.svg_key] || DISH_SVG_MAP.noodles}
              <div class="dish-overlay">
                <button type="button" class="btn btn-primary btn-sm" data-preview="${escapeHtml(item.full_details || item.description)}">
                  Ingredients &amp; Macros
                </button>
              </div>
            </div>
            <div class="dish-body">
              <div>
                <div class="dish-meta-row"><span>★ ${Number(item.rating || 4.9).toFixed(1)} (${item.review_count || 120})</span><span>• ${item.prep_mins} min</span><span>• ${item.kcal} kcal</span></div>
                <div class="dish-top">
                  <h3>${escapeHtml(item.name)}</h3>
                  <span class="dish-price">$${Number(item.price).toFixed(2)}</span>
                </div>
                <p>${escapeHtml(item.description)}</p>
              </div>
              <div class="dish-footer">
                <span class="tag">${escapeHtml(item.diet_tag)}</span>
                <button type="button" class="btn btn-primary btn-sm" data-add-item="${escapeHtml(item.name)}" data-add-price="${Number(item.price).toFixed(2)}">
                  + Add to Tray
                </button>
              </div>
            </div>
          </article>`
          )
          .join("");
        setMenuFilter(activeMenuCategory);
      }

      if (reelViewport && reelItems.length) {
        reelViewport.innerHTML = reelItems
          .map(
            (item) => `
          <article class="card card-hover reel-slide">
            <div>
              <span class="tag">${escapeHtml(item.badge)}</span>
              <h3 style="margin:0.75rem 0 0.35rem;">${escapeHtml(item.name)}</h3>
              <p style="font-size:0.9rem;">${escapeHtml(item.description)}</p>
            </div>
            <div class="dish-footer">
              <strong class="dish-price">$${Number(item.price).toFixed(2)}</strong>
              <button type="button" class="btn btn-primary btn-sm" data-add-item="${escapeHtml(item.name)}" data-add-price="${Number(item.price).toFixed(2)}">+ Add</button>
            </div>
          </article>`
          )
          .join("");
      }
    } catch (_) {}
  }

  hydrateLiveMenu();

  /* ---------- Interactive Order Tray, Promo Code, Split & Share ---------- */
  const trayCountEl = document.getElementById("trayCount");
  const trayModal = document.getElementById("trayModal");
  const openTrayBtn = document.getElementById("openTrayBtn");
  const closeTrayBtn = document.getElementById("closeTrayBtn");
  const trayItemsEl = document.getElementById("trayItems");
  const traySummaryEl = document.getElementById("traySummary");
  const clearTrayBtn = document.getElementById("clearTrayBtn");
  const splitBillBtn = document.getElementById("splitBillBtn");
  const checkoutBtn = document.getElementById("checkoutBtn");

  const promoForm = document.getElementById("promoForm");
  const promoInput = document.getElementById("promoInput");
  const promoAppliedEl = document.getElementById("promoApplied");
  const promoAppliedText = document.getElementById("promoAppliedText");
  const removePromoBtn = document.getElementById("removePromoBtn");

  const splitPanel = document.getElementById("splitPanel");
  const splitPerPersonBadge = document.getElementById("splitPerPersonBadge");
  const splitMinusBtn = document.getElementById("splitMinusBtn");
  const splitPlusBtn = document.getElementById("splitPlusBtn");
  const splitCountVal = document.getElementById("splitCountVal");
  const splitTipPills = document.getElementById("splitTipPills");
  const splitBreakdownText = document.getElementById("splitBreakdownText");
  const copyShareTrayBtn = document.getElementById("copyShareTrayBtn");

  const floatingBar = document.getElementById("floatingTrayBar");
  const floatingLabel = document.getElementById("floatingTrayLabel");
  const floatingSub = document.getElementById("floatingTraySub");
  const floatingViewBtn = document.getElementById("floatingViewTrayBtn");

  function loadTray() {
    try {
      const raw = localStorage.getItem(TRAY_STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch (_) {
      return [];
    }
  }

  function saveTray(items) {
    try {
      localStorage.setItem(TRAY_STORAGE_KEY, JSON.stringify(items));
    } catch (_) {}
  }

  function loadPromo() {
    try {
      const code = (localStorage.getItem(PROMO_STORAGE_KEY) || "").toUpperCase();
      return PROMO_CODES[code] ? code : "";
    } catch (_) {
      return "";
    }
  }

  function savePromo(code) {
    try {
      if (code) localStorage.setItem(PROMO_STORAGE_KEY, code);
      else localStorage.removeItem(PROMO_STORAGE_KEY);
    } catch (_) {}
  }

  let tray = loadTray();
  let activePromo = loadPromo();
  let splitPeople = 2;
  let splitTipPct = 0;

  function addItemToTray(name, price) {
    const existing = tray.find((item) => item.name === name);
    if (existing) {
      existing.qty += 1;
    } else {
      tray.push({ name, price, qty: 1 });
    }
    saveTray(tray);
    renderTray();
    showToast(`Added "${name}" to your tray!`);
  }

  function getTrayTotals() {
    const totalCount = tray.reduce((sum, item) => sum + item.qty, 0);
    const subtotal = tray.reduce((sum, item) => sum + item.price * item.qty, 0);
    const promo = activePromo ? PROMO_CODES[activePromo] : null;
    const discount = promo ? Number((subtotal * promo.rate).toFixed(2)) : 0;
    const discountedSubtotal = Math.max(0, subtotal - discount);
    const delivery = subtotal === 0 || subtotal >= 30 ? 0 : 2.5;
    return {
      totalCount,
      subtotal,
      promo,
      discount,
      delivery,
      total: discountedSubtotal + delivery,
    };
  }

  function renderSplitPanel() {
    if (!splitPanel) return;
    const { totalCount, total } = getTrayTotals();
    if (!totalCount) {
      splitPanel.hidden = true;
      splitBillBtn?.setAttribute("aria-expanded", "false");
      return;
    }
    const tipAmount = Number((total * (splitTipPct / 100)).toFixed(2));
    const grandTotal = total + tipAmount;
    const perPerson = grandTotal / splitPeople;

    if (splitCountVal) splitCountVal.textContent = String(splitPeople);
    if (splitPerPersonBadge) splitPerPersonBadge.textContent = `$${perPerson.toFixed(2)} / person`;
    if (splitBreakdownText) {
      const tipNote = tipAmount > 0 ? ` (incl. $${tipAmount.toFixed(2)} tip)` : "";
      splitBreakdownText.textContent = `Total $${grandTotal.toFixed(2)}${tipNote} split evenly across ${splitPeople} friends.`;
    }
  }

  function renderPromoBox() {
    if (!promoForm || !promoAppliedEl) return;
    if (activePromo && PROMO_CODES[activePromo]) {
      promoForm.style.display = "none";
      promoAppliedEl.hidden = false;
      if (promoAppliedText) {
        promoAppliedText.textContent = `${PROMO_CODES[activePromo].label} active`;
      }
    } else {
      promoForm.style.display = "flex";
      promoAppliedEl.hidden = true;
    }
  }

  function renderTray() {
    const { totalCount, subtotal, promo, discount, delivery, total } = getTrayTotals();
    if (trayCountEl) trayCountEl.textContent = String(totalCount);

    if (floatingBar) {
      floatingBar.classList.toggle("visible", totalCount > 0);
      if (floatingLabel) {
        const displayTotal = promo ? total - delivery : subtotal;
        floatingLabel.textContent = `${totalCount} ${totalCount === 1 ? "item" : "items"} in tray • $${displayTotal.toFixed(2)}`;
      }
      if (floatingSub) {
        const remaining = Math.max(0, 30 - subtotal);
        floatingSub.textContent =
          remaining === 0
            ? "Free Express Delivery unlocked!"
            : `Add $${remaining.toFixed(2)} more for free express delivery`;
      }
    }

    renderPromoBox();

    if (!trayItemsEl || !traySummaryEl) return;

    if (!tray.length) {
      trayItemsEl.innerHTML = `<p style="margin:0.5rem 0;">Your tray is empty. Add a dish or spin the Craving Roulette!</p>`;
      traySummaryEl.innerHTML = "";
      renderSplitPanel();
      return;
    }

    trayItemsEl.innerHTML = tray
      .map(
        (item, index) => `
      <div class="tray-item">
        <div>
          <strong>${escapeHtml(item.name)}</strong>
          <div style="font-size:0.84rem; color:var(--text-muted);">$${item.price.toFixed(2)} each</div>
        </div>
        <div class="qty-controls">
          <button type="button" class="qty-btn" data-qty-delta="-1" data-index="${index}" aria-label="Decrease quantity">−</button>
          <span style="min-width:20px; text-align:center; font-weight:700;">${item.qty}</span>
          <button type="button" class="qty-btn" data-qty-delta="1" data-index="${index}" aria-label="Increase quantity">+</button>
        </div>
      </div>`
      )
      .join("");

    const discountRow =
      promo && discount > 0
        ? `<div class="tray-row discount"><span>Promo (${escapeHtml(activePromo)} -20%)</span><span>-$${discount.toFixed(2)}</span></div>`
        : "";

    traySummaryEl.innerHTML = `
      <div class="tray-row"><span>Subtotal</span><span>$${subtotal.toFixed(2)}</span></div>
      ${discountRow}
      <div class="tray-row"><span>Express Delivery ${subtotal >= 30 ? "(Free over $30!)" : ""}</span><span>${delivery === 0 ? "Free" : "$" + delivery.toFixed(2)}</span></div>
      <div class="tray-row total"><span>Total</span><span>$${total.toFixed(2)}</span></div>
    `;

    trayItemsEl.querySelectorAll("[data-qty-delta]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const idx = Number(btn.getAttribute("data-index"));
        const delta = Number(btn.getAttribute("data-qty-delta"));
        if (!tray[idx]) return;
        tray[idx].qty += delta;
        if (tray[idx].qty <= 0) tray.splice(idx, 1);
        saveTray(tray);
        renderTray();
      });
    });

    renderSplitPanel();
  }

  async function applyPromoCode(rawCode, openModalOnSuccess = false) {
    const code = String(rawCode || "").trim().toUpperCase();
    if (!code) {
      showToast("Enter a promo code like CRISP20.");
      return false;
    }
    const { subtotal } = getTrayTotals();
    try {
      const res = await fetch("/api/promos/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code, subtotal }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || `Promo "${code}" is invalid.`);
        return false;
      }
      PROMO_CODES[data.code] = { rate: data.discount_percent / 100, label: data.label };
      activePromo = data.code;
      savePromo(activePromo);
      renderTray();
      showToast(`Promo ${data.code} applied — ${data.discount_percent}% off!`);
      if (openModalOnSuccess) openTrayModal();
      return true;
    } catch (_) {
      if (!PROMO_CODES[code]) {
        showToast(`Code "${code}" not recognized. Try CRISP20 for 20% off!`);
        return false;
      }
      activePromo = code;
      savePromo(activePromo);
      renderTray();
      showToast(`Promo ${code} applied!`);
      if (openModalOnSuccess) openTrayModal();
      return true;
    }
  }

  document.querySelectorAll("[data-promo-code]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const code = btn.getAttribute("data-promo-code");
      applyPromoCode(code, tray.length > 0);
    });
  });

  if (promoForm) {
    promoForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      if ((await applyPromoCode(promoInput?.value, false)) && promoInput) {
        promoInput.value = "";
      }
    });
  }

  if (removePromoBtn) {
    removePromoBtn.addEventListener("click", () => {
      activePromo = "";
      savePromo("");
      renderTray();
      showToast("Promo code removed.");
    });
  }

  document.addEventListener("click", (e) => {
    const addBtn = e.target.closest("[data-add-item]");
    if (addBtn) {
      const name = addBtn.getAttribute("data-add-item");
      const price = parseFloat(addBtn.getAttribute("data-add-price") || "0");
      addItemToTray(name, price);
      return;
    }

    const previewBtn = e.target.closest("[data-preview]");
    if (previewBtn) {
      openDemoModal("Dish & Nutrition Details", previewBtn.getAttribute("data-preview"));
    }
  });

  function openTrayModal() {
    if (!trayModal) return;
    renderTray();
    trayModal.classList.add("open");
  }

  if (openTrayBtn) openTrayBtn.addEventListener("click", openTrayModal);
  if (floatingViewBtn) floatingViewBtn.addEventListener("click", openTrayModal);
  if (closeTrayBtn && trayModal) {
    closeTrayBtn.addEventListener("click", () => trayModal.classList.remove("open"));
  }
  if (trayModal) {
    trayModal.addEventListener("click", (e) => {
      if (e.target === trayModal) trayModal.classList.remove("open");
    });
  }

  if (clearTrayBtn) {
    clearTrayBtn.addEventListener("click", () => {
      tray = [];
      saveTray(tray);
      renderTray();
      showToast("Order tray cleared.");
    });
  }

  if (splitBillBtn && splitPanel) {
    splitBillBtn.addEventListener("click", () => {
      if (!tray.length) {
        showToast("Add items to split the bill with friends!");
        return;
      }
      splitPanel.hidden = !splitPanel.hidden;
      splitBillBtn.setAttribute("aria-expanded", String(!splitPanel.hidden));
      renderSplitPanel();
    });
  }

  if (splitMinusBtn) {
    splitMinusBtn.addEventListener("click", () => {
      if (splitPeople > 2) {
        splitPeople -= 1;
        renderSplitPanel();
      }
    });
  }

  if (splitPlusBtn) {
    splitPlusBtn.addEventListener("click", () => {
      if (splitPeople < 10) {
        splitPeople += 1;
        renderSplitPanel();
      }
    });
  }

  if (splitTipPills) {
    splitTipPills.querySelectorAll("[data-tip]").forEach((pill) => {
      pill.addEventListener("click", () => {
        splitTipPills.querySelectorAll("[data-tip]").forEach((p) => p.classList.remove("active"));
        pill.classList.add("active");
        splitTipPct = Number(pill.getAttribute("data-tip") || "0");
        renderSplitPanel();
      });
    });
  }

  if (copyShareTrayBtn) {
    copyShareTrayBtn.addEventListener("click", () => {
      if (!tray.length) {
        showToast("Add at least one dish before sharing!");
        return;
      }
      const payload = {
        items: tray.map((i) => [i.name, i.price, i.qty]),
        promo: activePromo || "",
      };
      const encoded = btoa(unescape(encodeURIComponent(JSON.stringify(payload))));
      const baseUrl = window.location.href.split("#")[0];
      const shareUrl = `${baseUrl}#tray=${encoded}`;
      window.history.replaceState(null, "", `#tray=${encoded}`);
      copyText(shareUrl, "Shareable order link copied! Send it to friends.");
    });
  }

  /* ---------- Customer Auth Modal & Checkout Modal ---------- */
  const openAuthBtn = document.getElementById("openAuthBtn");
  const authModal = document.getElementById("authModal");
  const closeAuthBtn = document.getElementById("closeAuthBtn");
  const authModalBody = document.getElementById("authModalBody");

  const checkoutModal = document.getElementById("checkoutModal");
  const closeCheckoutBtn = document.getElementById("closeCheckoutBtn");
  const checkoutForm = document.getElementById("checkoutForm");
  const checkoutTotalsSummary = document.getElementById("checkoutTotalsSummary");
  const checkoutTipPills = document.getElementById("checkoutTipPills");
  let checkoutTipPct = 0;
  let currentUser = null;

  async function refreshCurrentUser() {
    try {
      const res = await fetch("/api/auth/me");
      if (res.ok) {
        const data = await res.json();
        currentUser = data.user || null;
      }
    } catch (_) {
      currentUser = null;
    }
    if (openAuthBtn) {
      openAuthBtn.textContent = currentUser
        ? `Hi, ${currentUser.name.split(" ")[0]}`
        : "Sign In";
    }
  }

  async function renderAuthModalContent(mode = "login") {
    if (!authModalBody) return;
    if (currentUser) {
      let ordersHtml = `<p style="font-size:0.86rem;">Loading recent orders...</p>`;
      try {
        const res = await fetch("/api/orders/mine");
        if (res.ok) {
          const data = await res.json();
          const orders = data.orders || [];
          ordersHtml = orders.length
            ? orders
                .slice(0, 5)
                .map(
                  (o) => `
              <a href="track.html?code=${encodeURIComponent(o.order_code)}" class="recent-order-btn">
                <strong>#${escapeHtml(o.order_code)} • $${o.total.toFixed(2)}</strong>
                <span>${escapeHtml(o.status.replace(/_/g, " "))} →</span>
              </a>`
                )
                .join("")
            : `<p style="font-size:0.86rem;">No orders placed yet.</p>`;
        }
      } catch (_) {}

      authModalBody.innerHTML = `
        <p style="margin-bottom:0.85rem;">Signed in as <strong>${escapeHtml(currentUser.name)}</strong> (${escapeHtml(currentUser.email)})</p>
        <form id="profileSaveForm" class="form-grid" style="margin-bottom:1.25rem;">
          <div class="field">
            <label for="profPhone">Saved Phone</label>
            <input id="profPhone" type="tel" class="input" value="${escapeHtml(currentUser.phone || "")}" placeholder="+1 (555) 234-8910" />
          </div>
          <div class="field">
            <label for="profAddress">Saved Delivery Address</label>
            <input id="profAddress" type="text" class="input" value="${escapeHtml(currentUser.default_address || "")}" placeholder="420 Market St, Apt 8B" />
          </div>
          <div style="display:flex; gap:0.5rem; justify-content:space-between; flex-wrap:wrap;">
            <button type="submit" class="btn btn-primary btn-sm">Save Address</button>
            <button type="button" class="btn btn-outline btn-sm" id="modalSignOutBtn">Sign Out</button>
          </div>
        </form>
        <h4 style="margin-bottom:0.55rem;">Your Order History</h4>
        <div class="recent-orders-list">${ordersHtml}</div>
      `;

      document.getElementById("profileSaveForm")?.addEventListener("submit", async (e) => {
        e.preventDefault();
        const phone = document.getElementById("profPhone").value.trim();
        const defaultAddress = document.getElementById("profAddress").value.trim();
        const res = await fetch("/api/auth/profile", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ phone, default_address: defaultAddress }),
        });
        const data = await res.json();
        if (res.ok) {
          currentUser = data.user;
          showToast("Saved delivery details!");
        } else {
          showToast(data.error || "Could not update profile.");
        }
      });

      document.getElementById("modalSignOutBtn")?.addEventListener("click", async () => {
        await fetch("/api/auth/logout", { method: "POST" });
        currentUser = null;
        await refreshCurrentUser();
        renderAuthModalContent("login");
        showToast("Signed out.");
      });
      return;
    }

    authModalBody.innerHTML = `
      <div class="auth-tabs">
        <button type="button" class="choice-pill ${mode === "login" ? "active" : ""}" id="tabLoginBtn">Sign In</button>
        <button type="button" class="choice-pill ${mode === "register" ? "active" : ""}" id="tabRegisterBtn">Create Account</button>
      </div>
      <form id="customerAuthForm" class="form-grid">
        ${
          mode === "register"
            ? `<div class="field"><label for="authName">Full Name</label><input id="authName" type="text" class="input" placeholder="Priya Sharma" required /></div>`
            : ""
        }
        <div class="field">
          <label for="authEmail">Email Address</label>
          <input id="authEmail" type="email" class="input" placeholder="priya@hearthanddash.local" required />
        </div>
        <div class="field">
          <label for="authPass">Password</label>
          <input id="authPass" type="password" class="input" placeholder="At least 6 characters" required />
        </div>
        ${
          mode === "register"
            ? `<div class="field"><label for="authPhone">Phone (Optional)</label><input id="authPhone" type="tel" class="input" placeholder="+1 (555) 234-8910" /></div>
               <div class="field"><label for="authAddr">Default Address (Optional)</label><input id="authAddr" type="text" class="input" placeholder="420 Market St, Downtown" /></div>`
            : ""
        }
        <div style="display:flex; gap:0.5rem; flex-wrap:wrap; align-items:center;">
          <button type="submit" class="btn btn-primary">${mode === "login" ? "Sign In" : "Create Account"}</button>
          ${
            mode === "login"
              ? `<button type="button" class="btn btn-outline btn-sm" id="fillDemoCustomerBtn">Use Demo Customer</button>`
              : ""
          }
        </div>
      </form>
    `;

    document.getElementById("tabLoginBtn")?.addEventListener("click", () => renderAuthModalContent("login"));
    document.getElementById("tabRegisterBtn")?.addEventListener("click", () => renderAuthModalContent("register"));
    document.getElementById("fillDemoCustomerBtn")?.addEventListener("click", () => {
      document.getElementById("authEmail").value = "priya@hearthanddash.local";
      document.getElementById("authPass").value = "Customer123!";
    });

    document.getElementById("customerAuthForm")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const email = document.getElementById("authEmail").value.trim();
      const password = document.getElementById("authPass").value;
      const body =
        mode === "register"
          ? {
              name: document.getElementById("authName").value.trim(),
              email,
              password,
              phone: document.getElementById("authPhone")?.value.trim() || "",
              default_address: document.getElementById("authAddr")?.value.trim() || "",
            }
          : { email, password };

      const res = await fetch(mode === "register" ? "/api/auth/register" : "/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Authentication failed.");
        return;
      }
      currentUser = data.user;
      await refreshCurrentUser();
      renderAuthModalContent();
      showToast(`Welcome, ${currentUser.name.split(" ")[0]}!`);
    });
  }

  if (openAuthBtn && authModal) {
    openAuthBtn.addEventListener("click", async () => {
      await refreshCurrentUser();
      await renderAuthModalContent("login");
      authModal.classList.add("open");
    });
  }
  closeAuthBtn?.addEventListener("click", () => authModal?.classList.remove("open"));
  authModal?.addEventListener("click", (e) => {
    if (e.target === authModal) authModal.classList.remove("open");
  });

  function renderCheckoutSummary() {
    if (!checkoutTotalsSummary) return;
    const { subtotal, promo, discount, delivery, total } = getTrayTotals();
    const tipAmount = Number(((total * checkoutTipPct) / 100).toFixed(2));
    const grandTotal = total + tipAmount;
    checkoutTotalsSummary.innerHTML = `
      <div class="tray-row"><span>Subtotal</span><span>$${subtotal.toFixed(2)}</span></div>
      ${promo && discount > 0 ? `<div class="tray-row discount"><span>Promo (${escapeHtml(activePromo)})</span><span>-$${discount.toFixed(2)}</span></div>` : ""}
      <div class="tray-row"><span>Express Delivery</span><span>${delivery === 0 ? "Free" : "$" + delivery.toFixed(2)}</span></div>
      <div class="tray-row"><span>Rider Tip (${checkoutTipPct}%)</span><span>$${tipAmount.toFixed(2)}</span></div>
      <div class="tray-row total"><span>Order Total</span><span>$${grandTotal.toFixed(2)}</span></div>
    `;
  }

  if (checkoutTipPills) {
    checkoutTipPills.querySelectorAll("[data-co-tip]").forEach((pill) => {
      pill.addEventListener("click", () => {
        checkoutTipPills.querySelectorAll("[data-co-tip]").forEach((p) => p.classList.remove("active"));
        pill.classList.add("active");
        checkoutTipPct = Number(pill.getAttribute("data-co-tip") || "0");
        renderCheckoutSummary();
      });
    });
  }

  if (checkoutBtn) {
    checkoutBtn.addEventListener("click", async () => {
      if (!tray.length) {
        showToast("Add at least one dish before checking out.");
        return;
      }
      trayModal?.classList.remove("open");
      if (checkoutModal) {
        await refreshCurrentUser();
        const coName = document.getElementById("coName");
        const coPhone = document.getElementById("coPhone");
        const coAddr = document.getElementById("coAddress");
        if (currentUser) {
          if (coName && !coName.value) coName.value = currentUser.name;
          if (coPhone && !coPhone.value) coPhone.value = currentUser.phone || "";
          if (coAddr && !coAddr.value) coAddr.value = currentUser.default_address || "";
        }
        renderCheckoutSummary();
        checkoutModal.classList.add("open");
      }
    });
  }

  closeCheckoutBtn?.addEventListener("click", () => checkoutModal?.classList.remove("open"));
  checkoutModal?.addEventListener("click", (e) => {
    if (e.target === checkoutModal) checkoutModal.classList.remove("open");
  });

  if (checkoutForm) {
    checkoutForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const submitBtn = document.getElementById("submitOrderBtn");
      if (submitBtn) submitBtn.disabled = true;

      try {
        const res = await fetch("/api/orders", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            customer_name: document.getElementById("coName").value.trim(),
            customer_phone: document.getElementById("coPhone").value.trim(),
            delivery_address: document.getElementById("coAddress").value.trim(),
            delivery_notes: document.getElementById("coNotes").value.trim(),
            items: tray,
            promo_code: activePromo,
            tip_percent: checkoutTipPct,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          showToast(data.error || "Could not place order.");
          return;
        }

        const orderCode = data.order.order_code;
        try {
          const recent = JSON.parse(localStorage.getItem("hearth-dash-recent-orders") || "[]");
          const nextRecent = [orderCode, ...recent.filter((c) => c !== orderCode)].slice(0, 8);
          localStorage.setItem("hearth-dash-recent-orders", JSON.stringify(nextRecent));
        } catch (_) {}

        tray = [];
        activePromo = "";
        saveTray(tray);
        savePromo("");
        renderTray();
        checkoutModal?.classList.remove("open");
        showToast(`Order #${orderCode} fired to kitchen! Redirecting to live tracker...`);
        setTimeout(() => {
          window.location.href = `track.html?code=${encodeURIComponent(orderCode)}`;
        }, 700);
      } catch (_) {
        showToast("Network error placing order. Please try again.");
      } finally {
        if (submitBtn) submitBtn.disabled = false;
      }
    });
  }

  refreshCurrentUser();

  function hydrateTrayFromHash() {
    const hash = window.location.hash || "";
    if (!hash.startsWith("#tray=")) return;
    try {
      const encoded = hash.slice(6);
      const parsed = JSON.parse(decodeURIComponent(escape(atob(encoded))));
      if (parsed && Array.isArray(parsed.items)) {
        const cleanItems = parsed.items
          .filter((row) => Array.isArray(row) && typeof row[0] === "string" && Number.isFinite(row[1]) && row[1] > 0)
          .map((row) => ({
            name: row[0].slice(0, 80),
            price: Number(row[1]),
            qty: Math.max(1, Math.min(20, Math.round(Number(row[2]) || 1))),
          }));
        if (cleanItems.length) {
          tray = cleanItems;
          saveTray(tray);
          if (typeof parsed.promo === "string" && PROMO_CODES[parsed.promo.toUpperCase()]) {
            activePromo = parsed.promo.toUpperCase();
            savePromo(activePromo);
          }
          renderTray();
          openTrayModal();
          showToast("Loaded shared order tray!");
        }
      }
    } catch (_) {}
  }

  renderTray();
  hydrateTrayFromHash();

  /* ---------- Gen-Z Craving Roulette Spinner ---------- */
  const spinBtn = document.getElementById("spinCravingBtn");
  const addSpinBtn = document.getElementById("addSpinPickBtn");
  const wheelResult = document.getElementById("wheelResult");
  const wheelEmoji = document.getElementById("wheelEmoji");
  const wheelDishName = document.getElementById("wheelDishName");
  const wheelDishMeta = document.getElementById("wheelDishMeta");

  if (spinBtn && wheelResult) {
    const picks = [
      { emoji: "🍜", name: "Chili Sesame Noodles", price: 13.5, meta: "Wok & Ember • 15 min • Spicy Vegan" },
      { emoji: "🍛", name: "Charred Tikka Rice Bowl", price: 15.0, meta: "Saffron & Clay • 38g Protein" },
      { emoji: "🍕", name: "Pesto Burrata Flatbread", price: 14.25, meta: "Pesto & Crust • 48h Sourdough" },
      { emoji: "🥗", name: "Harvest Quinoa Bowl", price: 12.75, meta: "GreenFork Lab • 540 kcal Fresh" },
      { emoji: "🍚", name: "Gochujang Crunch Bowl", price: 14.5, meta: "Wok & Ember • Sweet-Heat Crunch" },
      { emoji: "🥟", name: "Crispy Lotus Bao Trio", price: 11.5, meta: "Trending Drop • Pillow Steamed Bao" },
    ];

    let selectedPick = null;
    let isSpinning = false;

    spinBtn.addEventListener("click", () => {
      if (isSpinning) return;
      isSpinning = true;
      if (addSpinBtn) addSpinBtn.disabled = true;
      wheelResult.classList.add("spinning");

      let ticks = 0;
      const interval = setInterval(() => {
        const temp = picks[ticks % picks.length];
        wheelEmoji.textContent = temp.emoji;
        wheelDishName.textContent = temp.name;
        wheelDishMeta.textContent = "Matching your vibe...";
        ticks += 1;

        if (ticks >= 10) {
          clearInterval(interval);
          selectedPick = picks[Math.floor(Math.random() * picks.length)];
          wheelEmoji.textContent = selectedPick.emoji;
          wheelDishName.textContent = `${selectedPick.name} — $${selectedPick.price.toFixed(2)}`;
          wheelDishMeta.textContent = selectedPick.meta;
          wheelResult.classList.remove("spinning");
          if (addSpinBtn) addSpinBtn.disabled = false;
          isSpinning = false;
        }
      }, 75);
    });

    if (addSpinBtn) {
      addSpinBtn.addEventListener("click", () => {
        if (!selectedPick) return;
        addItemToTray(selectedPick.name, selectedPick.price);
      });
    }
  }

  /* ---------- Interactive Custom Bowl Builder + Live SVG Preview ---------- */
  const builderGroups = document.querySelectorAll("[data-builder-group]");
  if (builderGroups.length) {
    const state = {
      base: { name: "Jasmine Rice", kcal: 240, price: 6.0, protein: 5, spice: 0 },
      protein: { name: "Charred Tikka", kcal: 260, price: 5.5, protein: 28, spice: 2 },
      sauce: { name: "Chili Sesame", kcal: 90, price: 1.5, protein: 2, spice: 3 },
      topping: { name: "Toasted Sesame", kcal: 25, price: 0.0, protein: 1, spice: 0 },
    };

    const SVG_BASE = {
      "Jasmine Rice": `
        <circle cx="110" cy="112" r="56" fill="#fffdf7" stroke="#f3ead8" stroke-width="2" />
        <ellipse cx="92" cy="96" rx="5" ry="2.2" transform="rotate(-20 92 96)" fill="#e7dcc6" />
        <ellipse cx="128" cy="100" rx="5" ry="2.2" transform="rotate(24 128 100)" fill="#e7dcc6" />
        <ellipse cx="106" cy="134" rx="5" ry="2.2" transform="rotate(10 106 134)" fill="#e7dcc6" />
        <ellipse cx="82" cy="120" rx="5" ry="2.2" transform="rotate(-35 82 120)" fill="#e7dcc6" />
        <ellipse cx="136" cy="126" rx="5" ry="2.2" transform="rotate(15 136 126)" fill="#e7dcc6" />`,
      Quinoa: `
        <circle cx="110" cy="112" r="56" fill="#f6e7cb" stroke="#e2c89d" stroke-width="2" />
        <circle cx="84" cy="92" r="3" fill="#d97706" opacity="0.65" />
        <circle cx="132" cy="96" r="3" fill="#b45309" opacity="0.6" />
        <circle cx="96" cy="136" r="3" fill="#d97706" opacity="0.65" />
        <circle cx="128" cy="132" r="2.8" fill="#92400e" opacity="0.55" />
        <circle cx="76" cy="118" r="2.8" fill="#b45309" opacity="0.6" />
        <circle cx="144" cy="114" r="3" fill="#d97706" opacity="0.65" />`,
      "Wok Noodles": `
        <circle cx="110" cy="112" r="56" fill="#fef3c7" />
        <path d="M64 98 Q88 80 112 98 T156 96" fill="none" stroke="#f59e0b" stroke-width="6.5" stroke-linecap="round" />
        <path d="M62 114 Q88 96 114 114 T158 112" fill="none" stroke="#d97706" stroke-width="6" stroke-linecap="round" />
        <path d="M68 130 Q92 114 116 130 T152 128" fill="none" stroke="#f59e0b" stroke-width="6.5" stroke-linecap="round" />
        <path d="M78 144 Q102 132 138 144" fill="none" stroke="#fbbf24" stroke-width="5" stroke-linecap="round" />`,
      "Cauliflower Rice": `
        <circle cx="110" cy="112" r="56" fill="#f7fee7" stroke="#d9f99d" stroke-width="2" />
        <circle cx="88" cy="94" r="6" fill="#ecfccb" />
        <circle cx="132" cy="98" r="7" fill="#ecfccb" />
        <circle cx="82" cy="128" r="6" fill="#dcfce7" />
        <circle cx="134" cy="126" r="6.5" fill="#ecfccb" />
        <circle cx="110" cy="138" r="5.5" fill="#dcfce7" />`,
      "Herb Couscous": `
        <circle cx="110" cy="112" r="56" fill="#fef9c3" stroke="#fde047" stroke-width="2" />
        <circle cx="84" cy="94" r="2.6" fill="#ca8a04" />
        <circle cx="134" cy="94" r="2.6" fill="#16a34a" />
        <circle cx="88" cy="132" r="2.6" fill="#16a34a" />
        <circle cx="130" cy="134" r="2.6" fill="#ca8a04" />
        <circle cx="112" cy="84" r="2.6" fill="#ca8a04" />`,
    };

    const SVG_PROTEIN = {
      "Charred Tikka": `
        <g>
          <rect x="74" y="78" width="26" height="22" rx="8" transform="rotate(-14 87 89)" fill="#dc2626" />
          <rect x="112" y="76" width="28" height="22" rx="8" transform="rotate(12 126 87)" fill="#ea580c" />
          <rect x="72" y="114" width="28" height="22" rx="8" transform="rotate(16 86 125)" fill="#c2410c" />
          <rect x="116" y="116" width="26" height="22" rx="8" transform="rotate(-10 129 127)" fill="#ff4d2e" />
          <line x1="78" y1="84" x2="92" y2="92" stroke="#450a0a" stroke-width="2.5" stroke-linecap="round" opacity="0.55" />
          <line x1="118" y1="82" x2="132" y2="90" stroke="#450a0a" stroke-width="2.5" stroke-linecap="round" opacity="0.55" />
          <circle cx="106" cy="108" r="14" fill="#22c55e" opacity="0.92" />
        </g>`,
      "Crispy Tofu": `
        <g>
          <rect x="74" y="80" width="24" height="24" rx="5" transform="rotate(-12 86 92)" fill="#fde68a" stroke="#d97706" stroke-width="2.5" />
          <rect x="116" y="78" width="24" height="24" rx="5" transform="rotate(15 128 90)" fill="#fef08a" stroke="#d97706" stroke-width="2.5" />
          <rect x="76" y="116" width="24" height="24" rx="5" transform="rotate(10 88 128)" fill="#fde047" stroke="#b45309" stroke-width="2.5" />
          <rect x="118" y="114" width="24" height="24" rx="5" transform="rotate(-8 130 126)" fill="#fde68a" stroke="#d97706" stroke-width="2.5" />
          <circle cx="106" cy="108" r="12" fill="#16a34a" />
        </g>`,
      "Teriyaki Chicken": `
        <g>
          <ellipse cx="88" cy="90" rx="18" ry="11" transform="rotate(-24 88 90)" fill="#9a3412" />
          <ellipse cx="126" cy="88" rx="18" ry="11" transform="rotate(20 126 88)" fill="#7c2d12" />
          <ellipse cx="88" cy="126" rx="18" ry="11" transform="rotate(18 88 126)" fill="#b45309" />
          <ellipse cx="126" cy="126" rx="18" ry="11" transform="rotate(-18 126 126)" fill="#9a3412" />
          <circle cx="108" cy="108" r="11" fill="#84cc16" />
          <circle cx="108" cy="108" r="4.5" fill="#ecfccb" />
        </g>`,
      "Peri-Peri Paneer": `
        <g>
          <rect x="74" y="78" width="26" height="24" rx="6" transform="rotate(-10 87 90)" fill="#fff7ed" stroke="#ea580c" stroke-width="3" />
          <rect x="114" y="78" width="26" height="24" rx="6" transform="rotate(14 127 90)" fill="#ffedd5" stroke="#dc2626" stroke-width="3" />
          <rect x="76" y="114" width="26" height="24" rx="6" transform="rotate(12 89 126)" fill="#ffedd5" stroke="#ea580c" stroke-width="3" />
          <rect x="116" y="114" width="26" height="24" rx="6" transform="rotate(-12 129 126)" fill="#fff7ed" stroke="#dc2626" stroke-width="3" />
          <circle cx="108" cy="108" r="11" fill="#16a34a" />
        </g>`,
      "Garlic Shrimp": `
        <g>
          <path d="M74 96 C74 78, 98 78, 96 96 C94 104, 84 102, 84 96" fill="none" stroke="#fb7185" stroke-width="9" stroke-linecap="round" />
          <path d="M120 86 C138 82, 144 104, 126 106 C118 106, 120 96, 126 96" fill="none" stroke="#f97316" stroke-width="9" stroke-linecap="round" />
          <path d="M80 132 C76 116, 98 114, 98 130 C98 138, 88 138, 88 132" fill="none" stroke="#fb7185" stroke-width="9" stroke-linecap="round" />
          <path d="M118 128 C124 114, 144 120, 134 134 C128 140, 120 134, 124 128" fill="none" stroke="#f97316" stroke-width="9" stroke-linecap="round" />
          <circle cx="108" cy="110" r="10" fill="#22c55e" />
        </g>`,
    };

    const SVG_SAUCE = {
      "Chili Sesame": `
        <path d="M74 102 Q108 82 142 104 Q112 126 78 118" fill="none" stroke="#ff4d2e" stroke-width="5" stroke-linecap="round" />
        <circle cx="96" cy="96" r="2.2" fill="#fef3c7" />
        <circle cx="122" cy="102" r="2.2" fill="#fef3c7" />`,
      "Velvet Makhani": `
        <path d="M74 106 Q110 86 144 106 Q112 130 78 116" fill="none" stroke="#f97316" stroke-width="7" stroke-linecap="round" opacity="0.92" />
        <path d="M84 106 Q110 94 134 108" fill="none" stroke="#fff7ed" stroke-width="2.5" stroke-linecap="round" />`,
      "Lemon Tahini": `
        <path d="M74 104 Q108 86 144 106 Q110 128 76 116" fill="none" stroke="#fef08a" stroke-width="6" stroke-linecap="round" />
        <ellipse cx="136" cy="98" rx="6" ry="3.2" transform="rotate(-25 136 98)" fill="#16a34a" />
        <ellipse cx="82" cy="122" rx="5.5" ry="3" transform="rotate(20 82 122)" fill="#16a34a" />`,
      "Gochujang Honey": `
        <path d="M72 104 Q108 80 146 106 Q112 132 76 118" fill="none" stroke="#b91c1c" stroke-width="6" stroke-linecap="round" />
        <path d="M82 106 Q110 92 136 108" fill="none" stroke="#fbbf24" stroke-width="2.5" stroke-linecap="round" />`,
      "Basil Pesto": `
        <path d="M74 104 Q110 84 144 106 Q110 128 76 116" fill="none" stroke="#15803d" stroke-width="6" stroke-linecap="round" />
        <circle cx="96" cy="98" r="3" fill="#86efac" />
        <circle cx="128" cy="112" r="3" fill="#86efac" />`,
    };

    const SVG_TOPPING = {
      "Toasted Sesame": `
        <ellipse cx="96" cy="92" rx="3" ry="1.6" transform="rotate(20 96 92)" fill="#fef3c7" />
        <ellipse cx="124" cy="96" rx="3" ry="1.6" transform="rotate(-25 124 96)" fill="#121215" />
        <ellipse cx="102" cy="124" rx="3" ry="1.6" transform="rotate(35 102 124)" fill="#fef3c7" />
        <ellipse cx="128" cy="120" rx="3" ry="1.6" transform="rotate(-15 128 120)" fill="#121215" />`,
      "Crispy Shallots": `
        <path d="M88 94 Q96 86 104 94" fill="none" stroke="#92400e" stroke-width="3.2" stroke-linecap="round" />
        <path d="M116 92 Q124 84 132 92" fill="none" stroke="#b45309" stroke-width="3.2" stroke-linecap="round" />
        <path d="M94 128 Q102 120 110 128" fill="none" stroke="#92400e" stroke-width="3.2" stroke-linecap="round" />
        <path d="M118 124 Q126 116 134 124" fill="none" stroke="#b45309" stroke-width="3.2" stroke-linecap="round" />`,
      "Smashed Avocado": `
        <circle cx="136" cy="108" r="14" fill="#84cc16" stroke="#4d7c0f" stroke-width="2" />
        <circle cx="136" cy="108" r="6" fill="#78350f" />`,
      "Pickled Jalapenos": `
        <circle cx="86" cy="106" r="7" fill="none" stroke="#16a34a" stroke-width="3.5" />
        <circle cx="132" cy="96" r="7" fill="none" stroke="#15803d" stroke-width="3.5" />
        <circle cx="116" cy="134" r="7" fill="none" stroke="#16a34a" stroke-width="3.5" />`,
    };

    const BASE_TITLE = {
      "Jasmine Rice": "Silk",
      Quinoa: "Harvest",
      "Wok Noodles": "Street",
      "Cauliflower Rice": "Cloud",
      "Herb Couscous": "Sun",
    };
    const PROTEIN_TITLE = {
      "Charred Tikka": "Ember",
      "Crispy Tofu": "Zen",
      "Teriyaki Chicken": "Glaze",
      "Peri-Peri Paneer": "Blaze",
      "Garlic Shrimp": "Tide",
    };
    const SAUCE_TITLE = {
      "Chili Sesame": "Dragon",
      "Velvet Makhani": "Saffron",
      "Lemon Tahini": "Citrus",
      "Gochujang Honey": "Seoul",
      "Basil Pesto": "Verde",
    };

    const summaryEl = document.getElementById("builderSummaryText");
    const kcalEl = document.getElementById("builderKcal");
    const priceEl = document.getElementById("builderPrice");
    const addCustomBtn = document.getElementById("addCustomBowlBtn");
    const shareCustomBtn = document.getElementById("shareCustomBowlBtn");
    const customNameEl = document.getElementById("builderCustomName");
    const builderStageEl = document.querySelector(".builder-stage");
    const svgWrap = document.getElementById("builderSvgWrap");
    const svgBaseLayer = document.getElementById("svgBaseLayer");
    const svgProteinLayer = document.getElementById("svgProteinLayer");
    const svgSauceLayer = document.getElementById("svgSauceLayer");
    const svgToppingLayer = document.getElementById("svgToppingLayer");
    const svgSteamBurst = document.getElementById("svgSteamBurst");
    const proteinValEl = document.getElementById("builderProteinVal");
    const proteinBarEl = document.getElementById("builderProteinBar");
    const spiceValEl = document.getElementById("builderSpiceVal");
    const spiceBarEl = document.getElementById("builderSpiceBar");
    const flavorTagsEl = document.getElementById("builderFlavorTags");

    function getCustomBowlName() {
      return `The ${PROTEIN_TITLE[state.protein.name] || "Chef"} ${BASE_TITLE[state.base.name] || "Craft"} ${SAUCE_TITLE[state.sauce.name] || "Bowl"}`;
    }

    function triggerAnim(el, className) {
      if (!el) return;
      el.classList.remove(className);
      void el.getBoundingClientRect();
      el.classList.add(className);
    }

    function updateBuilderDisplay(animate = false, changedGroup = "") {
      const totalKcal = state.base.kcal + state.protein.kcal + state.sauce.kcal + state.topping.kcal;
      const totalPrice = state.base.price + state.protein.price + state.sauce.price + state.topping.price;
      const totalProtein = state.base.protein + state.protein.protein + state.sauce.protein + state.topping.protein;
      const totalSpice = state.base.spice + state.protein.spice + state.sauce.spice + state.topping.spice;

      const chefName = getCustomBowlName();
      if (customNameEl) customNameEl.textContent = chefName;
      if (summaryEl) {
        summaryEl.textContent = `${state.base.name} • ${state.protein.name} • ${state.sauce.name} • ${state.topping.name}`;
      }
      if (kcalEl) kcalEl.textContent = `${totalKcal} kcal`;
      if (priceEl) priceEl.textContent = `$${totalPrice.toFixed(2)}`;

      if (svgBaseLayer) svgBaseLayer.innerHTML = SVG_BASE[state.base.name] || "";
      if (svgProteinLayer) svgProteinLayer.innerHTML = SVG_PROTEIN[state.protein.name] || "";
      if (svgSauceLayer) svgSauceLayer.innerHTML = SVG_SAUCE[state.sauce.name] || "";
      if (svgToppingLayer) svgToppingLayer.innerHTML = SVG_TOPPING[state.topping.name] || "";

      if (animate) {
        triggerAnim(builderStageEl, "stage-pulse");
        triggerAnim(svgWrap, "pop");
        triggerAnim(svgSteamBurst, "puff");
        triggerAnim(customNameEl, "flash");
        const layerMap = {
          base: svgBaseLayer,
          protein: svgProteinLayer,
          sauce: svgSauceLayer,
          topping: svgToppingLayer,
        };
        if (changedGroup && layerMap[changedGroup]) {
          triggerAnim(layerMap[changedGroup], "layer-drop");
        } else {
          triggerAnim(svgBaseLayer, "layer-drop");
          triggerAnim(svgProteinLayer, "layer-drop");
          triggerAnim(svgSauceLayer, "layer-drop");
          triggerAnim(svgToppingLayer, "layer-drop");
        }
      }

      if (proteinValEl) proteinValEl.textContent = `${totalProtein}g`;
      if (proteinBarEl) proteinBarEl.style.width = `${Math.min(100, Math.round((totalProtein / 45) * 100))}%`;

      const spiceLabel = totalSpice >= 4 ? "Fiery" : totalSpice >= 2 ? "Medium" : totalSpice >= 1 ? "Mild" : "Zero Heat";
      if (spiceValEl) spiceValEl.textContent = spiceLabel;
      if (spiceBarEl) spiceBarEl.style.width = `${Math.max(10, Math.min(100, Math.round((totalSpice / 6) * 100)))}%`;

      if (flavorTagsEl) {
        const tags = [];
        if (state.protein.name === "Crispy Tofu" || state.protein.name === "Peri-Peri Paneer") {
          tags.push(state.protein.name === "Crispy Tofu" ? "🌱 Plant-Based" : "🧀 Veg Protein");
        }
        if (totalProtein >= 32) tags.push("💪 High-Protein");
        if (state.base.name === "Quinoa" || state.base.name === "Cauliflower Rice") {
          tags.push("🌾 Gluten-Free Base");
        }
        if (state.base.name === "Cauliflower Rice") tags.push("🥗 Low-Carb");
        tags.push("⚡ 15 min");
        flavorTagsEl.innerHTML = tags.map((t) => `<span class="tag">${t}</span>`).join("");
      }

      return { totalPrice, chefName };
    }

    builderGroups.forEach((group) => {
      const groupName = group.getAttribute("data-builder-group");
      const pills = group.querySelectorAll(".choice-pill");
      pills.forEach((pill) => {
        pill.addEventListener("click", () => {
          pills.forEach((p) => p.classList.remove("active"));
          pill.classList.add("active");
          state[groupName] = {
            name: pill.getAttribute("data-choice"),
            kcal: Number(pill.getAttribute("data-kcal") || 0),
            price: parseFloat(pill.getAttribute("data-price") || "0"),
            protein: Number(pill.getAttribute("data-protein") || 0),
            spice: Number(pill.getAttribute("data-spice") || 0),
          };
          updateBuilderDisplay(true, groupName);
        });
      });
    });

    if (addCustomBtn) {
      addCustomBtn.addEventListener("click", () => {
        const { totalPrice, chefName } = updateBuilderDisplay(false);
        const bowlName = `${chefName} (${state.protein.name} • ${state.base.name})`;
        addItemToTray(bowlName, totalPrice);
      });
    }

    if (shareCustomBtn) {
      shareCustomBtn.addEventListener("click", () => {
        const recipeSlug = [state.base.name, state.protein.name, state.sauce.name, state.topping.name]
          .map((s) => encodeURIComponent(s))
          .join("|");
        const baseUrl = window.location.href.split("#")[0];
        const shareUrl = `${baseUrl}#bowl=${recipeSlug}`;
        window.history.replaceState(null, "", `#bowl=${recipeSlug}`);
        copyText(shareUrl, `Copied "${getCustomBowlName()}" recipe link!`);
      });
    }

    function hydrateBowlFromHash() {
      const hash = window.location.hash || "";
      if (!hash.startsWith("#bowl=")) return;
      const parts = hash.slice(6).split("|").map((s) => decodeURIComponent(s));
      const keys = ["base", "protein", "sauce", "topping"];
      let matched = false;
      keys.forEach((groupName, idx) => {
        const targetChoice = parts[idx];
        if (!targetChoice) return;
        const group = document.querySelector(`[data-builder-group="${groupName}"]`);
        const pill = Array.from(group?.querySelectorAll(".choice-pill") || []).find(
          (p) => p.getAttribute("data-choice") === targetChoice
        );
        if (pill) {
          group.querySelectorAll(".choice-pill").forEach((p) => p.classList.remove("active"));
          pill.classList.add("active");
          state[groupName] = {
            name: pill.getAttribute("data-choice"),
            kcal: Number(pill.getAttribute("data-kcal") || 0),
            price: parseFloat(pill.getAttribute("data-price") || "0"),
            protein: Number(pill.getAttribute("data-protein") || 0),
            spice: Number(pill.getAttribute("data-spice") || 0),
          };
          matched = true;
        }
      });
      if (matched) {
        updateBuilderDisplay(true);
        document.getElementById("builder")?.scrollIntoView({ behavior: "smooth" });
        showToast(`Loaded "${getCustomBowlName()}" recipe!`);
      }
    }

    updateBuilderDisplay(false);
    hydrateBowlFromHash();
  }

  /* ---------- Info / Dish Quick-View Modal ---------- */
  const demoModal = document.getElementById("demoModal");
  const modalBody = document.getElementById("modalBody");
  const modalTitle = document.getElementById("modalTitle");

  function openDemoModal(title, body) {
    if (!demoModal) return;
    if (title && modalTitle) modalTitle.textContent = title;
    if (body && modalBody) modalBody.textContent = body;
    demoModal.classList.add("open");
  }

  document.querySelectorAll("[data-open-modal]").forEach((btn) => {
    btn.addEventListener("click", () => {
      openDemoModal(
        "Live Kitchen Status",
        "All 4 kitchen stations (Wok & Ember, Saffron & Clay, Pesto & Crust, GreenFork Lab) are firing smoothly. Estimated door-to-door delivery: 22–28 minutes."
      );
    });
  });

  document.querySelectorAll("[data-preview]").forEach((btn) => {
    btn.addEventListener("click", () => {
      openDemoModal("Dish & Nutrition Details", btn.getAttribute("data-preview"));
    });
  });

  document.querySelectorAll("[data-close-modal]").forEach((btn) => {
    btn.addEventListener("click", () => demoModal?.classList.remove("open"));
  });

  if (demoModal) {
    demoModal.addEventListener("click", (e) => {
      if (e.target === demoModal) demoModal.classList.remove("open");
    });
  }

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      demoModal?.classList.remove("open");
      trayModal?.classList.remove("open");
      authModal?.classList.remove("open");
      checkoutModal?.classList.remove("open");
    }
  });

  /* ---------- FAQ Accordion ---------- */
  document.querySelectorAll(".accordion-item").forEach((item) => {
    const trigger = item.querySelector(".accordion-trigger");
    const content = item.querySelector(".accordion-content");
    if (!trigger || !content) return;

    if (item.classList.contains("open")) {
      content.style.maxHeight = `${content.scrollHeight}px`;
    }

    trigger.addEventListener("click", () => {
      const isOpen = item.classList.toggle("open");
      trigger.setAttribute("aria-expanded", String(isOpen));
      content.style.maxHeight = isOpen ? `${content.scrollHeight}px` : "0px";
    });
  });

  /* ---------- Catering / Contact Form (Persisted to SQLite) ---------- */
  const contactForm = document.getElementById("contactForm");
  if (contactForm) {
    contactForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const name = contactForm.querySelector("#name")?.value.trim();
      const email = contactForm.querySelector("#email")?.value.trim();
      const inquiryType = contactForm.querySelector("#inquiryType")?.value || "Office Team Catering";
      const message = contactForm.querySelector("#message")?.value.trim();

      if (!name || !email || !email.includes("@") || !message) {
        showToast("Please enter your name, a valid email, and request details.");
        return;
      }

      try {
        const res = await fetch("/api/catering", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name, email, inquiryType, message }),
        });
        const data = await res.json();
        if (!res.ok) {
          showToast(data.error || "Could not submit catering inquiry.");
          return;
        }
        showToast(data.message);
        contactForm.reset();
      } catch (_) {
        showToast("Could not connect to server. Please try again.");
      }
    });
  }

  /* ---------- Scroll Reveal ---------- */
  const revealEls = document.querySelectorAll(".reveal");
  if (revealEls.length) {
    if ("IntersectionObserver" in window) {
      const observer = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              entry.target.classList.add("visible");
              observer.unobserve(entry.target);
            }
          });
        },
        { threshold: 0.12 }
      );
      revealEls.forEach((el) => observer.observe(el));
    } else {
      revealEls.forEach((el) => el.classList.add("visible"));
    }
  }
})();
