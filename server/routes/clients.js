const express = require('express');
const { query, queryOne, insert, execute } = require('../utils/dbHelper');
const { encrypt, decrypt } = require('../utils/encryption');
const { validateEmployee } = require('../middleware/employee');
const { logAction } = require('../utils/logger');

const router = express.Router();

router.use(validateEmployee);

router.get('/', (req, res) => {
  const { passport } = req.query;

  if (!passport) {
    return res.status(400).json({ error: 'Укажите номер паспорта' });
  }

  const clients = query('SELECT * FROM clients');

  const found = clients.find(c => {
    const decrypted = decrypt(c.passport_number);
    return decrypted === passport;
  });

  if (!found) {
    return res.json({ found: false });
  }

  const client = {
    id: found.id,
    passport_number: decrypt(found.passport_number),
    full_name: decrypt(found.full_name),
    phone: decrypt(found.phone),
    address: decrypt(found.address)
  };

  logAction(req.employeeId, 'ПОИСК_КЛИЕНТА', `Найден клиент: ${client.full_name}`);

  res.json({ found: true, client });
});

router.post('/', (req, res) => {
  const { passportNumber, fullName, phone, address } = req.body;

  if (!passportNumber || !fullName || !phone || !address) {
    return res.status(400).json({ error: 'Все поля обязательны' });
  }

  const encPassport = encrypt(passportNumber);
  const encName = encrypt(fullName);
  const encPhone = encrypt(phone);
  const encAddress = encrypt(address);

  const existing = queryOne('SELECT id FROM clients WHERE passport_number = ?', [encPassport]);
  if (existing) {
    return res.status(409).json({ error: 'Клиент с таким паспортом уже существует' });
  }

  const id = insert(
    'INSERT INTO clients (passport_number, full_name, phone, address) VALUES (?, ?, ?, ?)',
    [encPassport, encName, encPhone, encAddress]
  );

  logAction(req.employeeId, 'СОЗДАНИЕ_КЛИЕНТА', `Создан клиент: ${fullName}`);

  res.status(201).json({
    id,
    passport_number: passportNumber,
    full_name: fullName,
    phone,
    address
  });
});

module.exports = router;
