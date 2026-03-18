const { getDb } = require('./index');

function formatPrice(cents) {
  return new Intl.NumberFormat('ru-RU', { style: 'decimal', maximumFractionDigits: 0 }).format(cents / 100) + ' ₽';
}

function getUsers() {
  const db = getDb();
  return db.prepare('SELECT id, email, name, role, created_at FROM users ORDER BY id').all();
}

function getUserById(id) {
  const db = getDb();
  return db.prepare('SELECT id, email, name, role, created_at FROM users WHERE id = ?').get(id);
}

function getCustomers() {
  const db = getDb();
  return db.prepare('SELECT * FROM customers ORDER BY name').all();
}

function getTechnicians() {
  const db = getDb();
  return db.prepare('SELECT * FROM technicians ORDER BY name').all();
}

function getRepairs() {
  const db = getDb();
  const rows = db.prepare(`
    SELECT r.*, c.name AS customer_name, t.name AS technician_name
    FROM repairs r
    LEFT JOIN customers c ON r.customer_id = c.id
    LEFT JOIN technicians t ON r.technician_id = t.id
    ORDER BY r.created_at DESC
  `).all();
  return rows.map(r => ({
    id: r.id,
    idFormatted: 'СРВ-' + String(r.id).padStart(4, '0'),
    vehicle: r.vehicle,
    vin: r.vin,
    customer_id: r.customer_id,
    customer: r.customer_name || '—',
    technician_id: r.technician_id,
    technician: r.technician_name || '—',
    service: r.service,
    priority: r.priority,
    status: r.status,
    progress: r.progress,
    startDate: r.start_date,
    estimatedCompletion: r.end_date,
    cost: formatPrice(r.cost_cents),
    cost_cents: r.cost_cents,
    created_at: r.created_at,
  }));
}

function getRepairById(id) {
  const list = getRepairs().filter(r => r.id === parseInt(id, 10));
  return list[0] || null;
}

function getParts() {
  const db = getDb();
  const rows = db.prepare('SELECT * FROM parts ORDER BY code').all();
  return rows.map(p => ({
    ...p,
    id: p.code,
    minStock: p.min_stock,
    price: formatPrice(p.price_cents),
    lastRestocked: p.last_restocked,
  }));
}

function getPartsByCategory() {
  const db = getDb();
  return db.prepare(`
    SELECT category, SUM(stock) AS stock, SUM(stock * price_cents) AS value_cents
    FROM parts GROUP BY category
  `).all();
}

function getOverviewStats() {
  const db = getDb();
  const repairsCount = db.prepare("SELECT COUNT(*) AS n FROM repairs WHERE status = 'В процессе'").get().n;
  const totalRevenue = db.prepare('SELECT COALESCE(SUM(cost_cents), 0) AS s FROM repairs WHERE status = \'Завершено\'').get().s;
  const partsCount = db.prepare('SELECT COUNT(*) AS n FROM parts').get().n;
  const lowStock = db.prepare('SELECT COUNT(*) AS n FROM parts WHERE stock <= min_stock').get().n;
  return {
    activeRepairs: repairsCount,
    revenueCents: totalRevenue,
    partsTotal: partsCount,
    partsLowStock: lowStock,
  };
}

function getRepairStatusCounts() {
  const db = getDb();
  return db.prepare(`
    SELECT status, COUNT(*) AS cnt FROM repairs GROUP BY status
  `).all();
}

function getRecentRepairs(limit = 5) {
  const list = getRepairs().slice(0, limit);
  return list.map(r => ({
    id: r.idFormatted,
    vehicle: r.vehicle,
    service: r.service,
    status: r.status,
    time: 'недавно',
  }));
}

module.exports = {
  formatPrice,
  getUsers,
  getUserById,
  getCustomers,
  getTechnicians,
  getRepairs,
  getRepairById,
  getParts,
  getPartsByCategory,
  getOverviewStats,
  getRepairStatusCounts,
  getRecentRepairs,
};
