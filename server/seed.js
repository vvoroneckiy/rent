const { initDatabase, getDb, saveDb, closeDb } = require('./db');
const { encrypt } = require('./utils/encryption');

async function seed() {
  await initDatabase();
  const db = getDb();

  const existing = db.exec("SELECT COUNT(*) as count FROM equipment");
  const count = existing[0]?.values[0]?.[0] || 0;

  if (count > 0) {
    console.log('База уже содержит данные, пропускаем seed.');
    closeDb();
    return;
  }

  db.run(`INSERT INTO equipment (name, description, price_per_hour, price_per_day, status) VALUES
    ('Дрель ударная Makita HP1640', 'Ударная дрель, 650 Вт, патрон 1.5-13 мм', 150, 800, 'в наличии'),
    ('Перфоратор Bosch GBH 2-26', 'Перфоратор, 800 Вт, энергия удара 2.7 Дж', 250, 1200, 'в наличии'),
    ('Шуруповёрт DeWitt DCD791', 'Аккумуляторный шуруповёрт, 20 В, 2 АКБ', 120, 600, 'в наличии'),
    ('Болгарка Metabo WEV 15-125', 'УШМ, 1500 Вт, диск 125 мм', 180, 900, 'в наличии'),
    ('Лобзик электрический Bosch GST 90', 'Электролобзик, 620 Вт, ход 26 мм', 100, 500, 'в наличии'),
    ('Сварочный инвертор Ресанта САИ-190', 'Сварочный аппарат, 190 А', 300, 1500, 'сдана'),
    ('Компрессор Fubag 24/24', 'Воздушный компрессор, 24 л', 200, 1000, 'в наличии'),
    ('Бензопила Stihl MS 180', 'Бензопила, 1.5 кВт, шина 35 см', 350, 1700, 'в наличии')
  `);

  const encPassport1 = encrypt('4512 345678');
  const encName1 = encrypt('Иванов Иван Иванович');
  const encPhone1 = encrypt('+7 (999) 123-45-67');
  const encAddress1 = encrypt('г. Москва, ул. Ленина, д. 10, кв. 5');

  const encPassport2 = encrypt('4523 456789');
  const encName2 = encrypt('Петров Пётр Петрович');
  const encPhone2 = encrypt('+7 (999) 234-56-78');
  const encAddress2 = encrypt('г. Москва, ул. Гагарина, д. 20, кв. 15');

  db.run('INSERT INTO clients (passport_number, full_name, phone, address) VALUES (?, ?, ?, ?)',
    [encPassport1, encName1, encPhone1, encAddress1]);

  db.run('INSERT INTO clients (passport_number, full_name, phone, address) VALUES (?, ?, ?, ?)',
    [encPassport2, encName2, encPhone2, encAddress2]);

  saveDb();
  closeDb();

  console.log('Seed завершён. Добавлено: 8 единиц оборудования, 2 клиента.');
}

seed().catch(err => {
  console.error('Seed error:', err);
  process.exit(1);
});
