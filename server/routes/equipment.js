const express = require('express');
const { query, execute } = require('../utils/dbHelper');
const { validateEmployee } = require('../middleware/employee');
const { logAction } = require('../utils/logger');

const router = express.Router();

router.use(validateEmployee);

router.get('/', (req, res) => {
  const items = query(
    "SELECT id, name, description, price_per_hour, price_per_day, status FROM equipment WHERE status = 'в наличии'"
  );
  res.json(items);
});

router.get('/all', (req, res) => {
  const items = query('SELECT id, name, description, price_per_hour, price_per_day, status FROM equipment');
  res.json(items);
});

module.exports = router;
