const bcrypt = require('bcryptjs');
const { initDb } = require('./index');

const db = initDb();

// Одноразовая миграция: старые сиды хранили суммы в 100× больше (рубли×10000 вместо копейки)
const migrationName = 'fix_cents_scale_2024';
const applied = db.prepare('SELECT 1 FROM migrations WHERE name = ?').get(migrationName);
if (!applied) {
  db.prepare('UPDATE repairs SET cost_cents = cost_cents / 100 WHERE cost_cents >= 1000000').run();
  db.prepare('UPDATE parts SET price_cents = price_cents / 100 WHERE price_cents >= 1000000').run();
  db.prepare('INSERT INTO migrations (name) VALUES (?)').run(migrationName);
}

// Хешируем пароль (конфиденциальные данные не хранятся в открытом виде)
const adminHash = bcrypt.hashSync('admin123', 10);
const managerHash = bcrypt.hashSync('manager1', 10);

db.prepare(`
  INSERT OR IGNORE INTO users (id, email, password_hash, name, role)
  VALUES (1, 'admin@apex.local', ?, 'Администратор', 'admin')
`).run(adminHash);

db.prepare(`
  INSERT OR IGNORE INTO users (id, email, password_hash, name, role)
  VALUES (2, 'manager@apex.local', ?, 'Менеджер', 'manager')
`).run(managerHash);

// Сиды для демо-данных (если таблицы пустые)
const customerCount = db.prepare('SELECT COUNT(*) as n FROM customers').get();
if (customerCount.n === 0) {
  db.prepare(`
    INSERT INTO customers (name, phone, email) VALUES
    ('Андрей Иванов', '+7 999 111-22-33', 'ivanov@mail.ru'),
    ('Екатерина Смирнова', '+7 999 222-33-44', 'smirnova@gmail.com'),
    ('Сергей Петров', '+7 999 333-44-55', 'petrov@yandex.ru'),
    ('Ольга Волкова', '+7 999 444-55-66', 'volkova@mail.ru'),
    ('Александр Королёв', '+7 999 555-66-77', 'korolev@gmail.com')
  `).run();
}

const techCount = db.prepare('SELECT COUNT(*) as n FROM technicians').get();
if (techCount.n === 0) {
  db.prepare(`
    INSERT INTO technicians (name) VALUES
    ('Михаил Чернов'),
    ('Дмитрий Соколов'),
    ('Елена Морозова'),
    ('Александр Новиков')
  `).run();
}

const repairCount = db.prepare('SELECT COUNT(*) as n FROM repairs').get();
if (repairCount.n === 0) {
  db.prepare(`
    INSERT INTO repairs (vehicle, vin, customer_id, technician_id, service, priority, status, progress, start_date, end_date, cost_cents) VALUES
    ('Porsche 911 GT3 2024', 'WP0AC2A99KS171234', 1, 1, 'Настройка и тюнинг тормозной системы', 'Высокий', 'Завершено', 100, '2024-02-20', '2024-02-24', 650000),
    ('Mercedes AMG GT 2023', 'WDD1J7KB5KF012345', 2, 2, 'Капитальный ремонт тормозов', 'Высокий', 'В процессе', 65, '2024-02-21', '2024-02-25', 475000),
    ('BMW M5 Competition 2024', 'WBSJF0C50KC123456', 3, 1, 'Диагностика и ремонт двигателя', 'Средний', 'В процессе', 40, '2024-02-22', '2024-02-26', 370000),
    ('Audi RS7 Sportback 2023', 'WAUZZZ4G5KN012345', 4, 3, 'Обслуживание и замена жидкостей', 'Низкий', 'Ожидание', 0, '2024-02-23', '2024-02-27', 245000),
    ('Ferrari 296 GTB 2024', 'ZFF53LLA5P0289012', 5, 2, 'Ежегодное ТО и проверка', 'Средний', 'В процессе', 75, '2024-02-19', '2024-02-24', 960000)
  `).run();
}

const partsCount = db.prepare('SELECT COUNT(*) as n FROM parts').get();
if (partsCount.n === 0) {
  db.prepare(`
    INSERT INTO parts (code, name, category, brand, stock, min_stock, price_cents, location, last_restocked) VALUES
    ('ЗЧ-8492', 'Карбон-керамические тормозные диски', 'Тормоза', 'Brembo', 12, 5, 650000, 'A-24', '2024-02-18'),
    ('ЗЧ-8491', 'Масляный фильтр высокой производительности', 'Жидкости', 'Mahle', 48, 20, 340000, 'B-12', '2024-02-20'),
    ('ЗЧ-8490', 'Адаптивный модуль подвески', 'Подвеска', 'Öhlins', 3, 5, 950000, 'C-08', '2024-02-10'),
    ('ЗЧ-8489', 'Чип производительности ECU', 'Электроника', 'Dinan', 8, 3, 215000, 'D-15', '2024-02-22'),
    ('ЗЧ-8488', 'Титановая выхлопная система', 'Двигатель', 'Akrapovič', 2, 2, 1450000, 'A-42', '2024-02-15'),
    ('ЗЧ-8487', 'Спортивные тормозные колодки (передние)', 'Тормоза', 'Pagid', 24, 15, 34500, 'A-28', '2024-02-21'),
    ('ЗЧ-8486', 'Синтетическое моторное масло (5W-40)', 'Жидкости', 'Motul', 96, 40, 6500, 'B-06', '2024-02-23'),
    ('ЗЧ-8485', 'Узел турбонагнетателя', 'Двигатель', 'Garrett', 4, 3, 475000, 'A-18', '2024-02-17')
  `).run();
}

console.log('DB initialized. Admin: admin@apex.local / admin123, Manager: manager@apex.local / manager1');
