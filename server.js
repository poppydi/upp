const path = require('path');
const fs = require('fs');
const express = require('express');
const session = require('express-session');
const cookieParser = require('cookie-parser');
const methodOverride = require('method-override');
const multer = require('multer');
const { initDb, getDb } = require('./db');
const { hashPassword, comparePassword, requireAuth, requireRole, requireStaff, canEdit, isAdmin } = require('./lib/auth');
const q = require('./db/queries');

const app = express();
const PORT = process.env.PORT || 3000;
const SESSION_SECRET = process.env.SESSION_SECRET || 'apex-motors-secret-change-in-production';

const LIMITS = {
  userName: 60,
  email: 254,
  passwordMin: 6,
  passwordMax: 72,
  customerName: 80,
  technicianName: 80,
  phone: 32,
  vehicle: 80,
  vin: 32,
  service: 200,
  partCode: 20,
  partName: 120,
  partCategory: 40,
  partBrand: 40,
  partLocation: 20,
};

function s(v) {
  return String(v ?? '').trim();
}

function clampStr(v, maxLen) {
  const str = s(v);
  if (!maxLen) return str;
  return str.length > maxLen ? str.slice(0, maxLen) : str;
}

function isTooLong(v, maxLen) {
  return s(v).length > maxLen;
}

initDb();

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

app.use(express.static(path.join(__dirname, 'public')));
// Body limits: защита от намеренно огромных форм/JSON
app.use(express.urlencoded({ extended: true, limit: '20kb', parameterLimit: 200 }));
app.use(express.json({ limit: '20kb' }));
app.use(cookieParser());
app.use(methodOverride('_method'));
app.use(session({
  secret: SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    maxAge: 7 * 24 * 60 * 60 * 1000,
    // На хостинге вроде Render часто достаточно secure=false, иначе сессия может не сохраняться
    secure: false,
    sameSite: 'lax',
  },
}));

// Uploads (avatars)
const avatarsDir = path.join(__dirname, 'public', 'uploads', 'avatars');
try { fs.mkdirSync(avatarsDir, { recursive: true }); } catch {}
const uploadAvatar = multer({
  storage: multer.diskStorage({
    destination: (req, file, cb) => cb(null, avatarsDir),
    filename: (req, file, cb) => {
      const ext = path.extname(file.originalname || '').toLowerCase();
      const safeExt = ['.png', '.jpg', '.jpeg', '.webp', '.gif'].includes(ext) ? ext : '';
      cb(null, `u${req.session.userId}-${Date.now()}${safeExt || '.png'}`);
    },
  }),
  limits: { fileSize: 2 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const ok = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'].includes(file.mimetype);
    cb(ok ? null : new Error('bad_file'), ok);
  },
});

function profileRedirectWithError(req, res, code) {
  return res.redirect('/profile?error=' + encodeURIComponent(code || 'save'));
}

app.use((req, res, next) => {
if (req.session?.userId) {
    const u = getDb().prepare('SELECT id, email, name, role, avatar_url, status_message, favorite_car FROM users WHERE id = ?').get(req.session.userId);
    res.locals.user = u || null;
    res.locals.canEdit = u && (u.role === 'admin' || u.role === 'manager');
    res.locals.isAdmin = u && u.role === 'admin';
    res.locals.showDashboard = u && (u.role === 'admin' || u.role === 'manager');
  } else {
    res.locals.user = null;
    res.locals.canEdit = false;
    res.locals.isAdmin = false;
    res.locals.showDashboard = false;
  }
  next();
});

// ————— Auth —————
app.get('/login', (req, res) => {
  if (req.session?.userId) {
    const u = getDb().prepare('SELECT role FROM users WHERE id = ?').get(req.session.userId);
    return res.redirect(u && u.role === 'viewer' ? '/home' : '/');
  }
  res.render('login', { error: null, redirect: req.query.redirect || '/', query: req.query });
});

