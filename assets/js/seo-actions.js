/* Guide examples and handoff: no API, network, automatic submission or payment. */
(() => {
  'use strict';
  function init() {
    document.querySelectorAll('form[data-seo-prefill]').forEach(form => {
      const field = form.querySelector('textarea');
      const status = form.querySelector('[data-seo-status]');
      const show = message => { status.textContent = message; status.hidden = false; };
      form.querySelector('[data-seo-example]')?.addEventListener('click', event => {
        if (field.value.trim()) { show('Поле уже заполнено. Чтобы вставить пример, сначала очистите его.'); return; }
        field.value = event.currentTarget.dataset.seoExample;
        status.hidden = true;
        field.focus();
      });
      form.addEventListener('submit', event => {
        event.preventDefault();
        const value = field.value.trim();
        if (!value) return;
        try {
          if (form.dataset.seoPrefill === 'food') {
            sessionStorage.setItem('zhitpro_food_prefill', value.slice(0, 1000));
            location.href = '/prigotovit/#food-form';
          } else if (form.dataset.seoPrefill === 'reply') {
            sessionStorage.setItem('zhitpro_answer_prefill', JSON.stringify({text: value.slice(0, 2000), expires: Date.now() + 120000}));
            location.href = '/otvetit/?tone=' + encodeURIComponent('Спокойно') + '#answer-form';
          }
        } catch {
          show('Не удалось перенести текст. Скопируйте его и откройте нужный инструмент через меню.');
        }
      });
    });
    document.querySelectorAll('[data-seo-copy]').forEach(button => {
      button.addEventListener('click', async () => {
        const target = document.getElementById(button.dataset.seoCopy);
        const status = button.parentElement.querySelector('[data-copy-status]');
        if (!target || !status) return;
        try {
          if (!navigator.clipboard?.writeText) throw new Error('clipboard_unavailable');
          await navigator.clipboard.writeText(target.textContent.trim());
          status.textContent = ' Скопировано.';
        } catch {
          const range = document.createRange();
          range.selectNodeContents(target);
          const selection = window.getSelection();
          selection?.removeAllRanges();
          selection?.addRange(range);
          status.textContent = ' Выделено. Скопируйте текст вручную.';
        }
      });
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, {once:true});
  else init();
})();
