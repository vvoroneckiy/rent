const OfflineManager = (() => {
  const DB_NAME = 'equipment-rental-offline';
  const DB_VERSION = 2;
  const ORDERS_STORE = 'pending-orders';
  const CLIENTS_STORE = 'cached-clients';

  function openDb() {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = (e) => {
        const db = e.target.result;
        if (!db.objectStoreNames.contains(ORDERS_STORE)) {
          db.createObjectStore(ORDERS_STORE, { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains(CLIENTS_STORE)) {
          const store = db.createObjectStore(CLIENTS_STORE, { keyPath: 'passport_number' });
          store.createIndex('id', 'id', { unique: true });
        }
      };
      req.onsuccess = (e) => resolve(e.target.result);
      req.onerror = (e) => reject(e.target.error);
    });
  }

  // ---- Orders ----
  async function saveOrder(order) {
    const db = await openDb();
    const tx = db.transaction(ORDERS_STORE, 'readwrite');
    const store = tx.objectStore(ORDERS_STORE);
    store.put({ ...order, synced: false, is_saved_to_db: false });
    return new Promise((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = (e) => reject(e.target.error);
    });
  }

  async function getUnsyncedOrders() {
    const db = await openDb();
    const tx = db.transaction(ORDERS_STORE, 'readonly');
    const store = tx.objectStore(ORDERS_STORE);
    const all = await new Promise((resolve, reject) => {
      const req = store.getAll();
      req.onsuccess = () => resolve(req.result);
      req.onerror = (e) => reject(e.target.error);
    });
    return all.filter(o => !o.synced);
  }

  async function getAllLocalOrders() {
    const db = await openDb();
    const tx = db.transaction(ORDERS_STORE, 'readonly');
    const store = tx.objectStore(ORDERS_STORE);
    return new Promise((resolve, reject) => {
      const req = store.getAll();
      req.onsuccess = () => resolve(req.result);
      req.onerror = (e) => reject(e.target.error);
    });
  }

  async function getLocalOrder(id) {
    const db = await openDb();
    const tx = db.transaction(ORDERS_STORE, 'readonly');
    const store = tx.objectStore(ORDERS_STORE);
    return new Promise((resolve, reject) => {
      const req = store.get(id);
      req.onsuccess = () => resolve(req.result);
      req.onerror = (e) => reject(e.target.error);
    });
  }

  async function markSynced(id, serverData) {
    const db = await openDb();
    const tx = db.transaction(ORDERS_STORE, 'readwrite');
    const store = tx.objectStore(ORDERS_STORE);
    const order = await new Promise((r) => {
      const req = store.get(id);
      req.onsuccess = () => r(req.result);
    });
    if (order) {
      store.put({ ...order, synced: true, is_saved_to_db: true, ...serverData });
    }
    return new Promise((resolve) => {
      tx.oncomplete = () => resolve();
    });
  }

  // ---- Clients ----
  async function cacheClient(client) {
    const db = await openDb();
    const tx = db.transaction(CLIENTS_STORE, 'readwrite');
    const store = tx.objectStore(CLIENTS_STORE);
    store.put(client);
    return new Promise((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = (e) => reject(e.target.error);
    });
  }

  async function findClientLocally(passportNumber) {
    const db = await openDb();
    const tx = db.transaction(CLIENTS_STORE, 'readonly');
    const store = tx.objectStore(CLIENTS_STORE);
    return new Promise((resolve, reject) => {
      const req = store.get(passportNumber);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = (e) => reject(e.target.error);
    });
  }

  async function getAllCachedClients() {
    const db = await openDb();
    const tx = db.transaction(CLIENTS_STORE, 'readonly');
    const store = tx.objectStore(CLIENTS_STORE);
    return new Promise((resolve, reject) => {
      const req = store.getAll();
      req.onsuccess = () => resolve(req.result);
      req.onerror = (e) => reject(e.target.error);
    });
  }

  // ---- Sync ----
  async function syncPendingOrders() {
    if (!navigator.onLine) return [];

    const unsynced = await getUnsyncedOrders();
    if (unsynced.length === 0) return [];

    try {
      const result = await API.syncOrders(unsynced);
      const syncedIds = [];

      for (const item of result.results) {
        if (item.status === 'synced' || item.status === 'already_exists') {
          const updateData = { is_saved_to_db: true, synced: true };
          if (item.client_id) updateData.client_id = item.client_id;
          await markSynced(item.id, updateData);
          syncedIds.push(item.id);
        }
      }

      return syncedIds;
    } catch (e) {
      console.warn('Sync failed:', e);
      return [];
    }
  }

  window.addEventListener('online', async () => {
    UI.updateOnlineStatus(true);
    const synced = await syncPendingOrders();
    if (synced.length > 0) {
      UI.showToast(`Синхронизировано ${synced.length} заказов`);
      const currentOrderId = localStorage.getItem('lastOrderId');
      if (currentOrderId && synced.includes(currentOrderId)) {
        UI.unlockPrint();
      }
    }
  });

  window.addEventListener('offline', () => {
    UI.updateOnlineStatus(false);
    UI.showToast('Нет подключения к серверу. Заказы будут сохранены локально.');
  });

  return {
    saveOrder, getUnsyncedOrders, getAllLocalOrders, getLocalOrder, markSynced,
    cacheClient, findClientLocally, getAllCachedClients,
    syncPendingOrders
  };
})();