app.post('/login', (req, res) => {
  const { email, password } = req.body || {};
  const redirect = req.body.redirect || '/';
  if (!email || !password) {
    return res.render('login', { error: 'Введите email и пароль', redirect });
  }
  if (isTooLong(email, LIMITS.email) || isTooLong(password, LIMITS.passwordMax)) {
    return res.render('login', { error: 'Слишком длинные значения полей', redirect });
  }
  const db = getDb();
  const user = db.prepare('SELECT id, password_hash, name, role FROM users WHERE email = ?').get(email.trim());
  if (!user || !comparePassword(password, user.password_hash)) {
    return res.render('login', { error: 'Неверный email или пароль', redirect });
  }
  req.session.userId = user.id;
  req.session.userName = user.name;
  req.session.userRole = user.role;
  const goTo = user.role === 'viewer' ? '/home' : (redirect || '/');
  res.redirect(goTo);
});

app.post('/logout', (req, res) => {
  req.session.destroy(() => {});
  res.redirect('/login');
});

app.get('/register', (req, res) => {
  if (req.session?.userId) {
    const u = getDb().prepare('SELECT role FROM users WHERE id = ?').get(req.session.userId);
    return res.redirect(u && u.role === 'viewer' ? '/home' : '/');
  }
  res.render('register', { error: null });
});

app.post('/register', (req, res) => {
  const { name, email, password } = req.body || {};
  if (!name || !email || !password) {
    return res.render('register', { error: 'Заполните все поля' });
  }
  if (isTooLong(name, LIMITS.userName) || isTooLong(email, LIMITS.email) || isTooLong(password, LIMITS.passwordMax)) {
    return res.render('register', { error: 'Превышено ограничение по длине' });
  }
  if (String(password).length < LIMITS.passwordMin) {
    return res.render('register', { error: 'Пароль не менее 6 символов' });
  }
  const db = getDb();
  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email.trim());
  if (existing) {
    return res.render('register', { error: 'Такой email уже зарегистрирован' });
  }
  const hash = hashPassword(password);
  db.prepare('INSERT INTO users (email, password_hash, name, role) VALUES (?, ?, ?, ?)').run(
    clampStr(email, LIMITS.email),
    hash,
    clampStr(name, LIMITS.userName),
    'viewer'
  );
  res.redirect('/login?registered=1');
});

// ————— Личный кабинет (только для viewer — без доступа к внутрянке) —————
app.get('/home', requireAuth, (req, res) => {
  res.render('home', { currentPath: '/home' });
});

// ————— Профиль —————
app.get('/profile', requireAuth, (req, res) => {
  const db = getDb();
  const profile = db.prepare('SELECT id, email, name, role, avatar_url, status_message, favorite_car, created_at FROM users WHERE id = ?').get(req.session.userId);
  const repairCount = db.prepare('SELECT COUNT(*) AS n FROM repairs').get().n;
  const partCount = db.prepare('SELECT COUNT(*) AS n FROM parts').get().n;
  const counters = { repairCount, partCount };
  res.render('profile', {
    currentPath: '/profile',
    profile,
    counters,
    query: req.query,
  });
});

app.post('/profile', requireAuth, (req, res, next) => {
  uploadAvatar.single('avatar')(req, res, (err) => {
    if (!err) return next();
    if (err && err.code === 'LIMIT_FILE_SIZE') return profileRedirectWithError(req, res, 'file');
    return profileRedirectWithError(req, res, 'file');
  });
}, (req, res) => {
  const { name, status_message, favorite_car, remove_avatar } = req.body || {};
  if (isTooLong(name, LIMITS.userName) || isTooLong(status_message, 140) || isTooLong(favorite_car, 80)) {
    return res.redirect('/profile?error=len');
  }
  const db = getDb();
  let avatarUrl = null;
  if (req.file?.filename) {
    avatarUrl = '/uploads/avatars/' + req.file.filename;
  } else if (remove_avatar === '1') {
    avatarUrl = null;
  } else {
    avatarUrl = db.prepare('SELECT avatar_url FROM users WHERE id=?').get(req.session.userId)?.avatar_url || null;
  }
  db.prepare('UPDATE users SET name=?, avatar_url=?, status_message=?, favorite_car=? WHERE id=?').run(
    clampStr(name, LIMITS.userName) || 'Пользователь',
    avatarUrl,
    clampStr(status_message, 140) || null,
    clampStr(favorite_car, 80) || null,
    req.session.userId
  );
  res.redirect('/profile?saved=1');
});

