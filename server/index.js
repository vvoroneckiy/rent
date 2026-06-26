const express = require('express');
const cors = require('cors');
const path = require('path');
const { initDatabase, closeDb } = require('./db');

const employeesRouter = require('./routes/employees');
const clientsRouter = require('./routes/clients');
const equipmentRouter = require('./routes/equipment');
const ordersRouter = require('./routes/orders');
const syncRouter = require('./routes/sync');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.static(path.join(__dirname, '..', 'public')));

app.use('/api/employees', employeesRouter);
app.use('/api/clients', clientsRouter);
app.use('/api/equipment', equipmentRouter);
app.use('/api/orders', ordersRouter);
app.use('/api/sync', syncRouter);

app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, '..', 'public', 'index.html'));
});

async function start() {
  try {
    await initDatabase();
    app.listen(PORT, () => {
      console.log(`Сервер запущен на http://localhost:${PORT}`);
    });
  } catch (err) {
    console.error('Ошибка запуска:', err);
    process.exit(1);
  }
}

process.on('SIGINT', () => { closeDb(); process.exit(); });
process.on('SIGTERM', () => { closeDb(); process.exit(); });

start();
