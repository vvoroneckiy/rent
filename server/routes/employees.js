const express = require('express');
const { v4: uuidv4 } = require('uuid');
const { queryOne, insert } = require('../utils/dbHelper');
const { logAction } = require('../utils/logger');

const router = express.Router();

router.post('/session', (req, res) => {
  const sessionToken = req.body.sessionToken || uuidv4();

  let employee = queryOne(
    'SELECT id, session_token FROM employees WHERE session_token = ?',
    [sessionToken]
  );

  if (!employee) {
    const newId = insert(
      'INSERT INTO employees (session_token) VALUES (?)',
      [sessionToken]
    );
    employee = { id: newId, session_token: sessionToken };
    logAction(employee.id, 'НАЧАЛО_СЕССИИ', `Сессия создана: ${sessionToken}`);
  } else {
    logAction(employee.id, 'ПРОДОЛЖЕНИЕ_СЕССИИ', `Сессия продолжена: ${sessionToken}`);
  }

  res.json({
    employeeId: employee.id,
    sessionToken: employee.session_token
  });
});

module.exports = router;
