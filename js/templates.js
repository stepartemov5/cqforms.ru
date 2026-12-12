window.FormTemplates = (uid, opts) => [
  ['blank', 'Пустая форма', 'bx-file-blank', 'Чистый лист и один вопрос.', () => ({ title: '', questions: [{ id: uid('q'), type: 'text', title: '', required: false }] })],
  ['feedback', 'Обратная связь', 'bx-message-square-detail', 'Оценка, что получилось и что можно улучшить.', () => ({
    title: 'Обратная связь', description: 'Пара вопросов, займёт минуту.',
    questions: [
      { id: uid('q'), type: 'scale', title: 'Как впечатления?', required: true, min: 1, max: 5, min_label: 'Не понравилось', max_label: 'Очень понравилось' },
      { id: uid('q'), type: 'long', title: 'Что получилось хорошо?' },
      { id: uid('q'), type: 'long', title: 'Что можно улучшить?' }
    ] })],
  ['meetup', 'Запись на встречу', 'bx-calendar-check', 'Имя, формат участия и вопросы заранее.', () => ({
    title: 'Запись на встречу', description: 'Оставьте контакты, и место будет закреплено.', settings: { max_responses: 30 },
    questions: [
      { id: uid('q'), type: 'text', title: 'Как зовут', required: true },
      { id: uid('q'), type: 'email', title: 'Почта', required: true },
      { id: uid('q'), type: 'single', title: 'Формат участия', required: true, options: opts(['Приду лично', 'Подключусь онлайн']) },
      { id: uid('q'), type: 'long', title: 'Есть вопросы заранее?' }
    ] })],
  ['bug', 'Сообщение об ошибке', 'bx-error-circle', 'Описание ошибки и снимок экрана.', () => ({
    title: 'Сообщение об ошибке', description: 'Чем подробнее, тем быстрее получится исправить.',
    questions: [
      { id: uid('q'), type: 'long', title: 'Что случилось?', required: true },
      { id: uid('q'), type: 'select', title: 'Где это произошло', options: opts(['На сайте', 'В мобильной версии', 'В другом месте']) },
      { id: uid('q'), type: 'long', title: 'Что вы делали перед появлением ошибки?', description: 'Опишите действия, после которых появилась проблема.' },
      { id: uid('q'), type: 'file', title: 'Скриншот' },
      { id: uid('q'), type: 'email', title: 'Почта для ответа' }
    ] })],
  ['request', 'Заявка', 'bx-briefcase-alt-2', 'Имя, контакт и описание задачи.', () => ({
    title: 'Заявка', description: 'Опишите задачу, и с вами свяжутся.',
    questions: [
      { id: uid('q'), type: 'text', title: 'Как зовут', required: true },
      { id: uid('q'), type: 'phone', title: 'Телефон или почта для связи', required: true },
      { id: uid('q'), type: 'long', title: 'Что необходимо сделать?', required: true },
      { id: uid('q'), type: 'single', title: 'Когда удобно связаться', options: opts(['Утром', 'Днём', 'Вечером']) }
    ] })],
  ['vote', 'Голосование', 'bx-poll', 'Выбор из вариантов и свой вариант.', () => ({
    title: 'Голосование', description: 'Выберите один вариант.',
    questions: [
      { id: uid('q'), type: 'single', title: 'Чем заняться в выходные?', required: true, options: opts(['Кино', 'Прогулка', 'Настольные игры']), other: true }
    ] })]
];
