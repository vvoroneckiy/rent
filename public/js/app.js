(async () => {
  // ---------- Session Initialization ----------
  let sessionToken = localStorage.getItem('sessionToken');
  if (!sessionToken) {
    sessionToken = crypto.randomUUID();
    localStorage.setItem('sessionToken', sessionToken);
  }

  try {
    const session = await API.createSession(sessionToken);
    localStorage.setItem('employeeId', session.employeeId);
    document.getElementById('employee-id').textContent = `№ ${session.employeeId}`;
  } catch (e) {
    document.getElementById('employee-id').textContent = '— (офлайн)';
    const fallbackId = localStorage.getItem('employeeId') || '0';
    document.getElementById('employee-id').textContent = `№ ${fallbackId} (офлайн)`;
  }

  UI.updateOnlineStatus(navigator.onLine);

  // ---------- Tab Switching ----------
  document.querySelectorAll('.tab').forEach(tab => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
      document.querySelectorAll('.tab-content').forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      document.getElementById('tab-' + tab.dataset.tab).classList.add('active');
    });
  });

  // ---------- Client Search ----------
  let selectedClient = null;
  let selectedEquipment = null;
  let currentPrices = null;

  document.getElementById('find-client-btn').addEventListener('click', findClient);
  document.getElementById('passport-input').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') findClient();
  });

  async function findClient() {
    const passport = document.getElementById('passport-input').value.trim();
    if (!passport) {
      UI.showToast('Введите номер паспорта');
      return;
    }

    UI.hide('client-info');
    UI.hide('client-form');
    UI.hide('order-form');
    UI.hide('order-result');

    if (navigator.onLine) {
      try {
        const result = await API.findClient(passport);
        if (result.found) {
          selectedClient = result.client;
          document.getElementById('client-id').value = result.client.id;
          document.getElementById('client-name').value = result.client.full_name;
          document.getElementById('client-phone').value = result.client.phone;
          document.getElementById('client-address').value = result.client.address;
          await OfflineManager.cacheClient({ id: result.client.id, passport_number: passport, ...result.client });
          UI.show('client-info');
          UI.show('order-form');
          loadEquipment();
          return;
        }
      } catch (e) {
        UI.showToast('Ошибка поиска. Проверяю локальный кэш...');
      }
    }

    const cached = await OfflineManager.findClientLocally(passport);
    if (cached) {
      selectedClient = cached;
      document.getElementById('client-id').value = cached.id;
      document.getElementById('client-name').value = cached.full_name;
      document.getElementById('client-phone').value = cached.phone;
      document.getElementById('client-address').value = cached.address;
      UI.show('client-info');
      UI.show('order-form');
      loadEquipment();
      return;
    }

    document.getElementById('new-name').value = '';
    document.getElementById('new-phone').value = '';
    document.getElementById('new-address').value = '';
    UI.show('client-form');
  }

  // ---------- New Client Registration ----------
  document.getElementById('save-client-btn').addEventListener('click', async () => {
    const passport = document.getElementById('passport-input').value.trim();
    const name = document.getElementById('new-name').value.trim();
    const phone = document.getElementById('new-phone').value.trim();
    const address = document.getElementById('new-address').value.trim();

    if (!passport || !name || !phone || !address) {
      UI.showToast('Заполните все поля');
      return;
    }

    function setupClient(clientId) {
      selectedClient = { id: clientId, passport_number: passport, full_name: name, phone, address };
      document.getElementById('client-id').value = clientId;
      document.getElementById('client-name').value = name;
      document.getElementById('client-phone').value = phone;
      document.getElementById('client-address').value = address;
      UI.hide('client-form');
      UI.show('client-info');
      UI.show('order-form');
      loadEquipment();
    }

    if (navigator.onLine) {
      try {
        const encryptedPass = await CryptoUtils.encrypt(passport);
        const encryptedName = await CryptoUtils.encrypt(name);
        const encryptedPhone = await CryptoUtils.encrypt(phone);
        const encryptedAddress = await CryptoUtils.encrypt(address);

        const client = await API.createClient({
          passportNumber: encryptedPass,
          fullName: encryptedName,
          phone: encryptedPhone,
          address: encryptedAddress
        });

        await OfflineManager.cacheClient({
          id: client.id, passport_number: passport,
          full_name: name, phone, address
        });

        setupClient(client.id);
        UI.showToast('Клиент сохранён');
      } catch (e) {
        UI.showToast(e.message || 'Ошибка сохранения клиента');
      }
    } else {
      const localId = Date.now();
      await OfflineManager.cacheClient({
        id: localId, passport_number: passport,
        full_name: name, phone, address
      });
      setupClient(localId);
      UI.showToast('Клиент сохранён локально. Будет синхронизирован при подключении к серверу.');
    }
  });

  // ---------- Equipment Loading ----------
  async function loadEquipment() {
    const select = document.getElementById('equipment-select');
    select.innerHTML = '<option value="">— Выберите —</option>';

    try {
      let items;
      if (navigator.onLine) {
        items = await API.getAvailableEquipment();
      } else {
        items = JSON.parse(localStorage.getItem('cachedEquipment') || '[]');
        items = items.filter(i => i.status === 'в наличии');
      }

      items.forEach(item => {
        const opt = document.createElement('option');
        opt.value = item.id;
        opt.textContent = `${item.name} (${item.price_per_hour} ₽/час, ${item.price_per_day} ₽/сутки)`;
        opt.dataset.pricePerHour = item.price_per_hour;
        opt.dataset.pricePerDay = item.price_per_day;
        select.appendChild(opt);
      });

      localStorage.setItem('cachedEquipment', JSON.stringify(items));
    } catch (e) {
      UI.showToast('Ошибка загрузки оборудования');
    }
  }

  // ---------- Equipment Selection & Cost Calculation ----------
  document.getElementById('equipment-select').addEventListener('change', (e) => {
    const opt = e.target.selectedOptions[0];
    if (opt && opt.value) {
      selectedEquipment = {
        id: parseInt(opt.value),
        name: opt.textContent.split(' (')[0],
        price_per_hour: parseFloat(opt.dataset.pricePerHour),
        price_per_day: parseFloat(opt.dataset.pricePerDay)
      };
      currentPrices = {
        hour: selectedEquipment.price_per_hour,
        day: selectedEquipment.price_per_day
      };
      document.getElementById('price-per-hour').textContent = selectedEquipment.price_per_hour;
      document.getElementById('price-per-day').textContent = selectedEquipment.price_per_day;
      UI.show('equipment-price');
    } else {
      selectedEquipment = null;
      currentPrices = null;
      UI.hide('equipment-price');
    }
    calculateCost();
  });

  document.getElementById('duration-input').addEventListener('input', calculateCost);
  document.getElementById('unit-select').addEventListener('change', calculateCost);

  function calculateCost() {
    if (!selectedEquipment) return;

    const duration = parseInt(document.getElementById('duration-input').value) || 0;
    const unit = document.getElementById('unit-select').value;
    const price = unit === 'часы' ? selectedEquipment.price_per_hour : selectedEquipment.price_per_day;
    const cost = duration * price;

    document.getElementById('cost-display').textContent = `${cost} ₽`;

    const btn = document.getElementById('create-order-btn');
    btn.disabled = !(duration > 0 && selectedClient);
  }

  // ---------- Order Creation ----------
  document.getElementById('create-order-btn').addEventListener('click', async () => {
    if (!selectedClient || !selectedEquipment) {
      UI.showToast('Выберите клиента и оборудование');
      return;
    }

    const duration = parseInt(document.getElementById('duration-input').value) || 0;
    const unit = document.getElementById('unit-select').value;
    const price = unit === 'часы' ? selectedEquipment.price_per_hour : selectedEquipment.price_per_day;
    const cost = duration * price;

    if (duration <= 0) {
      UI.showToast('Укажите корректный срок аренды');
      return;
    }

    const orderId = crypto.randomUUID();
    const createdAt = new Date().toISOString();

    const orderData = {
      orderId,
      clientId: selectedClient.id,
      equipmentId: selectedEquipment.id,
      duration,
      unit,
      cost,
      createdAt
    };

    let savedToDb = false;

    if (navigator.onLine) {
      try {
        const result = await API.createOrder(orderData);
        savedToDb = true;

        const order = {
          ...result,
          client: {
            ...result.client,
            full_name: document.getElementById('client-name').value,
            passport_number: document.getElementById('passport-input').value,
            phone: document.getElementById('client-phone').value,
            address: document.getElementById('client-address').value
          },
          equipment: result.equipment
        };
        UI.setCurrentOrder(order);
        UI.showOrderResult(order);
        localStorage.removeItem('lastOrderId');
      } catch (e) {
        UI.showToast(e.message || 'Ошибка создания заказа');
        return;
      }
    } else {
      const localOrder = {
        id: orderId,
        employee_id: parseInt(localStorage.getItem('employeeId') || '0'),
        client_id: selectedClient.id,
        equipment_id: selectedEquipment.id,
        duration,
        unit,
        cost,
        status: 'активен',
        is_saved_to_db: false,
        synced: false,
        employeeId: parseInt(localStorage.getItem('employeeId') || '0'),
        clientId: selectedClient.id,
        equipmentId: selectedEquipment.id,
        created_at: createdAt,
        createdAt: createdAt,
        client: {
          full_name: document.getElementById('client-name').value,
          passport_number: document.getElementById('passport-input').value,
          phone: document.getElementById('client-phone').value,
          address: document.getElementById('client-address').value
        },
        equipment: { id: selectedEquipment.id, name: selectedEquipment.name, price_per_hour: selectedEquipment.price_per_hour, price_per_day: selectedEquipment.price_per_day }
      };

      await OfflineManager.saveOrder(localOrder);
      localStorage.setItem('lastOrderId', orderId);

      UI.setCurrentOrder(localOrder);
      UI.showOrderResult(localOrder);
      UI.showToast('Заказ сохранён локально. Печать станет доступна после синхронизации с сервером.');
    }
  });

  // ---------- Contract Printing ----------
  document.getElementById('print-contract-btn').addEventListener('click', () => {
    const order = UI.getCurrentOrder();
    if (!order) return;

    if (!order.is_saved_to_db) {
      UI.showToast('Договор ещё не сохранён в базе данных');
      return;
    }

    ContractGenerator.print(order);
  });

  // ---------- Return ----------
  document.getElementById('find-return-order-btn').addEventListener('click', findReturnOrder);
  document.getElementById('return-order-input').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') findReturnOrder();
  });

  async function findReturnOrder() {
    const id = document.getElementById('return-order-input').value.trim();
    if (!id) {
      UI.showToast('Введите номер заказа');
      return;
    }

    const infoDiv = document.getElementById('return-order-info');

    try {
      const order = await SearchModule.searchOrder(id);
      infoDiv.innerHTML = SearchModule.renderOrderCard(order);

      if (order.status !== 'возвращён') {
        const btn = document.createElement('button');
        btn.className = 'btn btn-danger';
        btn.textContent = 'Вернуть оборудование';
        btn.style.marginTop = '10px';
        btn.addEventListener('click', async () => {
          if (!navigator.onLine) {
            UI.showToast('Возврат требует подключения к серверу');
            return;
          }
          try {
            const updated = await API.returnOrder(id);
            infoDiv.innerHTML = SearchModule.renderOrderCard(updated);
            UI.showToast('Оборудование возвращено');
          } catch (e) {
            UI.showToast(e.message || 'Ошибка возврата');
          }
        });
        infoDiv.appendChild(btn);
      }

      infoDiv.classList.remove('hidden');
    } catch (e) {
      infoDiv.innerHTML = `<p style="color:#e74c3c;">Заказ не найден: ${e.message}</p>`;
      infoDiv.classList.remove('hidden');
    }
  }

  // ---------- Search ----------
  SearchModule.initScanner('search-input', (query) => {
    performSearch(query);
  });

  document.getElementById('search-btn').addEventListener('click', () => {
    const query = document.getElementById('search-input').value.trim();
    if (query) performSearch(query);
  });

  async function performSearch(query) {
    if (!query) return;

    const resultDiv = document.getElementById('search-result');

    try {
      const order = await SearchModule.searchOrder(query);
      resultDiv.innerHTML = SearchModule.renderOrderCard(order);
      resultDiv.classList.remove('hidden');
    } catch (e) {
      resultDiv.innerHTML = `<p style="color:#e74c3c;">Заказ не найден: ${e.message}</p>`;
      resultDiv.classList.remove('hidden');
    }
  }

  // ---------- Auto-sync on startup ----------
  if (navigator.onLine) {
    const syncedIds = await OfflineManager.syncPendingOrders();
    if (syncedIds.length > 0) {
      UI.showToast(`Синхронизировано ${syncedIds.length} заказов`);
    }
  }

  // ---------- Poll sync status for current order ----------
  setInterval(async () => {
    const order = UI.getCurrentOrder();
    if (!order || order.is_saved_to_db) return;

    const lastOrderId = localStorage.getItem('lastOrderId');
    if (!lastOrderId) return;

    if (navigator.onLine) {
      await OfflineManager.syncPendingOrders();
      const localOrder = await OfflineManager.getLocalOrder(lastOrderId);
      if (localOrder && localOrder.is_saved_to_db) {
        order.is_saved_to_db = true;
        UI.unlockPrint();
        localStorage.removeItem('lastOrderId');
      }
    }
  }, 5000);
})();
