const orderWatchers = new Map();
const adminWatchers = new Set();

function addOrderWatcher(orderCode, res) {
  const key = String(orderCode).toUpperCase();
  if (!orderWatchers.has(key)) {
    orderWatchers.set(key, new Set());
  }
  orderWatchers.get(key).add(res);
}

function removeOrderWatcher(orderCode, res) {
  const key = String(orderCode).toUpperCase();
  const set = orderWatchers.get(key);
  if (!set) return;
  set.delete(res);
  if (set.size === 0) orderWatchers.delete(key);
}

function broadcastOrderUpdate(order) {
  if (!order) return;
  const key = String(order.order_code).toUpperCase();
  const payload = `event: order_update\ndata: ${JSON.stringify(order)}\n\n`;

  const set = orderWatchers.get(key);
  if (set) {
    for (const res of set) {
      res.write(payload);
    }
  }

  for (const res of adminWatchers) {
    res.write(payload);
  }
}

function addAdminWatcher(res) {
  adminWatchers.add(res);
}

function removeAdminWatcher(res) {
  adminWatchers.delete(res);
}

module.exports = {
  addOrderWatcher,
  removeOrderWatcher,
  broadcastOrderUpdate,
  addAdminWatcher,
  removeAdminWatcher,
};
