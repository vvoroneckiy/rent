const { getDb, saveDb } = require('../db');

function query(sql, params = []) {
  const db = getDb();
  const stmt = db.prepare(sql);
  stmt.bind(params);
  const rows = [];
  while (stmt.step()) {
    rows.push(stmt.getAsObject());
  }
  stmt.free();
  return rows;
}

function queryOne(sql, params = []) {
  const rows = query(sql, params);
  return rows.length ? rows[0] : null;
}

function execute(sql, params = []) {
  const db = getDb();
  db.run(sql, params);
  saveDb();
}

function insert(sql, params = []) {
  const db = getDb();
  db.run(sql, params);
  saveDb();
  const result = db.exec('SELECT last_insert_rowid() as id');
  return result[0]?.values[0]?.[0];
}

module.exports = { query, queryOne, execute, insert };
