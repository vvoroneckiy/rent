const ContractGenerator = (() => {
  function generate(order) {
    const date = new Date(order.created_at).toLocaleDateString('ru-RU', {
      year: 'numeric', month: 'long', day: 'numeric'
    });

    const client = order.client || {};
    const equipment = order.equipment || {};

    return `
      <div class="contract">
        <h1>ДОГОВОР АРЕНДЫ ОБОРУДОВАНИЯ № ${order.id}</h1>
        <p class="contract-number">Номер договора: <strong>${order.id}</strong></p>
        <p class="date">Дата составления: ${date}</p>

        <div class="section">
          <div class="section-title">1. СТОРОНЫ ДОГОВОРА</div>
          <p><strong>Арендодатель:</strong> ООО "Аренда Сервис", в лице сотрудника № ${order.employee_id}</p>
          <p><strong>Арендатор:</strong> ${client.full_name || '—'}</p>
          <p><strong>Паспорт:</strong> ${client.passport_number || '—'}</p>
          <p><strong>Телефон:</strong> ${client.phone || '—'}</p>
          <p><strong>Адрес:</strong> ${client.address || '—'}</p>
        </div>

        <div class="section">
          <div class="section-title">2. ПРЕДМЕТ ДОГОВОРА</div>
          <p>Арендодатель передаёт, а Арендатор принимает во временное пользование следующее оборудование:</p>
          <table>
            <tr>
              <th>Наименование</th>
              <th>Описание</th>
              <th>Срок аренды</th>
              <th>Цена за единицу</th>
            </tr>
            <tr>
              <td>${equipment.name || '—'}</td>
              <td>${equipment.description || '—'}</td>
              <td>${order.duration} ${order.unit}</td>
              <td>${order.unit === 'часы'
                ? (equipment.price_per_hour || 0) + ' ₽/час'
                : (equipment.price_per_day || 0) + ' ₽/сутки'}</td>
            </tr>
          </table>
        </div>

        <div class="section">
          <div class="section-title">3. СТОИМОСТЬ И ПОРЯДОК РАСЧЁТОВ</div>
          <p class="total">ИТОГО: ${order.cost} рублей</p>
          <p>Расчёт произведён по формуле: ${order.duration} × ${order.unit === 'часы' ? equipment.price_per_hour : equipment.price_per_day} ₽ = ${order.cost} ₽</p>
        </div>

        <div class="section">
          <div class="section-title">4. СРОК ДЕЙСТВИЯ ДОГОВОРА</div>
          <p>Договор вступает в силу с момента подписания и действует до момента возврата оборудования.</p>
        </div>

        <div class="signatures">
          <div>
            <p>Арендодатель:</p>
            <div class="signature-line">____________________</div>
          </div>
          <div>
            <p>Арендатор:</p>
            <div class="signature-line">____________________</div>
          </div>
        </div>
      </div>
    `;
  }

  function print(order) {
    const printArea = document.getElementById('print-area');
    printArea.innerHTML = generate(order);
    printArea.classList.remove('hidden');

    setTimeout(() => {
      window.print();
      printArea.classList.add('hidden');
      printArea.innerHTML = '';
    }, 100);
  }

  return { generate, print };
})();
