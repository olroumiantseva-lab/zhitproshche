(() => {
  const key = 'zhitpro_shopping_list_v1';
  const firstKey = 'zhitpro_shopping_first_checked_v1';
  const pantryKey = 'zhitpro_home_products_v1';
  const byId = (id) => document.getElementById(id);
  const form = byId('shopping-form');
  const input = byId('shopping-input');
  const list = byId('shopping-items');
  const empty = byId('shopping-empty');
  const status = byId('shopping-status');
  const count = byId('shopping-count');
  const normalize = (name) => String(name || '').split(/\s+[—–-]\s+/u)[0]
    .trim().replace(/\s+/gu, ' ').toLocaleLowerCase('ru').replace(/ё/g, 'е');

  function readList() {
    try {
      const current = JSON.parse(localStorage.getItem(key) || '[]');
      return Array.isArray(current) ? current.filter((item) => item?.name && typeof item.name === 'string') : [];
    } catch (_) { return []; }
  }

  let items = readList();
  function save(next) {
    try { localStorage.setItem(key, JSON.stringify(next)); }
    catch (_) { status.textContent = 'Не удалось сохранить список в браузере.'; return false; }
    items = next;
    render();
    return true;
  }

  function transferHome(names) {
    try {
      const pantry = JSON.parse(localStorage.getItem(pantryKey) || '[]');
      const merged = new Map([...(Array.isArray(pantry) ? pantry : []), ...names]
        .map((x) => String(x).trim()).filter(Boolean).map((x) => [x.toLocaleLowerCase('ru'), x]));
      localStorage.setItem(pantryKey, JSON.stringify([...merged.values()]));
      return true;
    } catch (_) {
      status.textContent = 'Не удалось сохранить продукты дома.';
      return false;
    }
  }

  function trackFirstCheck(hadChecked) {
    try {
      if (hadChecked || localStorage.getItem(firstKey)) return;
      localStorage.setItem(firstKey, '1');
      if (typeof window.ym === 'function') window.ym(113177540, 'reachGoal', 'shopping_first_item_checked');
    } catch (_) { /* Аналитика не влияет на отметки. */ }
  }

  function render() {
    list.replaceChildren();
    empty.hidden = items.length > 0;
    for (const id of ['shopping-to-home','shopping-copy','shopping-print','shopping-clear']) byId(id).disabled = items.length === 0;
    count.textContent = items.length ? 'Позиций: ' + items.length + ' · Отмечено: ' + items.filter((x) => x.done).length : '';
    items.forEach((item, index) => {
      const row = document.createElement('li');
      row.style.cssText = 'display:flex;align-items:center;gap:12px;background:#fff;border:1px solid #e4e2dc;border-radius:14px;padding:12px';
      const checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.checked = Boolean(item.done);
      checkbox.setAttribute('aria-label', 'Куплено: ' + item.name);
      checkbox.addEventListener('change', () => {
        status.textContent = '';
        const checked = checkbox.checked;
        const hadChecked = items.some((x) => x.done);
        if (!save(items.map((x, i) => i === index ? {...x, done: checked} : x))) {
          checkbox.checked = Boolean(item.done);
          return;
        }
        list.children[index]?.querySelector('input')?.focus({preventScroll: true});
        if (checked) {
          trackFirstCheck(hadChecked);
          transferHome([item.product || item.name]);
        }
      });
      const name = document.createElement('span');
      name.textContent = item.name;
      name.style.cssText = 'flex:1;min-width:0;overflow-wrap:anywhere;' + (item.done ? 'text-decoration:line-through;opacity:.55' : '');
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.textContent = 'Удалить';
      remove.className = 'secondary zp-button zp-button-secondary';
      remove.setAttribute('aria-label', 'Удалить: ' + item.name);
      remove.addEventListener('click', () => {
        status.textContent = '';
        save(items.filter((_, i) => i !== index));
      });
      row.append(checkbox, name, remove);
      list.append(row);
    });
  }

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const name = input.value.trim();
    if (!name) return;
    if (items.some((item) => normalize(item.product || item.name) === normalize(name))) {
      status.textContent = 'Этот продукт уже есть в списке.';
    } else {
      status.textContent = '';
      if (save([...items, {name, done: false}])) input.value = '';
    }
    input.focus();
  });
  byId('shopping-to-home').addEventListener('click', () => {
    if (!items.length) { status.textContent = 'Сначала добавьте продукты в список.'; return; }
    if (transferHome(items.map((item) => item.product || item.name)) && save(items.map((item) => ({...item, done: true})))) {
      location.href = '/prigotovit/';
    }
  });
  byId('shopping-clear').addEventListener('click', () => {
    if (items.length && window.confirm('Очистить весь список?') && save([])) {
      status.textContent = '';
      try { localStorage.removeItem(firstKey); } catch (_) {}
    }
  });
  byId('shopping-copy').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(items.map((item) => (item.done ? '✓ ' : '□ ') + item.name).join('\n'));
      status.textContent = 'Список скопирован.';
    } catch (_) {
      status.textContent = 'Не удалось скопировать. Выделите текст списка вручную.';
    }
  });
  byId('shopping-print').addEventListener('click', () => window.print());
  window.addEventListener('storage', (event) => {
    if (event.key === key || event.key === null) { items = readList(); render(); }
  });
  render();
})();
