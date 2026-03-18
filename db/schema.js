/**
 * Схема БД: 5 связанных таблиц, 3НФ.
 * Конфиденциальные данные: пароли хранятся в виде хеша (bcrypt), сессия — подписанная кука.
 */

function runSchema(db) {
  db.exec(`
    -- 1. Пользователи системы (роли: admin, manager, viewer)
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      name TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('admin','manager','viewer')),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- 2. Клиенты (только ключ и атрибуты, 3НФ)
    CREATE TABLE IF NOT EXISTS customers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      phone TEXT,
      email TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- 3. Мастера/техники
    CREATE TABLE IF NOT EXISTS technicians (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- 4. Ремонты (связь с customers и technicians)
    CREATE TABLE IF NOT EXISTS repairs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      vehicle TEXT NOT NULL,
      vin TEXT,
      customer_id INTEGER NOT NULL REFERENCES customers(id) ON DELETE RESTRICT,
      technician_id INTEGER NOT NULL REFERENCES technicians(id) ON DELETE RESTRICT,
      service TEXT NOT NULL,
      priority TEXT NOT NULL CHECK(priority IN ('Низкий','Средний','Высокий')),
      status TEXT NOT NULL CHECK(status IN ('Ожидание','В процессе','Завершено')),
      progress INTEGER NOT NULL DEFAULT 0 CHECK(progress >= 0 AND progress <= 100),
      start_date TEXT NOT NULL,
      end_date TEXT NOT NULL,
      cost_cents INTEGER NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- 5. Запчасти (склад)
    CREATE TABLE IF NOT EXISTS parts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      category TEXT NOT NULL,
      brand TEXT NOT NULL,
      stock INTEGER NOT NULL DEFAULT 0,
      min_stock INTEGER NOT NULL DEFAULT 0,
      price_cents INTEGER NOT NULL,
      location TEXT,
      last_restocked TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_repairs_customer ON repairs(customer_id);
    CREATE INDEX IF NOT EXISTS idx_repairs_technician ON repairs(technician_id);
    CREATE INDEX IF NOT EXISTS idx_repairs_status ON repairs(status);
    CREATE INDEX IF NOT EXISTS idx_parts_category ON parts(category);

    CREATE TABLE IF NOT EXISTS migrations (name TEXT PRIMARY KEY);
  `);

  // Миграции, которые должны применяться при каждом старте приложения
  const applyOnce = (name, fn) => {
    const applied = db.prepare('SELECT 1 FROM migrations WHERE name = ?').get(name);
    if (applied) return;
    fn();
    db.prepare('INSERT INTO migrations (name) VALUES (?)').run(name);
  };

  // Добавляем поля профиля пользователю (для существующих БД через ALTER TABLE)
  applyOnce('users_profile_fields_2026_03', () => {
    const cols = db.prepare("PRAGMA table_info('users')").all().map(r => r.name);
    const addCol = (colName, colType) => {
      if (cols.includes(colName)) return;
      db.exec(`ALTER TABLE users ADD COLUMN ${colName} ${colType}`);
    };
    addCol('avatar_url', 'TEXT');
    addCol('status_message', 'TEXT');
    addCol('favorite_car', 'TEXT');
  });
}

module.exports = { runSchema };