// ————— Dashboard (внутреннее приложение, только admin/manager) —————
app.get('/', requireAuth, requireStaff, (req, res) => {
  const stats = q.getOverviewStats();
  const statusCounts = q.getRepairStatusCounts();
  const statusMap = { 'Завершено': 0, 'В процессе': 0, 'Ожидание': 0 };
  statusCounts.forEach(s => { statusMap[s.status] = s.cnt; });
  const revenueData = [
    { month: 'Янв', revenue: 45000, repairs: 28 },
    { month: 'Фев', revenue: 52000, repairs: 34 },
    { month: 'Мар', revenue: 48000, repairs: 31 },
    { month: 'Апр', revenue: 61000, repairs: 42 },
    { month: 'Май', revenue: 55000, repairs: 38 },
    { month: 'Июн', revenue: 68000, repairs: Math.min(stats.activeRepairs + 10, 50) },
  ];
  const repairStatusData = [
    { name: 'Завершено', value: statusMap['Завершено'], color: '#1a3a8a' },
    { name: 'В процессе', value: statusMap['В процессе'], color: '#3b5bdb' },
    { name: 'Ожидание', value: statusMap['Ожидание'], color: '#8b92a8' },
  ];
  const recentServices = q.getRecentRepairs(5).map(r => ({ ...r, time: 'недавно' }));
  const statsCards = [
    { title: 'Активные ремонты', value: String(stats.activeRepairs), change: '+12%', changeType: 'positive', icon: 'wrench', accentColor: 'blue' },
    { title: 'Выручка', value: q.formatPrice(stats.revenueCents), change: '+18%', changeType: 'positive', icon: 'dollar', accentColor: 'blue' },
    { title: 'Запчасти в наличии', value: String(stats.partsTotal), change: stats.partsLowStock > 0 ? '-' + stats.partsLowStock : '0', changeType: stats.partsLowStock > 0 ? 'negative' : 'neutral', icon: 'package', accentColor: 'platinum' },
    { title: 'Выполнение', value: '94%', change: '+5%', changeType: 'positive', icon: 'trending', accentColor: 'blue' },
  ];
  res.render('overview', {
    currentPath: '/',
    stats: statsCards,
    revenueData,
    repairStatusData,
    recentServices,
    canEdit: res.locals.canEdit,
  });
});

app.get('/repairs', requireAuth, requireStaff, (req, res) => {
  const repairs = q.getRepairs();
  const customers = q.getCustomers();
  const technicians = q.getTechnicians();
  res.render('repairs', {
    currentPath: '/repairs',
    repairs,
    customers,
    technicians,
    canEdit: res.locals.canEdit,
    query: req.query,
  });
});

