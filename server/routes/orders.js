const express = require('express');
const { queryOne, insert, execute } = require('../utils/dbHelper');
const { decrypt } = require('../utils/encryption');
const { validateEmployee } = require('../middleware/employee');
const { logAction } = require('../utils/logger');

const router = express.Router();

router.use(validateEmployee);

router.post('/', (req, res) => {
  const { orderId, clientId, equipmentId, duration, unit, cost, createdAt } = req.body;

  if (!orderId || !clientId || !equipmentId || !duration || !unit || cost === undefined) {
    return res.status(400).json({ error: 'Все поля обязательны' });
  }

  execute(
    'UPDATE equipment SET status = ? WHERE id = ?',
    ['сдана', equipmentId]
  );

  insert(
    'INSERT INTO orders (id, employee_id, client_id, equipment_id, duration, unit, cost, status, is_saved_to_db, synced, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, 1, ?)',
    [orderId, req.employeeId, clientId, equipmentId, duration, unit, cost, 'активен', createdAt || new Date().toISOString()]
  );

  logAction(req.employeeId, 'СОЗДАНИЕ_ЗАКАЗА',
    `Заказ ${orderId}: клиент ${clientId}, оборудование ${equipmentId}, ${duration} ${unit}, ${cost} руб.`
  );

  const order = getFullOrder(orderId);
  res.status(201).json({ ...order, is_saved_to_db: true });
});

router.get('/:id', (req, res) => {
  const order = getFullOrder(req.params.id);
  if (!order) {
    return res.status(404).json({ error: 'Заказ не найден' });
  }

  logAction(req.employeeId, 'ПРОСМОТР_ЗАКАЗА', `Просмотрен заказ ${req.params.id}`);

  res.json(order);
});

router.patch('/:id/return', (req, res) => {
  const order = queryOne('SELECT * FROM orders WHERE id = ?', [req.params.id]);
  if (!order) {
    return res.status(404).json({ error: 'Заказ не найден' });
  }

  if (order.status === 'возвращён') {
    return res.status(400).json({ error: 'Оборудование уже возвращено' });
  }

  execute(
    "UPDATE orders SET status = ?, updated_at = datetime('now') WHERE id = ?",
    ['возвращён', req.params.id]
  );

  execute(
    "UPDATE equipment SET status = 'в наличии' WHERE id = ?",
    [order.equipment_id]
  );

  logAction(req.employeeId, 'ВОЗВРАТ_ОБОРУДОВАНИЯ',
    `Возврат по заказу ${req.params.id}, оборудование ${order.equipment_id}`
  );

  const updated = getFullOrder(req.params.id);
  res.json(updated);
});

function getFullOrder(orderId) {
  const order = queryOne('SELECT * FROM orders WHERE id = ?', [orderId]);
  if (!order) return null;

  const client = queryOne('SELECT * FROM clients WHERE id = ?', [order.client_id]);
  const equipment = queryOne('SELECT * FROM equipment WHERE id = ?', [order.equipment_id]);

  return {
    id: order.id,
    employee_id: order.employee_id,
    client_id: order.client_id,
    equipment_id: order.equipment_id,
    duration: order.duration,
    unit: order.unit,
    cost: order.cost,
    status: order.status,
    is_saved_to_db: !!order.is_saved_to_db,
    synced: !!order.synced,
    created_at: order.created_at,
    updated_at: order.updated_at,
    client: client ? {
      id: client.id,
      passport_number: decrypt(client.passport_number),
      full_name: decrypt(client.full_name),
      phone: decrypt(client.phone),
      address: decrypt(client.address)
    } : null,
    equipment: equipment ? {
      id: equipment.id,
      name: equipment.name,
      description: equipment.description,
      price_per_hour: equipment.price_per_hour,
      price_per_day: equipment.price_per_day,
      status: equipment.status
    } : null
  };
}

module.exports = router;
