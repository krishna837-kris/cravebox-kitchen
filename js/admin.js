(function () {
  const loginGate = document.getElementById("adminLoginGate");
  const workspace = document.getElementById("adminWorkspace");
  const loginForm = document.getElementById("adminLoginForm");
  const fillDemoBtn = document.getElementById("fillDemoAdminBtn");
  const logoutBtn = document.getElementById("adminLogoutBtn");
  const statusBadge = document.getElementById("adminStatusBadge");
  const refreshBtn = document.getElementById("refreshAdminBtn");

  const kpiRevenue = document.getElementById("kpiRevenue");
  const kpiActive = document.getElementById("kpiActive");
  const kpiMenu = document.getElementById("kpiMenu");
  const kpiCatering = document.getElementById("kpiCatering");

  const ordersList = document.getElementById("adminOrdersList");
  const menuList = document.getElementById("adminMenuList");
  const cateringList = document.getElementById("adminCateringList");
  const addDishForm = document.getElementById("addDishForm");

  let orderFilter = "all";
  let sseSource = null;

  const NEXT_ACTION = {
    received: { next: "firing", label: "🔥 Start Firing" },
    firing: { next: "temp_check", label: "🌡️ Log 65°C+ Check" },
    temp_check: { next: "out_for_delivery", label: "🛵 Dispatch Rider" },
    out_for_delivery: { next: "delivered", label: "✓ Mark Delivered" },
  };

  function escapeHtml(str) {
    return String(str).replace(/[&<>"']/g, (ch) => {
      const map = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
      return map[ch];
    });
  }

  function toast(msg) {
    window.HearthDash?.showToast?.(msg);
  }

  async function api(url, opts = {}) {
    const res = await fetch(url, {
      headers: { "Content-Type": "application/json", ...(opts.headers || {}) },
      ...opts,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || "Request failed");
    return data;
  }

  async function loadOverview() {
    const data = await api("/api/admin/overview");
    if (kpiRevenue) kpiRevenue.textContent = `$${data.revenue.toFixed(2)}`;
    if (kpiActive) kpiActive.textContent = String(data.active_orders);
    if (kpiMenu) kpiMenu.textContent = `${data.live_menu_items}/${data.total_menu_items}`;
    if (kpiCatering) kpiCatering.textContent = String(data.new_catering_inquiries);
  }

  async function loadOrders() {
    const query = orderFilter === "all" ? "" : `?status=${encodeURIComponent(orderFilter)}`;
    const data = await api(`/api/admin/orders${query}`);
    const orders = data.orders || [];

    if (!orders.length) {
      ordersList.innerHTML = `<div class="card"><p style="margin:0;">No orders match this status filter.</p></div>`;
      return;
    }

    ordersList.innerHTML = orders
      .map((o) => {
        const action = NEXT_ACTION[o.status];
        const itemsText = (o.items || []).map((i) => `${i.qty}× ${i.name}`).join(", ");
        return `
        <article class="card admin-ticket">
          <div class="admin-ticket-head">
            <div>
              <strong style="font-size:1.1rem;">#${escapeHtml(o.order_code)}</strong>
              <span class="tag status-${escapeHtml(o.status)}" style="margin-left:0.4rem;">${escapeHtml(o.status.replace(/_/g, " "))}</span>
            </div>
            <strong>$${o.total.toFixed(2)}</strong>
          </div>
          <p style="margin:0.4rem 0; font-size:0.9rem;"><strong>${escapeHtml(o.customer_name)}</strong> • ${escapeHtml(o.customer_phone)}</p>
          <p style="margin:0 0 0.5rem; font-size:0.84rem;">${escapeHtml(o.delivery_address)}</p>
          <div class="admin-ticket-items">${escapeHtml(itemsText)}</div>
          <div class="admin-ticket-actions">
            <label style="font-size:0.8rem; display:flex; align-items:center; gap:0.35rem;">
              Temp °C:
              <input type="number" class="input temp-input" value="${o.probe_temp_c}" min="45" max="95" data-temp-for="${escapeHtml(o.order_code)}" />
            </label>
            <div style="display:flex; gap:0.45rem; flex-wrap:wrap;">
              ${
                action
                  ? `<button type="button" class="btn btn-primary btn-sm" data-advance-code="${escapeHtml(o.order_code)}" data-next-status="${action.next}">${action.label}</button>`
                  : ""
              }
              <a href="track.html?code=${encodeURIComponent(o.order_code)}" class="btn btn-outline btn-sm" target="_blank">View Tracker ↗</a>
              ${
                o.status !== "delivered" && o.status !== "cancelled"
                  ? `<button type="button" class="btn btn-ghost btn-sm" data-advance-code="${escapeHtml(o.order_code)}" data-next-status="cancelled">Cancel</button>`
                  : ""
              }
            </div>
          </div>
        </article>`;
      })
      .join("");

    ordersList.querySelectorAll("[data-advance-code]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const code = btn.getAttribute("data-advance-code");
        const nextStatus = btn.getAttribute("data-next-status");
        const tempInput = ordersList.querySelector(`[data-temp-for="${code}"]`);
        const probeTemp = tempInput ? Number(tempInput.value) : undefined;
        try {
          await api(`/api/admin/orders/${encodeURIComponent(code)}/status`, {
            method: "PATCH",
            body: JSON.stringify({ status: nextStatus, probe_temp_c: probeTemp }),
          });
          toast(`Order #${code} updated to ${nextStatus.replace(/_/g, " ")}.`);
          loadAll();
        } catch (err) {
          toast(err.message);
        }
      });
    });
  }

  async function loadMenu() {
    const data = await api("/api/admin/menu");
    const items = data.items || [];
    menuList.innerHTML = items
      .map(
        (m) => `
      <article class="card">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:0.5rem;">
          <span class="tag">${escapeHtml(m.brand)}</span>
          <span class="tag ${m.is_available ? "promo-active-tag" : ""}">${m.is_available ? "Live" : "Sold Out"}</span>
        </div>
        <h3 style="margin-bottom:0.35rem;">${escapeHtml(m.name)}</h3>
        <p style="font-size:0.86rem; margin-bottom:0.85rem;">${escapeHtml(m.description)}</p>
        <div style="display:flex; gap:0.5rem; align-items:center; justify-content:space-between; flex-wrap:wrap;">
          <div style="display:flex; gap:0.35rem; align-items:center;">
            <input type="number" step="0.25" min="1" class="input price-edit-input" value="${m.price.toFixed(2)}" data-price-id="${m.id}" />
            <button type="button" class="btn btn-outline btn-sm" data-save-price="${m.id}">Save $</button>
          </div>
          <div style="display:flex; gap:0.35rem;">
            <button type="button" class="btn btn-outline btn-sm" data-toggle-id="${m.id}" data-next-avail="${m.is_available ? 0 : 1}">
              ${m.is_available ? "Mark Sold Out" : "Re-Enable"}
            </button>
            <button type="button" class="btn btn-ghost btn-sm" data-delete-id="${m.id}">✕</button>
          </div>
        </div>
      </article>`
      )
      .join("");

    menuList.querySelectorAll("[data-toggle-id]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const id = btn.getAttribute("data-toggle-id");
        const isAvailable = btn.getAttribute("data-next-avail") === "1";
        try {
          await api(`/api/admin/menu/${id}`, {
            method: "PATCH",
            body: JSON.stringify({ is_available: isAvailable }),
          });
          toast(isAvailable ? "Dish marked Live!" : "Dish marked Sold Out.");
          loadAll();
        } catch (err) {
          toast(err.message);
        }
      });
    });

    menuList.querySelectorAll("[data-save-price]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const id = btn.getAttribute("data-save-price");
        const priceEl = menuList.querySelector(`[data-price-id="${id}"]`);
        try {
          await api(`/api/admin/menu/${id}`, {
            method: "PATCH",
            body: JSON.stringify({ price: Number(priceEl.value) }),
          });
          toast("Dish price updated.");
          loadAll();
        } catch (err) {
          toast(err.message);
        }
      });
    });

    menuList.querySelectorAll("[data-delete-id]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const id = btn.getAttribute("data-delete-id");
        try {
          await api(`/api/admin/menu/${id}`, { method: "DELETE" });
          toast("Dish removed from menu.");
          loadAll();
        } catch (err) {
          toast(err.message);
        }
      });
    });
  }

  async function loadCatering() {
    const data = await api("/api/admin/catering");
    const rows = data.inquiries || [];
    if (!rows.length) {
      cateringList.innerHTML = `<div class="card"><p style="margin:0;">No catering inquiries submitted yet.</p></div>`;
      return;
    }

    cateringList.innerHTML = rows
      .map(
        (c) => `
      <article class="card">
        <div class="admin-ticket-head">
          <strong>${escapeHtml(c.name)} (${escapeHtml(c.email)})</strong>
          <span class="tag">${escapeHtml(c.inquiry_type)}</span>
        </div>
        <p style="margin:0.5rem 0 0.85rem;">${escapeHtml(c.message)}</p>
        <div style="display:flex; justify-content:space-between; align-items:center; gap:0.75rem; flex-wrap:wrap;">
          <span style="font-size:0.8rem; color:var(--text-muted);">Received: ${escapeHtml(c.created_at)}</span>
          <select class="select-input" style="width:auto;" data-cat-status="${c.id}">
            <option value="new" ${c.status === "new" ? "selected" : ""}>New</option>
            <option value="contacted" ${c.status === "contacted" ? "selected" : ""}>Contacted</option>
            <option value="booked" ${c.status === "booked" ? "selected" : ""}>Booked</option>
          </select>
        </div>
      </article>`
      )
      .join("");

    cateringList.querySelectorAll("[data-cat-status]").forEach((sel) => {
      sel.addEventListener("change", async () => {
        const id = sel.getAttribute("data-cat-status");
        try {
          await api(`/api/admin/catering/${id}`, {
            method: "PATCH",
            body: JSON.stringify({ status: sel.value }),
          });
          toast("Catering status updated.");
          loadOverview();
        } catch (err) {
          toast(err.message);
        }
      });
    });
  }

  async function loadAll() {
    await Promise.all([loadOverview(), loadOrders(), loadMenu(), loadCatering()]);
  }

  function connectAdminStream() {
    if (sseSource) sseSource.close();
    sseSource = new EventSource("/api/admin/orders/stream");
    sseSource.addEventListener("order_update", () => {
      loadOverview();
      loadOrders();
    });
  }

  async function checkAdminSession() {
    try {
      const data = await api("/api/auth/me");
      if (data.user && data.user.role === "admin") {
        loginGate.hidden = true;
        workspace.hidden = false;
        logoutBtn.hidden = false;
        statusBadge.textContent = data.user.name;
        await loadAll();
        connectAdminStream();
      } else {
        loginGate.hidden = false;
        workspace.hidden = true;
        logoutBtn.hidden = true;
      }
    } catch (_) {
      loginGate.hidden = false;
      workspace.hidden = true;
    }
  }

  fillDemoBtn?.addEventListener("click", () => {
    document.getElementById("adminEmail").value = "chef@hearthanddash.local";
    document.getElementById("adminPassword").value = "KitchenAdmin123!";
  });

  loginForm?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const email = document.getElementById("adminEmail").value.trim();
    const password = document.getElementById("adminPassword").value;
    try {
      const data = await api("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });
      if (data.user?.role !== "admin") {
        toast("That account is a customer account. Use Chef Admin credentials.");
        return;
      }
      toast("Signed in to Kitchen Command Center!");
      await checkAdminSession();
    } catch (err) {
      toast(err.message);
    }
  });

  logoutBtn?.addEventListener("click", async () => {
    await api("/api/auth/logout", { method: "POST" });
    if (sseSource) sseSource.close();
    toast("Signed out of Kitchen Hub.");
    await checkAdminSession();
  });

  refreshBtn?.addEventListener("click", () => {
    loadAll();
    toast("Refreshed kitchen queue.");
  });

  document.querySelectorAll("[data-admin-tab]").forEach((tabBtn) => {
    tabBtn.addEventListener("click", () => {
      const target = tabBtn.getAttribute("data-admin-tab");
      document.querySelectorAll("[data-admin-tab]").forEach((b) => b.classList.remove("active"));
      tabBtn.classList.add("active");
      document.getElementById("adminTabOrders").hidden = target !== "orders";
      document.getElementById("adminTabMenu").hidden = target !== "menu";
      document.getElementById("adminTabCatering").hidden = target !== "catering";
    });
  });

  document.querySelectorAll("[data-order-filter]").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll("[data-order-filter]").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      orderFilter = btn.getAttribute("data-order-filter");
      loadOrders();
    });
  });

  addDishForm?.addEventListener("submit", async (e) => {
    e.preventDefault();
    try {
      await api("/api/admin/menu", {
        method: "POST",
        body: JSON.stringify({
          name: document.getElementById("dishName").value,
          brand: document.getElementById("dishBrand").value,
          category: document.getElementById("dishCategory").value,
          price: Number(document.getElementById("dishPrice").value),
          kcal: Number(document.getElementById("dishKcal").value),
          svg_key: document.getElementById("dishSvg").value,
          description: document.getElementById("dishDesc").value,
        }),
      });
      addDishForm.reset();
      toast("New dish published to live menu!");
      loadAll();
    } catch (err) {
      toast(err.message);
    }
  });

  checkAdminSession();
})();
