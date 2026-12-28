/* Only allowlisted guide choices. Never submit the form or change the service/API. */
(() => {
  'use strict';
  function prefill() {
    const recipient = new URLSearchParams(location.search).get('gift_for');
    const map = {mom:'Маме',husband:'Мужу',dad:'Папе',wife:'Жене'};
    if (!Object.hasOwn(map,recipient)) return;
    window.ZP_UI?.init();
    const person = document.querySelectorAll('#gift-person-choices button[data-value]');
    const occasion = document.querySelectorAll('#gift-occasion-choices button[data-value]');
    Array.from(person).find(button => button.dataset.value === map[recipient])?.click();
    Array.from(occasion).find(button => button.dataset.value === 'День рождения')?.click();
  }
  if (document.readyState !== 'complete') document.addEventListener('DOMContentLoaded', prefill, {once:true});
  else prefill();
})();
