const express = require('express');
const { queryOne, insert, execute } = require('../utils/dbHelper');
const { encrypt } = require('../utils/encryption');
const { validateEmployee } = require('../middleware/employee');
const { logAction } = require('../utils/logger');

const router = express.Router();

router.use(validateEmployee);

router.post('/', (req, res) => {
  const { orders } = req.body;

  if (!Array.isArray(orders) || orders.length === 0) {
    return res.status(400).json({ error: 'Нет заказов для синхронизации' });
  }

  const results = [];

  for (const order of orders) {
    const { id, employeeId: empId, employee_id, clientId: cId, client_id, equipmentId: eqId, equipment_id, duration, unit, cost, createdAt, client } = order;
    const employeeId = empId || employee_id;
    const clientId = cId || client_id;
    const equipmentId = eqId || equipment_id;

    const existing = queryOne('SELECT id FROM orders WHERE id = ?', [id]);
    if (existing) {
      results.push({ id, status: 'already_exists', is_saved_to_db: true });
      continue;
    }

    let resolvedClientId = clientId;

    let clientExists = queryOne('SELECT id FROM clients WHERE id = ?', [resolvedClientId]);
    if (!clientExists && client) {
      const encPassport = encrypt(client.passport_number || '');
      const encName = encrypt(client.full_name || '');
      const encPhone = encrypt(client.phone || '');
      const encAddress = encrypt(client.address || '');

      resolvedClientId = insert(
        'INSERT INTO clients (passport_number, full_name, phone, address) VALUES (?, ?, ?, ?)',
        [encPassport, encName, encPhone, encAddress]
      );

      logAction(req.employeeId, 'СИНХРОНИЗАЦИЯ_КЛИЕНТА',
        `Клиент ${client.full_name} создан при синхронизации`
      );

      clientExists = true;
    }

    if (!clientExists) {
      results.push({ id, status: 'error', error: 'Клиент не найден' });
      continue;
    }

    const equipmentExists = queryOne('SELECT id FROM equipment WHERE id = ?', [equipmentId]);
    if (!equipmentExists) {
      results.push({ id, status: 'error', error: 'Оборудование не найдено' });
      continue;
    }

    execute(
      'UPDATE equipment SET status = ? WHERE id = ? AND status = ?',
      ['сдана', equipmentId, 'в наличии']
    );

    const realEmployeeId = employeeId || req.employeeId;
    const empExists = queryOne('SELECT id FROM employees WHERE id = ?', [realEmployeeId]);
    const finalEmployeeId = empExists ? realEmployeeId : req.employeeId;

    insert(
      'INSERT INTO orders (id, employee_id, client_id, equipment_id, duration, unit, cost, status, is_saved_to_db, synced, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, 1, ?)',
      [id, finalEmployeeId, resolvedClientId, equipmentId, duration, unit, cost, 'активен', createdAt || new Date().toISOString()]
    );

    logAction(req.employeeId, 'СИНХРОНИЗАЦИЯ_ЗАКАЗА',
      `Заказ ${id} синхронизирован с офлайн-режима`
    );

    results.push({ id, status: 'synced', is_saved_to_db: true, client_id: resolvedClientId });
  }

  res.json({ results });
});

module.exports = router;
