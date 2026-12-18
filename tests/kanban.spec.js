const { test, expect } = require('@playwright/test');

const statuses = ['todo', 'in-progress', 'done'];

test.beforeEach(async ({ page }) => {
  // Playwright создаёт отдельный контекст с чистым localStorage для каждого теста.
  await page.goto('/');
});

async function createCard(page, title, description = '', priority = 'medium') {
  await page.getByTestId('add-card-btn').click();
  await expect(page.getByTestId('card-dialog')).toBeVisible();
  await page.getByTestId('card-title-input').fill(title);
  await page.getByTestId('card-description-input').fill(description);
  await page.getByTestId('card-priority-input').selectOption(priority);
  await page.getByTestId('save-btn').click();
  await expect(page.getByTestId('card-dialog')).not.toBeVisible();
}

function cardsIn(page, status) {
  return page.getByTestId('cards-' + status).getByTestId('card');
}

async function checkCounts(page, todo, inProgress, done) {
  await expect(page.getByTestId('count-todo')).toHaveText(String(todo));
  await expect(page.getByTestId('count-in-progress')).toHaveText(String(inProgress));
  await expect(page.getByTestId('count-done')).toHaveText(String(done));
}

test('1. Страница отображает три колонки', async ({ page }) => {
  await expect(page.getByRole('heading', { name: 'Канбан-доска', exact: true })).toBeVisible();

  for (const status of statuses) {
    await expect(page.getByTestId('column-' + status)).toBeVisible();
  }
});

test('2. Пустая доска: счётчики 0, пустые состояния видны', async ({ page }) => {
  for (const status of statuses) {
    await expect(page.getByTestId('empty-' + status)).toBeVisible();
  }

  await checkCounts(page, 0, 0, 0);
  await expect(page.getByTestId('card')).toHaveCount(0);
});

test('3. Создание карточки с заголовком, описанием и приоритетом', async ({ page }) => {
  await createCard(page, 'Написать тесты', 'E2E', 'high');

  const cards = cardsIn(page, 'todo');
  await expect(cards).toHaveCount(1);
  await expect(cards.getByTestId('card-title')).toHaveText('Написать тесты');
  await expect(cards.getByTestId('card-description')).toHaveText('E2E');
  await expect(cards.getByTestId('card-priority')).toHaveText('Высокий');
  await checkCounts(page, 1, 0, 0);
});

test('4. Валидация: пустой заголовок не создаёт карточку', async ({ page }) => {
  await page.getByTestId('add-card-btn').click();
  await expect(page.getByTestId('card-dialog')).toBeVisible();
  await page.getByTestId('card-title-input').fill(' ');
  await page.getByTestId('card-description-input').fill('Описание');
  await page.getByTestId('save-btn').click();

  await expect(page.getByTestId('card-error')).toBeVisible();
  await expect(page.getByTestId('card-error')).toContainText('Заголовок обязателен');
  await expect(page.getByTestId('card')).toHaveCount(0);
  await expect(page.getByTestId('card-dialog')).toBeVisible();
});

test('5. Отмена не создаёт карточку', async ({ page }) => {
  await page.getByTestId('add-card-btn').click();
  await page.getByTestId('card-title-input').fill('Черновик');
  await page.getByTestId('cancel-btn').click();

  await expect(page.getByTestId('card-dialog')).not.toBeVisible();
  await expect(page.getByTestId('card')).toHaveCount(0);

  await page.getByTestId('add-card-btn').click();
  await expect(page.getByTestId('card-dialog')).toBeVisible();
  await expect(page.getByTestId('card-title-input')).toHaveValue('');
});

test('6. Редактирование карточки', async ({ page }) => {
  await createCard(page, 'Старый заголовок', '', 'low');
  await cardsIn(page, 'todo').getByTestId('edit-card').click();

  await expect(page.getByTestId('card-dialog')).toBeVisible();
  await expect(page.getByTestId('card-title-input')).toHaveValue('Старый заголовок');
  await expect(page.getByTestId('card-priority-input')).toHaveValue('low');
  await page.getByTestId('card-title-input').fill('Новый заголовок');
  await page.getByTestId('card-priority-input').selectOption('high');
  await page.getByTestId('save-btn').click();

  await expect(page.getByTestId('card-dialog')).not.toBeVisible();
  await expect(page.getByTestId('card-title')).toHaveText('Новый заголовок');
  await expect(page.getByTestId('card-priority')).toHaveText('Высокий');
  await expect(page.getByTestId('card')).toHaveCount(1);
});