app.post('/repairs', requireAuth, requireRole('admin', 'manager'), (req, res) => {
  const { vehicle, vin, customer_id, technician_id, service, priority, status, progress, start_date, end_date, cost } = req.body || {};
  if (isTooLong(vehicle, LIMITS.vehicle) || isTooLong(vin, LIMITS.vin) || isTooLong(service, LIMITS.service)) {
    return res.redirect('/repairs?error=len');
  }
  if (!customer_id || !technician_id) {
    return res.redirect('/repairs?error=fill');
  }
  const costNum = parseFloat(String(cost).replace(/\s/g, '').replace(/,/g, '')) || 0;
  const cost_cents = Math.round(costNum * 100);
  try {
    getDb().prepare(`
      INSERT INTO repairs (vehicle, vin, customer_id, technician_id, service, priority, status, progress, start_date, end_date, cost_cents)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      clampStr(vehicle, LIMITS.vehicle) || '',
      clampStr(vin, LIMITS.vin) || null,
      parseInt(customer_id, 10),
      parseInt(technician_id, 10),
      clampStr(service, LIMITS.service) || '',
      priority || 'Средний',
      status || 'Ожидание',
      Math.min(100, Math.max(0, parseInt(progress, 10) || 0)),
      start_date || new Date().toISOString().slice(0, 10),
      end_date || start_date || new Date().toISOString().slice(0, 10),
      cost_cents
    );
    res.redirect('/repairs');
  } catch (e) {
    res.redirect('/repairs?error=save');
  }
});

app.post('/repairs/:id', requireAuth, requireRole('admin', 'manager'), (req, res) => {
  const id = parseInt(req.params.id, 10);
  const { vehicle, vin, customer_id, technician_id, service, priority, status, progress, start_date, end_date, cost } = req.body || {};
  if (isTooLong(vehicle, LIMITS.vehicle) || isTooLong(vin, LIMITS.vin) || isTooLong(service, LIMITS.service)) {
    return res.redirect('/repairs?error=len');
  }
  if (!customer_id || !technician_id) {
    return res.redirect('/repairs?error=fill');
  }
  const costNum = parseFloat(String(cost).replace(/\s/g, '').replace(/,/g, '')) || 0;
  const cost_cents = Math.round(costNum * 100);
  try {
    getDb().prepare(`
      UPDATE repairs SET vehicle=?, vin=?, customer_id=?, technician_id=?, service=?, priority=?, status=?, progress=?, start_date=?, end_date=?, cost_cents=?
      WHERE id=?
    `).run(
      clampStr(vehicle, LIMITS.vehicle) || '',
      clampStr(vin, LIMITS.vin) || null,
      parseInt(customer_id, 10),
      parseInt(technician_id, 10),
      clampStr(service, LIMITS.service) || '',
      priority || 'Средний',
      status || 'Ожидание',
      Math.min(100, Math.max(0, parseInt(progress, 10) || 0)),
      start_date || new Date().toISOString().slice(0, 10),
      end_date || start_date || new Date().toISOString().slice(0, 10),
      cost_cents,
      id
    );
    res.redirect('/repairs');
  } catch (e) {
    res.redirect('/repairs?error=save');
  }
});

app.post('/repairs/:id/status', requireAuth, requireRole('admin', 'manager'), (req, res) => {
  const id = parseInt(req.params.id, 10);
  const { status, priority, progress } = req.body || {};
  getDb().prepare(`
    UPDATE repairs SET status=?, priority=?, progress=?
    WHERE id=?
  `).run(
    status || 'Ожидание',
    priority || 'Средний',
    Math.min(100, Math.max(0, parseInt(progress, 10) || 0)),
    id
  );
  res.redirect('/repairs');
});

app.post('/repairs/:id/delete', requireAuth, requireRole('admin', 'manager'), (req, res) => {
  getDb().prepare('DELETE FROM repairs WHERE id = ?').run(parseInt(req.params.id, 10));
  res.redirect('/repairs');
});

app.get('/inventory', requireAuth, requireStaff, (req, res) => {
  const parts = q.getParts();
  const byCat = q.getPartsByCategory();
  const db = getDb();
  const totalParts = db.prepare('SELECT COUNT(*) AS n FROM parts').get().n;
  const lowStock = db.prepare('SELECT COUNT(*) AS n FROM parts WHERE stock <= min_stock').get().n;
  const totalValue = db.prepare('SELECT COALESCE(SUM(stock * price_cents), 0) AS s FROM parts').get().s;
  const categories = ['Все', ...([...new Set(parts.map(p => p.category))].sort())];
  const inventoryStats = byCat.map(c => ({
    category: c.category,
    stock: c.stock,
    value: q.formatPrice(c.value_cents),
  }));
  const stats = [
    { title: 'Всего деталей', value: String(totalParts), change: '+8%', changeType: 'positive', icon: 'package', accentColor: 'blue' },
    { title: 'Низкий остаток', value: String(lowStock), change: '+2', changeType: lowStock > 0 ? 'negative' : 'neutral', icon: 'alert', accentColor: 'platinum' },
    { title: 'Общая стоимость', value: q.formatPrice(totalValue), change: '+12%', changeType: 'positive', icon: 'trending', accentColor: 'blue' },
    { title: 'Категории', value: String(categories.length - 1), change: '0', changeType: 'neutral', icon: 'package', accentColor: 'silver' },
  ];
  res.render('inventory', {
    currentPath: '/inventory',
    parts,
    inventoryStats,
    categories,
    stats,
    canEdit: res.locals.canEdit,
    query: req.query,
  });
});

app.post('/parts', requireAuth, requireRole('admin', 'manager'), (req, res) => {
  const { code, name, category, brand, stock, min_stock, price, location, last_restocked } = req.body || {};
  if (
    isTooLong(code, LIMITS.partCode) ||
    isTooLong(name, LIMITS.partName) ||
    isTooLong(category, LIMITS.partCategory) ||
    isTooLong(brand, LIMITS.partBrand) ||
    isTooLong(location, LIMITS.partLocation)
  ) {
    return res.redirect('/inventory?error=len');
  }
  const priceNum = parseFloat(String(price).replace(/\s/g, '').replace(/,/g, '')) || 0;
  const price_cents = Math.round(priceNum * 100);
  try {
    getDb().prepare(`
      INSERT INTO parts (code, name, category, brand, stock, min_stock, price_cents, location, last_restocked)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      clampStr(code, LIMITS.partCode) || '',
      clampStr(name, LIMITS.partName) || '',
      clampStr(category, LIMITS.partCategory) || '',
      clampStr(brand, LIMITS.partBrand) || '',
      parseInt(stock, 10) || 0,
      parseInt(min_stock, 10) || 0,
      price_cents,
      clampStr(location, LIMITS.partLocation) || null,
      last_restocked || null
    );
    res.redirect('/inventory');
  } catch (e) {
    res.redirect('/inventory?error=save');
  }
});

