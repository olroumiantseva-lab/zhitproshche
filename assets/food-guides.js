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
