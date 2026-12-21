(function () {
  const form = document.getElementById("trackLookupForm");
  const input = document.getElementById("trackCodeInput");
  const emptyState = document.getElementById("trackEmptyState");
  const liveContent = document.getElementById("trackLiveContent");
  const codeTitle = document.getElementById("trackOrderCodeTitle");
  const stationsText = document.getElementById("trackStationsText");
  const tempBadge = document.getElementById("trackTempBadge");
  const etaBadge = document.getElementById("trackEtaBadge");
  const liveBadge = document.getElementById("trackLiveBadge");
  const customerMeta = document.getElementById("trackCustomerMeta");
  const addressMeta = document.getElementById("trackAddressMeta");
  const notesMeta = document.getElementById("trackNotesMeta");
  const receiptItems = document.getElementById("trackReceiptItems");
  const receiptTotals = document.getElementById("trackReceiptTotals");
  const recentList = document.getElementById("recentOrdersList");
  const recentHint = document.getElementById("recentOrdersHint");

  const STEPS = ["received", "firing", "temp_check", "out_for_delivery", "delivered"];
  let currentSource = null;

  function escapeHtml(str) {
    return String(str).replace(/[&<>"']/g, (ch) => {
      const map = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
      return map[ch];
    });
  }

  function renderOrder(order) {
    if (!order) return;
    emptyState.hidden = true;
    liveContent.hidden = false;

    codeTitle.textContent = `Order #${order.order_code}`;
    stationsText.textContent = `Stations: ${order.station_summary}`;
    tempBadge.textContent = `🌡️ ${order.probe_temp_c}°C Thermal Lock`;

    if (order.status === "delivered") {
      etaBadge.textContent = "Delivered ✓";
      liveBadge.textContent = "✓ Order Completed";
    } else if (order.status === "cancelled") {
      etaBadge.textContent = "Cancelled";
      liveBadge.textContent = "✕ Cancelled";
    } else {
      etaBadge.textContent = `ETA ~${order.estimated_mins} min`;
      liveBadge.textContent = "● Live SSE Connected";
    }

    const activeIdx = STEPS.indexOf(order.status);
    document.querySelectorAll("#trackStepper .track-step").forEach((el) => {
      const stepName = el.getAttribute("data-step");
      const stepIdx = STEPS.indexOf(stepName);
      el.classList.toggle("done", activeIdx >= 0 && stepIdx < activeIdx);
      el.classList.toggle("active", activeIdx >= 0 && stepIdx === activeIdx);
    });

    customerMeta.innerHTML = `<strong>Recipient:</strong> ${escapeHtml(order.customer_name)} (${escapeHtml(order.customer_phone)})`;
    addressMeta.innerHTML = `<strong>Address:</strong> ${escapeHtml(order.delivery_address)}`;
    notesMeta.textContent = order.delivery_notes ? `Notes: ${order.delivery_notes}` : "";

    receiptItems.innerHTML = (order.items || [])
      .map(
        (item) => `
      <div class="tray-item">
        <div><strong>${escapeHtml(item.name)}</strong> × ${item.qty}</div>
        <strong>$${(item.price * item.qty).toFixed(2)}</strong>
      </div>`
      )
      .join("");

    const discountRow =
      order.discount_amount > 0
        ? `<div class="tray-row discount"><span>Promo (${escapeHtml(order.promo_code)})</span><span>-$${order.discount_amount.toFixed(2)}</span></div>`
        : "";
    const tipRow =
      order.tip_amount > 0
        ? `<div class="tray-row"><span>Rider Tip</span><span>$${order.tip_amount.toFixed(2)}</span></div>`
        : "";

    receiptTotals.innerHTML = `
      <div class="tray-row"><span>Subtotal</span><span>$${order.subtotal.toFixed(2)}</span></div>
      ${discountRow}
      <div class="tray-row"><span>Delivery</span><span>${order.delivery_fee === 0 ? "Free" : "$" + order.delivery_fee.toFixed(2)}</span></div>
      ${tipRow}
      <div class="tray-row total"><span>Total Paid</span><span>$${order.total.toFixed(2)}</span></div>
    `;
  }

  function watchOrder(code) {
    const cleanCode = String(code || "").trim().toUpperCase();
    if (!cleanCode) return;
    if (input) input.value = cleanCode;

    if (currentSource) {
      currentSource.close();
      currentSource = null;
    }

    fetch(`/api/orders/${encodeURIComponent(cleanCode)}`)
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Order not found");
        renderOrder(data.order);

        const url = new URL(window.location.href);
        url.searchParams.set("code", cleanCode);
        window.history.replaceState(null, "", url.toString());

        currentSource = new EventSource(`/api/orders/${encodeURIComponent(cleanCode)}/stream`);
        currentSource.addEventListener("order_update", (e) => {
          try {
            const updated = JSON.parse(e.data);
            renderOrder(updated);
          } catch (_) {}
        });
      })
      .catch((err) => {
        emptyState.hidden = false;
        liveContent.hidden = true;
        window.HearthDash?.showToast?.(err.message);
      });
  }

  async function loadRecentOrders() {
    if (!recentList) return;
    const codes = new Set();
    try {
      const local = JSON.parse(localStorage.getItem("hearth-dash-recent-orders") || "[]");
      local.forEach((c) => codes.add(c));
    } catch (_) {}

    let accountOrders = [];
    try {
      const res = await fetch("/api/orders/mine");
      if (res.ok) {
        const data = await res.json();
        accountOrders = data.orders || [];
        accountOrders.forEach((o) => codes.add(o.order_code));
      }
    } catch (_) {}

    if (accountOrders.length) {
      recentHint.textContent = "Synced with your signed-in account.";
    }

    if (!codes.size) {
      codes.add("HD-1042");
      codes.add("HD-1039");
    }

    const items = [];
    for (const code of Array.from(codes).slice(0, 6)) {
      const matched = accountOrders.find((o) => o.order_code === code);
      items.push({
        code,
        label: matched ? `${matched.status.replace(/_/g, " ")} • $${matched.total.toFixed(2)}` : "Click to view live status",
      });
    }

    recentList.innerHTML = items
      .map(
        (item) => `
      <button type="button" class="recent-order-btn" data-watch-code="${escapeHtml(item.code)}">
        <strong>#${escapeHtml(item.code)}</strong>
        <span>${escapeHtml(item.label)}</span>
      </button>`
      )
      .join("");

    recentList.querySelectorAll("[data-watch-code]").forEach((btn) => {
      btn.addEventListener("click", () => watchOrder(btn.getAttribute("data-watch-code")));
    });
  }

  form?.addEventListener("submit", (e) => {
    e.preventDefault();
    watchOrder(input.value);
  });

  document.querySelectorAll("[data-track-sample]").forEach((btn) => {
    btn.addEventListener("click", () => watchOrder(btn.getAttribute("data-track-sample")));
  });

  loadRecentOrders();

  const params = new URLSearchParams(window.location.search);
  const initialCode = params.get("code");
  if (initialCode) {
    watchOrder(initialCode);
  }
})();