app.post('/parts/:id', requireAuth, requireRole('admin', 'manager'), (req, res) => {
  const id = req.params.id;
  const { code, name, category, brand, stock, min_stock, price, location, last_restocked } = req.body || {};
  if (
    isTooLong(code, LIMITS.partCode) ||
    isTooLong(name, LIMITS.partName) ||
    isTooLong(category, LIMITS.partCategory) ||
    isTooLong(brand, LIMITS.partBrand) ||
    isTooLong(location, LIMITS.partLocation)
  ) {
    return res.redirect('/inventory?error=len');
  }
  const priceNum = parseFloat(String(price).replace(/\s/g, '').replace(/,/g, '')) || 0;
  const price_cents = Math.round(priceNum * 100);
  try {
    getDb().prepare(`
      UPDATE parts SET code=?, name=?, category=?, brand=?, stock=?, min_stock=?, price_cents=?, location=?, last_restocked=?
      WHERE code=?
    `).run(
      clampStr(code, LIMITS.partCode) || '',
      clampStr(name, LIMITS.partName) || '',
      clampStr(category, LIMITS.partCategory) || '',
      clampStr(brand, LIMITS.partBrand) || '',
      parseInt(stock, 10) || 0,
      parseInt(min_stock, 10) || 0,
      price_cents,
      clampStr(location, LIMITS.partLocation) || null,
      last_restocked || null,
      id
    );
    res.redirect('/inventory');
  } catch (e) {
    res.redirect('/inventory?error=save');
  }
});

app.post('/parts/:id/delete', requireAuth, requireRole('admin', 'manager'), (req, res) => {
  getDb().prepare('DELETE FROM parts WHERE code = ?').run(req.params.id);
  res.redirect('/inventory');
});