test('7. Удаление карточки', async ({ page }) => {
  await createCard(page, 'Первая');
  await createCard(page, 'Вторая');
  const cards = cardsIn(page, 'todo');
  await expect(cards).toHaveCount(2);

  await cards.filter({ has: page.getByTestId('card-title').filter({ hasText: /^Первая$/ }) })
    .getByTestId('delete-card').click();

  await expect(cards).toHaveCount(1);
  await expect(cards.getByTestId('card-title')).toHaveText('Вторая');
  await expect(page.getByTestId('count-todo')).toHaveText('1');
});

test('8. Кнопка «Очистить всё»', async ({ page }) => {
  await createCard(page, 'Первая');
  await createCard(page, 'Вторая');
  await cardsIn(page, 'todo').filter({ hasText: 'Первая' }).getByTestId('move-next').click();
  await checkCounts(page, 1, 1, 0);

  await page.getByTestId('clear-all').click();
  await expect(page.getByTestId('card')).toHaveCount(0);
  await checkCounts(page, 0, 0, 0);

  for (const status of statuses) {
    await expect(page.getByTestId('empty-' + status)).toBeVisible();
  }
});

test('9. Кнопка «→» двигает карточку вперёд', async ({ page }) => {
  await createCard(page, 'Задача');
  await cardsIn(page, 'todo').getByTestId('move-next').click();

  await expect(cardsIn(page, 'todo')).toHaveCount(0);
  await expect(cardsIn(page, 'in-progress')).toHaveCount(1);
  await expect(cardsIn(page, 'in-progress').getByTestId('card-title')).toHaveText('Задача');
  await checkCounts(page, 0, 1, 0);
});

test('10. Кнопка «←» двигает карточку назад', async ({ page }) => {
  await createCard(page, 'Задача');
  await cardsIn(page, 'todo').getByTestId('move-next').click();
  await cardsIn(page, 'in-progress').getByTestId('move-next').click();
  await expect(cardsIn(page, 'done')).toHaveCount(1);

  await cardsIn(page, 'done').getByTestId('move-prev').click();
  await expect(cardsIn(page, 'done')).toHaveCount(0);
  await expect(cardsIn(page, 'in-progress')).toHaveCount(1);
  await expect(cardsIn(page, 'in-progress').getByTestId('card-title')).toHaveText('Задача');
  await checkCounts(page, 0, 1, 0);
});

test('11. На границах колонок кнопки перемещения скрыты', async ({ page }) => {
  await createCard(page, 'Задача');

  const todo = cardsIn(page, 'todo');
  await expect(todo.getByTestId('move-prev')).toHaveCount(0);
  await expect(todo.getByTestId('move-next')).toBeVisible();
  await todo.getByTestId('move-next').click();

  const progress = cardsIn(page, 'in-progress');
  await expect(progress.getByTestId('move-prev')).toBeVisible();
  await expect(progress.getByTestId('move-next')).toBeVisible();
  await progress.getByTestId('move-next').click();

  const done = cardsIn(page, 'done');
  await expect(done.getByTestId('move-next')).toHaveCount(0);
  await expect(done.getByTestId('move-prev')).toBeVisible();
});

test('12. Поиск по заголовку и описанию', async ({ page }) => {
  await createCard(page, 'Купить хлеб', 'Продукты');
  await createCard(page, 'Написать отчёт', 'Для работы');
  await createCard(page, 'Позвонить маме');

  const search = page.getByTestId('search');
  const cards = cardsIn(page, 'todo');
  await search.fill('хлеб');
  await expect(page.getByTestId('card')).toHaveCount(1);
  await expect(cards.getByTestId('card-title')).toHaveText('Купить хлеб');

  await search.clear();
  await search.fill('работы');
  await expect(page.getByTestId('card')).toHaveCount(1);
  await expect(cards.getByTestId('card-title')).toHaveText('Написать отчёт');

  await search.clear();
  await expect(page.getByTestId('card')).toHaveCount(3);
  await expect(cards.getByTestId('card-title')).toHaveText([
    'Купить хлеб', 'Написать отчёт', 'Позвонить маме'
  ]);
});

test('13. Фильтр по приоритету', async ({ page }) => {
  await createCard(page, 'Высокий приоритет', '', 'high');
  await createCard(page, 'Средний приоритет', '', 'medium');
  await createCard(page, 'Низкий приоритет', '', 'low');

  const filter = page.getByTestId('filter-priority');
  const cards = cardsIn(page, 'todo');
  await filter.selectOption('high');
  await expect(cards).toHaveCount(1);
  await expect(cards.getByTestId('card-priority')).toHaveText('Высокий');

  await filter.selectOption('');
  await expect(cards).toHaveCount(3);
  await expect(cards.getByTestId('card-priority')).toHaveText(['Высокий', 'Средний', 'Низкий']);
});
