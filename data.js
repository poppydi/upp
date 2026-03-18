const overviewData = {
  stats: [
    { title: 'Активные ремонты', value: '28', change: '+12%', changeType: 'positive', icon: 'wrench', accentColor: 'blue' },
    { title: 'Выручка', value: '₽5.2М', change: '+18%', changeType: 'positive', icon: 'dollar', accentColor: 'blue' },
    { title: 'Запчасти в наличии', value: '1,247', change: '-3%', changeType: 'negative', icon: 'package', accentColor: 'platinum' },
    { title: 'Выполнение', value: '94%', change: '+5%', changeType: 'positive', icon: 'trending', accentColor: 'blue' },
  ],
  revenueData: [
    { month: 'Янв', revenue: 45000, repairs: 28 },
    { month: 'Фев', revenue: 52000, repairs: 34 },
    { month: 'Мар', revenue: 48000, repairs: 31 },
    { month: 'Апр', revenue: 61000, repairs: 42 },
    { month: 'Май', revenue: 55000, repairs: 38 },
    { month: 'Июн', revenue: 68000, repairs: 45 },
  ],
  repairStatusData: [
    { name: 'Завершено', value: 45, color: '#1a3a8a' },
    { name: 'В процессе', value: 28, color: '#3b5bdb' },
    { name: 'Ожидание', value: 12, color: '#8b92a8' },
  ],
  recentServices: [
    { id: 'СРВ-2847', vehicle: 'Porsche 911 GT3 2024', service: 'Настройка производительности', status: 'Завершено', time: '2ч назад' },
    { id: 'СРВ-2846', vehicle: 'Mercedes AMG GT 2023', service: 'Ремонт тормозной системы', status: 'В процессе', time: '4ч назад' },
    { id: 'СРВ-2845', vehicle: 'BMW M5 2024', service: 'Диагностика двигателя', status: 'В процессе', time: '6ч назад' },
    { id: 'СРВ-2844', vehicle: 'Audi RS7 2023', service: 'Обслуживание трансмиссии', status: 'Ожидание', time: '1д назад' },
  ],
};

const repairsData = {
  repairs: [
    { id: 'СРВ-2847', vehicle: 'Porsche 911 GT3 2024', vin: 'WP0AC2A99KS171234', customer: 'Андрей Иванов', service: 'Настройка и тюнинг тормозной системы', technician: 'Михаил Чернов', priority: 'Высокий', status: 'Завершено', progress: 100, startDate: '2024-02-20', estimatedCompletion: '2024-02-24', cost: '650,000 ₽' },
    { id: 'СРВ-2846', vehicle: 'Mercedes AMG GT 2023', vin: 'WDD1J7KB5KF012345', customer: 'Екатерина Смирнова', service: 'Капитальный ремонт тормозов', technician: 'Дмитрий Соколов', priority: 'Высокий', status: 'В процессе', progress: 65, startDate: '2024-02-21', estimatedCompletion: '2024-02-25', cost: '475,000 ₽' },
    { id: 'СРВ-2845', vehicle: 'BMW M5 Competition 2024', vin: 'WBSJF0C50KC123456', customer: 'Сергей Петров', service: 'Диагностика и ремонт двигателя', technician: 'Михаил Чернов', priority: 'Средний', status: 'В процессе', progress: 40, startDate: '2024-02-22', estimatedCompletion: '2024-02-26', cost: '370,000 ₽' },
    { id: 'СРВ-2844', vehicle: 'Audi RS7 Sportback 2023', vin: 'WAUZZZ4G5KN012345', customer: 'Ольга Волкова', service: 'Обслуживание и замена жидкостей', technician: 'Елена Морозова', priority: 'Низкий', status: 'Ожидание', progress: 0, startDate: '2024-02-23', estimatedCompletion: '2024-02-27', cost: '245,000 ₽' },
    { id: 'СРВ-2843', vehicle: 'Ferrari 296 GTB 2024', vin: 'ZFF53LLA5P0289012', customer: 'Александр Королёв', service: 'Ежегодное ТО и проверка', technician: 'Дмитрий Соколов', priority: 'Средний', status: 'В процессе', progress: 75, startDate: '2024-02-19', estimatedCompletion: '2024-02-24', cost: '960,000 ₽' },
  ],
};