app.get('/analytics', requireAuth, requireStaff, (req, res) => {
  const stats = [
    { title: 'Месячная выручка', value: '₽5.2М', change: '+23.8%', changeType: 'positive', icon: 'dollar', accentColor: 'blue' },
    { title: 'Сред. время работ', value: '4.2ч', change: '-8%', changeType: 'positive', icon: 'clock', accentColor: 'platinum' },
    { title: 'Рейтинг клиентов', value: '4.9', change: '+0.2', changeType: 'positive', icon: 'award', accentColor: 'blue' },
    { title: 'Активные клиенты', value: String(q.getCustomers().length), change: '+15%', changeType: 'positive', icon: 'users', accentColor: 'platinum' },
  ];
  const monthlyPerformance = [
    { month: 'Авг', revenue: 3200000, services: 32, efficiency: 88 },
    { month: 'Сен', revenue: 3450000, services: 28, efficiency: 91 },
    { month: 'Окт', revenue: 3980000, services: 34, efficiency: 89 },
    { month: 'Ноя', revenue: 3680000, services: 31, efficiency: 93 },
    { month: 'Дек', revenue: 4670000, services: 42, efficiency: 90 },
    { month: 'Янв', revenue: 4210000, services: 38, efficiency: 94 },
    { month: 'Фев', revenue: 5210000, services: 45, efficiency: 96 },
  ];
  const technicianPerformance = [
    { name: 'Михаил Чернов', services: 142, rating: 4.9, efficiency: 96 },
    { name: 'Дмитрий Соколов', services: 128, rating: 4.8, efficiency: 94 },
    { name: 'Елена Морозова', services: 115, rating: 4.7, efficiency: 92 },
    { name: 'Александр Новиков', services: 98, rating: 4.8, efficiency: 93 },
  ];
  const serviceMetrics = [
    { metric: 'Качество', value: 95 },
    { metric: 'Скорость', value: 92 },
    { metric: 'Удовлетворенность', value: 96 },
    { metric: 'Экспертиза', value: 94 },
    { metric: 'Коммуникация', value: 91 },
    { metric: 'Оборудование', value: 98 },
  ];
  const topServices = [
    { service: 'Настройка производительности', count: 45, revenue: '29.3М ₽' },
    { service: 'Ремонт тормозов', count: 38, revenue: '18.8М ₽' },
    { service: 'Диагностика двигателя', count: 34, revenue: '15.2М ₽' },
    { service: 'Трансмиссия', count: 28, revenue: '24.8М ₽' },
    { service: 'Подвеска', count: 25, revenue: '11.9М ₽' },
  ];
  res.render('analytics', {
    currentPath: '/analytics',
    stats,
    monthlyPerformance,
    technicianPerformance,
    serviceMetrics,
    topServices,
  });
});

// ————— Admin: users (admin only) —————
app.get('/admin', requireAuth, requireStaff, requireRole('admin', 'manager'), (req, res) => {
  const users = res.locals.isAdmin ? q.getUsers() : [];
  res.render('admin', {
    currentPath: '/admin',
    users,
    customers: q.getCustomers(),
    technicians: q.getTechnicians(),
    query: req.query,
    currentUserId: req.session.userId,
  });
});

app.post('/admin/users', requireAuth, requireRole('admin'), (req, res) => {
  const { email, password, name, role } = req.body || {};
  if (!email || !password || !name) {
    return res.redirect('/admin?error=fill');
  }
  if (isTooLong(email, LIMITS.email) || isTooLong(name, LIMITS.userName) || isTooLong(password, LIMITS.passwordMax)) {
    return res.redirect('/admin?error=len');
  }
  if (String(password).length < LIMITS.passwordMin) {
    return res.redirect('/admin?error=pw');
  }
  const db = getDb();
  if (db.prepare('SELECT id FROM users WHERE email = ?').get(email.trim())) {
    return res.redirect('/admin?error=email');
  }
  db.prepare('INSERT INTO users (email, password_hash, name, role) VALUES (?, ?, ?, ?)').run(
    clampStr(email, LIMITS.email),
    hashPassword(password),
    clampStr(name, LIMITS.userName),
    ['admin', 'manager', 'viewer'].includes(role) ? role : 'viewer'
  );
  res.redirect('/admin');
});

app.post('/admin/users/:id/role', requireAuth, requireRole('admin'), (req, res) => {
  const role = req.body?.role;
  if (['admin', 'manager', 'viewer'].includes(role)) {
    getDb().prepare('UPDATE users SET role = ? WHERE id = ?').run(role, parseInt(req.params.id, 10));
  }
  res.redirect('/admin');
});

app.post('/admin/users/:id/delete', requireAuth, requireRole('admin'), (req, res) => {
  const id = parseInt(req.params.id, 10);
  if (id === req.session.userId) {
    return res.redirect('/admin?error=self');
  }
  getDb().prepare('DELETE FROM users WHERE id = ?').run(id);
  res.redirect('/admin');
});

