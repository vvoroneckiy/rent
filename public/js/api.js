const API = (() => {
  const BASE = '/api';

  function getHeaders() {
    const employeeId = localStorage.getItem('employeeId');
    return {
      'Content-Type': 'application/json',
      'X-Employee-Id': employeeId || ''
    };
  }

  async function request(method, path, body = null) {
    const opts = {
      method,
      headers: getHeaders()
    };
    if (body) opts.body = JSON.stringify(body);

    try {
      const res = await fetch(BASE + path, opts);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Ошибка сервера');
      return data;
    } catch (err) {
      if (err.name === 'TypeError' && err.message.includes('fetch')) {
        throw new Error('offline');
      }
      throw err;
    }
  }

  return {
    createSession: (sessionToken) =>
      request('POST', '/employees/session', { sessionToken }),

    findClient: (passport) =>
      request('GET', `/clients?passport=${encodeURIComponent(passport)}`),

    createClient: (data) =>
      request('POST', '/clients', data),

    getAvailableEquipment: () =>
      request('GET', '/equipment'),

    createOrder: (data) =>
      request('POST', '/orders', data),

    getOrder: (id) =>
      request('GET', `/orders/${encodeURIComponent(id)}`),

    returnOrder: (id) =>
      request('PATCH', `/orders/${encodeURIComponent(id)}/return`),

    syncOrders: (orders) =>
      request('POST', '/sync', { orders })
  };
})();