const inventoryData = {
  stats: [
    { title: 'Всего деталей', value: '1,247', change: '+8%', changeType: 'positive', icon: 'package', accentColor: 'blue' },
    { title: 'Низкий остаток', value: '8', change: '+2', changeType: 'negative', icon: 'alert', accentColor: 'platinum' },
    { title: 'Общая стоимость', value: '₽33.6М', change: '+12%', changeType: 'positive', icon: 'trending', accentColor: 'blue' },
    { title: 'Категории', value: '5', change: '0', changeType: 'neutral', icon: 'package', accentColor: 'silver' },
  ],
  inventoryStats: [
    { category: 'Двигатель', stock: 342, value: '9.8М ₽' },
    { category: 'Тормоза', stock: 189, value: '7.2М ₽' },
    { category: 'Подвеска', stock: 156, value: '5.8М ₽' },
    { category: 'Электроника', stock: 223, value: '8.6М ₽' },
    { category: 'Жидкости', stock: 337, value: '2.1М ₽' },
  ],
  parts: [
    { id: 'ЗЧ-8492', name: 'Карбон-керамические тормозные диски', category: 'Тормоза', brand: 'Brembo', stock: 12, minStock: 5, price: '650,000 ₽', location: 'A-24', lastRestocked: '2024-02-18' },
    { id: 'ЗЧ-8491', name: 'Масляный фильтр высокой производительности', category: 'Жидкости', brand: 'Mahle', stock: 48, minStock: 20, price: '3,400 ₽', location: 'B-12', lastRestocked: '2024-02-20' },
    { id: 'ЗЧ-8490', name: 'Адаптивный модуль подвески', category: 'Подвеска', brand: 'Öhlins', stock: 3, minStock: 5, price: '950,000 ₽', location: 'C-08', lastRestocked: '2024-02-10' },
    { id: 'ЗЧ-8489', name: 'Чип производительности ECU', category: 'Электроника', brand: 'Dinan', stock: 8, minStock: 3, price: '215,000 ₽', location: 'D-15', lastRestocked: '2024-02-22' },
    { id: 'ЗЧ-8488', name: 'Титановая выхлопная система', category: 'Двигатель', brand: 'Akrapovič', stock: 2, minStock: 2, price: '1,450,000 ₽', location: 'A-42', lastRestocked: '2024-02-15' },
    { id: 'ЗЧ-8487', name: 'Спортивные тормозные колодки (передние)', category: 'Тормоза', brand: 'Pagid', stock: 24, minStock: 15, price: '34,500 ₽', location: 'A-28', lastRestocked: '2024-02-21' },
    { id: 'ЗЧ-8486', name: 'Синтетическое моторное масло (5W-40)', category: 'Жидкости', brand: 'Motul', stock: 96, minStock: 40, price: '6,500 ₽', location: 'B-06', lastRestocked: '2024-02-23' },
    { id: 'ЗЧ-8485', name: 'Узел турбонагнетателя', category: 'Двигатель', brand: 'Garrett', stock: 4, minStock: 3, price: '475,000 ₽', location: 'A-18', lastRestocked: '2024-02-17' },
  ],
  categories: ['Все', 'Двигатель', 'Тормоза', 'Подвеска', 'Электроника', 'Жидкости'],
};

const analyticsData = {
  stats: [
    { title: 'Месячная выручка', value: '₽5.2М', change: '+23.8%', changeType: 'positive', icon: 'dollar', accentColor: 'blue' },
    { title: 'Сред. время работ', value: '4.2ч', change: '-8%', changeType: 'positive', icon: 'clock', accentColor: 'platinum' },
    { title: 'Рейтинг клиентов', value: '4.9', change: '+0.2', changeType: 'positive', icon: 'award', accentColor: 'blue' },
    { title: 'Активные клиенты', value: '342', change: '+15%', changeType: 'positive', icon: 'users', accentColor: 'platinum' },
  ],
  monthlyPerformance: [
    { month: 'Авг', revenue: 3200000, services: 32, efficiency: 88 },
    { month: 'Сен', revenue: 3450000, services: 28, efficiency: 91 },
    { month: 'Окт', revenue: 3980000, services: 34, efficiency: 89 },
    { month: 'Ноя', revenue: 3680000, services: 31, efficiency: 93 },
    { month: 'Дек', revenue: 4670000, services: 42, efficiency: 90 },
    { month: 'Янв', revenue: 4210000, services: 38, efficiency: 94 },
    { month: 'Фев', revenue: 5210000, services: 45, efficiency: 96 },
  ],
  technicianPerformance: [
    { name: 'Михаил Чернов', services: 142, rating: 4.9, efficiency: 96 },
    { name: 'Дмитрий Соколов', services: 128, rating: 4.8, efficiency: 94 },
    { name: 'Елена Морозова', services: 115, rating: 4.7, efficiency: 92 },
    { name: 'Александр Новиков', services: 98, rating: 4.8, efficiency: 93 },
  ],
  serviceMetrics: [
    { metric: 'Качество', value: 95 },
    { metric: 'Скорость', value: 92 },
    { metric: 'Удовлетворенность', value: 96 },
    { metric: 'Экспертиза', value: 94 },
    { metric: 'Коммуникация', value: 91 },
    { metric: 'Оборудование', value: 98 },
  ],
  topServices: [
    { service: 'Настройка производительности', count: 45, revenue: '29.3М ₽' },
    { service: 'Ремонт тормозов', count: 38, revenue: '18.8М ₽' },
    { service: 'Диагностика двигателя', count: 34, revenue: '15.2М ₽' },
    { service: 'Трансмиссия', count: 28, revenue: '24.8М ₽' },
    { service: 'Подвеска', count: 25, revenue: '11.9М ₽' },
  ],
};

module.exports = {
  overviewData,
  repairsData,
  inventoryData,
  analyticsData,
};