app.post('/admin/users/:id/update', requireAuth, requireRole('admin'), (req, res) => {
  const id = parseInt(req.params.id, 10);
  const { email, name, role } = req.body || {};
  if (!email || !name) return res.redirect('/admin?error=fill');
  if (isTooLong(email, LIMITS.email) || isTooLong(name, LIMITS.userName)) return res.redirect('/admin?error=len');
  const safeRole = ['admin', 'manager', 'viewer'].includes(role) ? role : 'viewer';
  try {
    getDb().prepare('UPDATE users SET email=?, name=?, role=? WHERE id=?').run(
      clampStr(email, LIMITS.email),
      clampStr(name, LIMITS.userName),
      safeRole,
      id
    );
    if (id === req.session.userId) {
      req.session.userName = name;
      req.session.userRole = safeRole;
    }
    res.redirect('/admin?saved=1');
  } catch (e) {
    res.redirect('/admin?error=save');
  }
});

app.post('/admin/users/:id/reset-password', requireAuth, requireRole('admin'), (req, res) => {
  const id = parseInt(req.params.id, 10);
  const { password } = req.body || {};
  if (!password) return res.redirect('/admin?error=fill');
  if (isTooLong(password, LIMITS.passwordMax) || String(password).length < LIMITS.passwordMin) {
    return res.redirect('/admin?error=pw');
  }
  getDb().prepare('UPDATE users SET password_hash=? WHERE id=?').run(hashPassword(password), id);
  res.redirect('/admin?saved=1');
});

app.post('/admin/customers', requireAuth, requireRole('admin', 'manager'), (req, res) => {
  const { name, phone, email } = req.body || {};
  if (isTooLong(name, LIMITS.customerName) || isTooLong(phone, LIMITS.phone) || isTooLong(email, LIMITS.email)) {
    return res.redirect('/admin?error=len#customers');
  }
  getDb().prepare('INSERT INTO customers (name, phone, email) VALUES (?, ?, ?)').run(
    clampStr(name, LIMITS.customerName) || '',
    clampStr(phone, LIMITS.phone) || null,
    clampStr(email, LIMITS.email) || null
  );
  res.redirect('/admin#customers');
});

app.post('/admin/customers/:id', requireAuth, requireRole('admin', 'manager'), (req, res) => {
  const { name, phone, email } = req.body || {};
  if (isTooLong(name, LIMITS.customerName) || isTooLong(phone, LIMITS.phone) || isTooLong(email, LIMITS.email)) {
    return res.redirect('/admin?error=len#customers');
  }
  getDb().prepare('UPDATE customers SET name=?, phone=?, email=? WHERE id=?').run(
    clampStr(name, LIMITS.customerName) || '',
    clampStr(phone, LIMITS.phone) || null,
    clampStr(email, LIMITS.email) || null,
    parseInt(req.params.id, 10)
  );
  res.redirect('/admin#customers');
});

app.post('/admin/customers/:id/delete', requireAuth, requireRole('admin', 'manager'), (req, res) => {
  getDb().prepare('DELETE FROM customers WHERE id = ?').run(parseInt(req.params.id, 10));
  res.redirect('/admin#customers');
});

app.post('/admin/technicians', requireAuth, requireRole('admin', 'manager'), (req, res) => {
  const { name } = req.body || {};
  if (isTooLong(name, LIMITS.technicianName)) {
    return res.redirect('/admin?error=len#technicians');
  }
  getDb().prepare('INSERT INTO technicians (name) VALUES (?)').run(clampStr(name, LIMITS.technicianName) || '');
  res.redirect('/admin#technicians');
});

app.post('/admin/technicians/:id', requireAuth, requireRole('admin', 'manager'), (req, res) => {
  const { name } = req.body || {};
  if (isTooLong(name, LIMITS.technicianName)) {
    return res.redirect('/admin?error=len#technicians');
  }
  getDb().prepare('UPDATE technicians SET name=? WHERE id=?').run(clampStr(name, LIMITS.technicianName) || '', parseInt(req.params.id, 10));
  res.redirect('/admin#technicians');
});

app.post('/admin/technicians/:id/delete', requireAuth, requireRole('admin', 'manager'), (req, res) => {
  getDb().prepare('DELETE FROM technicians WHERE id = ?').run(parseInt(req.params.id, 10));
  res.redirect('/admin#technicians');
});

app.listen(PORT, () => {
  console.log(`APEX MOTORS: http://localhost:${PORT}`);
});
