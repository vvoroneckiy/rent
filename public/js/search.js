const SearchModule = (() => {
  function renderOrderCard(order) {
    const statusLabel = order.status === 'возвращён' ? 'Возвращён' : 'Активен';
    const statusClass = order.status === 'возвращён' ? 'status-returned' : 'status-active';

    return `
      <div class="order-card">
        <div class="row"><span class="label">Номер заказа:</span> ${order.id}</div>
        <div class="row"><span class="label">Клиент:</span> ${order.client?.full_name || '—'}</div>
        <div class="row"><span class="label">Паспорт:</span> ${order.client?.passport_number || '—'}</div>
        <div class="row"><span class="label">Телефон:</span> ${order.client?.phone || '—'}</div>
        <div class="row"><span class="label">Оборудование:</span> ${order.equipment?.name || '—'}</div>
        <div class="row"><span class="label">Срок:</span> ${order.duration} ${order.unit}</div>
        <div class="row"><span class="label">Стоимость:</span> ${order.cost} ₽</div>
        <div class="row"><span class="label">Дата:</span> ${new Date(order.created_at).toLocaleString('ru-RU')}</div>
        <div class="row"><span class="label">Статус:</span> <span class="status-badge ${statusClass}">${statusLabel}</span></div>
        <div class="row"><span class="label">Сохранён в БД:</span> ${order.is_saved_to_db ? 'Да' : 'Нет'}</div>
        <div class="row"><span class="label">Синхронизирован:</span> ${order.synced !== false ? 'Да' : 'Нет'}</div>
      </div>
    `;
  }

  let scanBuffer = '';
  let scanTimer = null;

  function initScanner(inputId, callback) {
    const input = document.getElementById(inputId);
    if (!input) return;

    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        if (scanBuffer) {
          input.value = scanBuffer;
        }
        callback(input.value.trim());
        scanBuffer = '';
        return;
      }

      if (e.key.length === 1) {
        scanBuffer += e.key;
        clearTimeout(scanTimer);
        scanTimer = setTimeout(() => {
          if (scanBuffer.length >= 5) {
            input.value = scanBuffer;
            callback(scanBuffer);
          }
          scanBuffer = '';
        }, 100);
      }
    });
  }

  async function searchOrder(query) {
    if (!query) return null;

    try {
      return await API.getOrder(query);
    } catch (e) {
      if (e.message === 'offline' || e.message.includes('не найден')) {
        const local = await OfflineManager.getLocalOrder(query);
        if (local) {
          return local;
        }
      }

      const localOrders = await OfflineManager.getAllLocalOrders();
      const found = localOrders.find(o => o.id === query);
      if (found) return found;

      throw new Error('Заказ не найден');
    }
  }

  return { renderOrderCard, initScanner, searchOrder };
})();
