const { queryOne } = require('../utils/dbHelper');

function validateEmployee(req, res, next) {
  const employeeId = req.headers['x-employee-id'];

  if (!employeeId) {
    return res.status(401).json({ error: 'Требуется номер сотрудника' });
  }

  const id = parseInt(employeeId);
  if (isNaN(id)) {
    return res.status(401).json({ error: 'Недействительный номер сотрудника' });
  }

  const employee = queryOne('SELECT id FROM employees WHERE id = ?', [id]);
  if (!employee) {
    return res.status(401).json({ error: 'Недействительный номер сотрудника' });
  }

  req.employeeId = id;
  next();
}

module.exports = { validateEmployee };
