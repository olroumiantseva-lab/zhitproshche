document.querySelectorAll('[data-food-copy]').forEach((button) => {
  const block = document.getElementById(button.dataset.foodCopy);
  const status = button.parentElement.querySelector('[role="status"]');
  if (!block || !status) return;
  button.addEventListener('click', async () => {
    const groups = block.querySelectorAll('dt');
    const text = groups.length
      ? Array.from(groups, (heading) => heading.textContent.trim() + '\n' +
          heading.nextElementSibling.textContent.trim().split('; ').join('\n')).join('\n\n')
      : block.textContent.trim();
    try {
      await navigator.clipboard.writeText(text);
      status.textContent = 'Скопировано.';
    } catch {
      const selection = window.getSelection();
      if (selection) {
        const range = document.createRange();
        range.selectNodeContents(block);
        selection.removeAllRanges();
        selection.addRange(range);
      }
      status.textContent = 'Не удалось скопировать автоматически. Выделите текст и скопируйте вручную.';
    }
  });
});

(() => {
  const button = document.getElementById('weekly-add-shopping');
  const status = document.getElementById('weekly-shopping-status');
  if (!button || !status) return;
  const key = 'zhitpro_shopping_list_v1';
  const productKey = (name) => String(name || '').split(/\s+[—–-]\s+/u)[0]
    .trim().replace(/\s+/gu, ' ').toLocaleLowerCase('ru').replace(/ё/g, 'е');

  button.addEventListener('click', () => {
    try {
      const current = JSON.parse(localStorage.getItem(key) || '[]');
      if (!Array.isArray(current)) throw new Error('Unsupported list');
      const existing = new Set(current.map((item) => productKey(item?.product || item?.name)));
      const additions = [];
      for (const entry of document.querySelectorAll('#weekly-list-copy [data-shopping-product]')) {
        const {shoppingProduct: product, shoppingQuantity: quantity} = entry.dataset;
        const id = productKey(product);
        if (!id || existing.has(id)) continue;
        additions.push({name: product + ' — ' + quantity, product, done: false});
        existing.add(id);
      }
      if (!additions.length) {
        status.textContent = 'Продукты из меню уже есть в списке. Ничего не изменилось.';
        return;
      }
      localStorage.setItem(key, JSON.stringify([...current, ...additions]));
      status.textContent = 'Добавлено позиций: ' + additions.length + '. Ваши прежние покупки и отметки сохранены.';
      try {
        if (typeof window.ym === 'function') window.ym(113177540, 'reachGoal', 'weekly_menu_shopping_added');
      } catch (_) { /* Аналитика не влияет на перенос списка. */ }
    } catch (_) {
      status.textContent = 'Не удалось сохранить список в браузере. Воспользуйтесь кнопкой «Скопировать список с количествами».';
    }
  });
})();
