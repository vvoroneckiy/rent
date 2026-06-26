const { getDb, saveDb } = require('../db');

function logAction(employeeId, action, details = '') {
  const db = getDb();
  db.run(
    'INSERT INTO activity_log (employee_id, action, details) VALUES (?, ?, ?)',
    [employeeId, action, details]
  );
  saveDb();
}

module.exports = { logAction };
