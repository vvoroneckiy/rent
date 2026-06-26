const UI = (() => {
  let currentOrder = null;

  function show(id) {
    const el = document.getElementById(id);
    if (el) el.classList.remove('hidden');
  }

  function hide(id) {
    const el = document.getElementById(id);
    if (el) el.classList.add('hidden');
  }

  function $(id) { return document.getElementById(id); }

  function showToast(msg, duration = 3000) {
    const toast = $('toast');
    toast.textContent = msg;
    toast.classList.remove('hidden');
    setTimeout(() => toast.classList.add('hidden'), duration);
  }

  function updateOnlineStatus(online) {
    const el = $('online-status');
    el.textContent = online ? 'Online' : 'Offline';
    el.className = online ? 'status-online' : 'status-offline';
  }

  function unlockPrint() {
    const btn = $('print-contract-btn');
    const warning = $('print-warning');
    if (btn) {
      btn.disabled = false;
      warning.classList.add('hidden');
    }
  }

  function lockPrint() {
    const btn = $('print-contract-btn');
    const warning = $('print-warning');
    if (btn) {
      btn.disabled = true;
      if (!navigator.onLine) {
        warning.textContent = 'Договор ещё не загружен в базу. Подключитесь к сети и повторите попытку.';
        warning.classList.remove('hidden');
      } else {
        warning.textContent = 'Сохранение на сервере...';
        warning.classList.remove('hidden');
      }
    }
  }

  function showOrderResult(order) {
    currentOrder = order;
    show('order-result');

    const details = $('order-details');
    details.innerHTML = `
      <p><strong>Номер заказа:</strong> ${order.id}</p>
      <p><strong>Клиент:</strong> ${order.client?.full_name || '—'}</p>
      <p><strong>Оборудование:</strong> ${order.equipment?.name || '—'}</p>
      <p><strong>Срок:</strong> ${order.duration} ${order.unit}</p>
      <p><strong>Стоимость:</strong> ${order.cost} ₽</p>
      <p><strong>Дата:</strong> ${new Date(order.created_at).toLocaleString('ru-RU')}</p>
      <p><strong>Статус:</strong> ${order.status}</p>
    `;

    const printBtn = $('print-contract-btn');
    const warning = $('print-warning');

    if (order.is_saved_to_db) {
      printBtn.disabled = false;
      warning.classList.add('hidden');
    } else if (!navigator.onLine) {
      printBtn.disabled = true;
      warning.textContent = 'Договор ещё не загружен в базу. Подключитесь к сети и повторите попытку.';
      warning.classList.remove('hidden');
    } else {
      printBtn.disabled = true;
      warning.textContent = 'Сохранение на сервере...';
      warning.classList.remove('hidden');
    }
  }

  function getCurrentOrder() { return currentOrder; }
  function setCurrentOrder(o) { currentOrder = o; }

  return {
    show, hide, $, showToast, updateOnlineStatus,
    unlockPrint, lockPrint, showOrderResult,
    getCurrentOrder, setCurrentOrder
  };
})();
