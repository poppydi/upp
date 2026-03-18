const bcrypt = require('bcryptjs');
const { getDb } = require('../db');

const SALT_ROUNDS = 10;

function hashPassword(plain) {
  return bcrypt.hashSync(plain, SALT_ROUNDS);
}

function comparePassword(plain, hash) {
  return bcrypt.compareSync(plain, hash);
}

function requireAuth(req, res, next) {
  if (!req.session || !req.session.userId) {
    if (req.xhr || req.headers.accept?.includes('application/json')) {
      return res.status(401).json({ error: 'Требуется авторизация' });
    }
    return res.redirect('/login?redirect=' + encodeURIComponent(req.originalUrl));
  }
  next();
}

function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.session?.userId) {
      if (req.xhr || req.headers.accept?.includes('application/json')) {
        return res.status(401).json({ error: 'Требуется авторизация' });
      }
      return res.redirect('/login?redirect=' + encodeURIComponent(req.originalUrl));
    }
    const db = getDb();
    const user = db.prepare('SELECT role FROM users WHERE id = ?').get(req.session.userId);
    if (!user || !roles.includes(user.role)) {
      if (req.xhr || req.headers.accept?.includes('application/json')) {
        return res.status(403).json({ error: 'Недостаточно прав' });
      }
      return res.status(403).send('Недостаточно прав');
    }
    req.userRole = user.role;
    next();
  };
}

/** Редирект пользователей с ролью viewer на /home — они не видят внутренние разделы */
function requireStaff(req, res, next) {
  const db = getDb();
  const user = db.prepare('SELECT role FROM users WHERE id = ?').get(req.session.userId);
  if (user && user.role === 'viewer') {
    return res.redirect('/home');
  }
  next();
}

function canEdit(req) {
  const role = req.userRole || (req.session?.userId && (() => {
    const u = getDb().prepare('SELECT role FROM users WHERE id = ?').get(req.session.userId);
    return u?.role;
  })());
  return role === 'admin' || role === 'manager';
}

function isAdmin(req) {
  return req.userRole === 'admin' || (req.session?.userId && (() => {
    const u = getDb().prepare('SELECT role FROM users WHERE id = ?').get(req.session.userId);
    return u?.role === 'admin';
  })());
}

module.exports = {
  hashPassword,
  comparePassword,
  requireAuth,
  requireRole,
  requireStaff,
  canEdit,
  isAdmin,
};
