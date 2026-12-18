# Общие компоненты
Подключить CSS в порядке tokens → base → layout → components → responsive → pages; JS ui-components.js с defer. body class="zp-v2".

- Контейнер zp-container; секция zp-section; вертикальный стек zp-stack; сетки zp-grid / zp-grid-2; фото zp-card-media; hero zp-hero; карточка zp-card.
- Кнопки zp-button zp-button-primary, zp-button-secondary, zp-block; выбор zp-choice, группа zp-choices. Кнопки type=button для настройки и type=submit для основной формы.
- Поле zp-field с настоящей подписью label/for или aria-label; ошибки через aria-invalid и aria-describedby; группа через fieldset/legend.
- Статусы zp-status, zp-status-error, zp-status-neutral, zp-status-warning с role=status для динамических сообщений; результат hidden до готовности.
- Выбор: fieldset data-zp-group="single" или "multiple". Внутри button[data-value] с aria-pressed, data-default="true" у исходного выбора и input type=hidden name="...". Скрипт синхронизирует строку для single и JSON-массив для multiple. При подключении реальной формы преобразовать эти значения в существующий API-контракт; не менять контракт без проверки. Новые группы можно инициализировать window.ZP_UI.init(root). Событие zp:change всплывает с detail.value. Нативный клик поддерживает клавиатуру. Reset восстанавливает defaults.
- Счётчик: div data-zp-counter data-min="1" data-max="20" data-value="2", кнопки data-delta="-1"/"1", output и скрытый input name. Значение ограничено диапазоном, кнопки на границах отключены.
- Загрузка: label zp-upload с input type=file, подпись, разрешённые форматы. Компрессия, проверка и загрузка в API — отдельный этап. Не хранить фото/тексты в localStorage.
- Эталонный preview.js показывает демонстрационный статус, не отправляет реальные формы; кнопки платежей отключены. Не подключать его к production.
