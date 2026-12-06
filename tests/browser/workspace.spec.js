import { expect, test } from '@playwright/test'

const project = 'Носки для теста'
const list = page => page.getByRole('heading', { name: 'Мои проекты' })
const projectCard = (page, name = project) => page.getByRole('button', { name: new RegExp('^' + name) })

async function login(page) {
  await page.goto('/')
  await page.getByLabel('Email', { exact: true }).fill('demo@nit.local')
  await page.getByLabel('Пароль', { exact: true }).fill('demo123')
  await page.getByRole('button', { name: 'Войти', exact: true }).click()
  await expect(list(page)).toBeVisible()
}

async function createProject(page) {
  await page.getByRole('button', { name: 'Создать проект' }).click()
  const form = page.getByRole('dialog', { name: 'Создать проект' })
  await form.getByLabel('Название изделия (обязательно)').fill(project)
  await form.getByLabel('Тип изделия').selectOption({ label: 'Носки' })
  await form.getByLabel('Размер спиц, мм').fill('3,5')
  await form.getByRole('button', { name: 'Сохранить', exact: true }).click()
  await expect(page.getByRole('heading', { name: project, exact: true })).toBeVisible()
}

const measurements = [
  ['Количество петель', '21', '32'],
  ['Ширина образца, см', '7', '10'],
  ['Количество рядов', '28', '24'],
  ['Высота образца, см', '8', '8'],
]
const adviceHeadings = [
  'Как постирать образец',
  'Как высушить образец',
  'Как измерить плотность образца',
]
const woolRow = page => page.getByRole('group', { name: 'Волокно 1', exact: true })
const nylonRow = page => page.getByRole('group', { name: 'Волокно 2', exact: true })

async function expectCalculations(page) {
  for (const result of ['30,0 п.', '32,0 п.', '35,0 р.', '30,0 р.']) {
    await expect(page.getByText(result, { exact: true })).toBeVisible()
  }
  await expect(page.getByText('Плотность не совпадает по ширине и высоте')).toBeVisible()
  await expect(page.getByText(/изделие получится уже/)).toBeVisible()
  await expect(page.getByText(/изделие получится длиннее/)).toBeVisible()
  await expect(page.getByText(/Попробуйте спицы на 0,25–0,5 мм толще/)).toBeVisible()
}

for (const viewport of [{ width: 1280, height: 900 }, { width: 390, height: 844 }]) {
  test.describe(`Основной сценарий при ширине ${viewport.width}px`, () => {
    test.use({ viewport })

    test('сохраняет состав, образцы и прогресс после перезагрузки', async ({ page }) => {
      await login(page)
      await createProject(page)
      const openCare = page.getByText('Как провести ВТО моего образца?', { exact: true })
      await openCare.click()
      await woolRow(page).getByLabel('Волокно', { exact: true }).selectOption('wool')
      await woolRow(page).getByLabel('Доля, %').fill('75')
      await expect(page.getByRole('heading', { name: adviceHeadings[0] })).toHaveCount(0)
      await page.getByRole('button', { name: 'Добавить волокно' }).click()
      await nylonRow(page).getByLabel('Волокно', { exact: true }).selectOption('polyamide')
      await nylonRow(page).getByLabel('Доля, %').fill('25')
      for (const name of adviceHeadings) await expect(page.getByRole('heading', { name })).toBeVisible()
      await expect(page.getByText(/Опустите образец на 5–10 минут/)).toBeVisible()
      await expect(page.getByText(/свяжите|связать|этикетк|ярлык|ускоренн|быстрая сушка|кратко погрузите связанный образец/iu)).toHaveCount(0)

      for (const [label, author, mine] of measurements) {
        const inputs = page.getByLabel(label, { exact: true })
        await expect(inputs).toHaveCount(2)
        await inputs.nth(0).fill(author)
        await inputs.nth(1).fill(mine)
      }
      await expectCalculations(page)
      const goal = page.getByLabel('Целевое количество рядов')
      const count = page.getByRole('status', { name: 'Провязано рядов' })
      await expect(page.getByRole('button', { name: 'Убавить один ряд' })).toBeDisabled()
      await goal.fill('20')
      await page.getByRole('button', { name: 'Добавить один ряд' }).click()
      await expect(count).toHaveText('1 / 20')
      await page.getByRole('button', { name: 'К списку проектов' }).click()
      await expect(list(page)).toBeVisible()
      await expect(projectCard(page)).toContainText('Провязано рядов: 1 / 20')
      await expect(page.getByRole('progressbar', { name: `Прогресс проекта «${project}»` })).toHaveAttribute('aria-valuenow', '5')

      await page.reload()
      await expect(list(page)).toBeVisible()
      await projectCard(page).click()
      await expect(page.getByRole('heading', { name: project, exact: true })).toBeVisible()
      await expect(page.getByText('Носки · Спицы: 3,5 мм', { exact: true })).toBeVisible()
      await expect(goal).toHaveValue('20')
      await expect(count).toHaveText('1 / 20')
      await expectCalculations(page)
      for (const [label, author, mine] of measurements) {
        await expect(page.getByLabel(label, { exact: true }).nth(0)).toHaveValue(author)
        await expect(page.getByLabel(label, { exact: true }).nth(1)).toHaveValue(mine)
      }
      await openCare.click()
      await expect(woolRow(page).getByLabel('Волокно', { exact: true })).toHaveValue('wool')
      await expect(woolRow(page).getByLabel('Доля, %')).toHaveValue('75')
      await expect(nylonRow(page).getByLabel('Волокно', { exact: true })).toHaveValue('polyamide')
      await expect(nylonRow(page).getByLabel('Доля, %')).toHaveValue('25')
      for (const name of adviceHeadings) await expect(page.getByRole('heading', { name })).toBeVisible()
      const dimensions = await page.evaluate(() => ({
        viewport: window.innerWidth, scroll: document.documentElement.scrollWidth,
      }))
      expect(dimensions.viewport).toBe(viewport.width)
      expect(dimensions.scroll).toBeLessThanOrEqual(dimensions.viewport)
    })
  })
}

test('неверный пароль оставляет пользователя на экране входа', async ({ page }) => {
  await page.goto('/')
  await page.getByLabel('Email', { exact: true }).fill('demo@nit.local')
  await page.getByLabel('Пароль', { exact: true }).fill('wrong-password')
  await page.getByRole('button', { name: 'Войти', exact: true }).click()
  await expect(page.getByRole('alert')).toContainText('Неверный email или пароль')
  await expect(list(page)).toHaveCount(0)
})

test('форма проекта отклоняет пробельное название и нулевой размер спиц', async ({ page }) => {
  await login(page)
  await page.getByRole('button', { name: 'Создать проект' }).click()
  const form = page.getByRole('dialog', { name: 'Создать проект' })
  await form.getByLabel('Название изделия (обязательно)').fill('   ')
  await form.getByLabel('Размер спиц, мм').fill('0')
  await form.getByRole('button', { name: 'Сохранить', exact: true }).click()
  await expect(form.getByText('Введите название изделия.')).toBeVisible()
  await expect(form.getByText('Введите положительное число, например 3,5.')).toBeVisible()
  await form.getByRole('button', { name: 'Отмена' }).click()
  await expect(page.getByRole('heading', { name: 'У вас пока нет проектов' })).toBeVisible()
})

test('редактирует проект, сохраняет его при отмене и удаляет при подтверждении', async ({ page }) => {
  await login(page)
  await createProject(page)
  await page.getByRole('button', { name: 'Редактировать', exact: true }).click()
  const edit = page.getByRole('dialog', { name: 'Редактировать проект' })
  const updated = 'Обновлённые носки'
  await expect(edit.getByLabel('Название изделия (обязательно)')).toHaveValue(project)
  await edit.getByLabel('Название изделия (обязательно)').fill(updated)
  await edit.getByRole('button', { name: 'Сохранить изменения' }).click()
  await expect(page.getByRole('heading', { name: updated, exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'К списку проектов' }).click()

  const remove = page.getByRole('button', { name: `Удалить проект «${updated}»`, exact: true })
  const confirm = page.getByRole('dialog', { name: 'Удалить проект?' })
  await remove.click()
  await confirm.getByRole('button', { name: 'Отмена' }).click()
  await expect(projectCard(page, updated)).toBeVisible()
  await remove.click()
  await confirm.getByRole('button', { name: 'Удалить', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'У вас пока нет проектов' })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('heading', { name: 'У вас пока нет проектов' })).toBeVisible()
  await expect(projectCard(page, updated)).toHaveCount(0)
})

test('восстанавливает сессию и имя, а выход завершает сессию', async ({ page }) => {
  await login(page)
  const openProfile = page.getByRole('button', { name: 'Мой профиль' })
  const profile = page.getByRole('dialog', { name: 'Мой профиль' })
  await openProfile.click()
  await profile.getByLabel('Отображаемое имя').fill('Тестовый профиль')
  await profile.getByRole('button', { name: 'Сохранить', exact: true }).click()
  await expect(profile).toBeHidden()

  await page.reload()
  await expect(list(page)).toBeVisible()
  await openProfile.click()
  await expect(profile.getByLabel('Отображаемое имя')).toHaveValue('Тестовый профиль')
  await profile.getByRole('button', { name: 'Выйти' }).click()
  await expect(page.getByRole('heading', { name: 'Вход', exact: true })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('button', { name: 'Войти', exact: true })).toBeVisible()
  await expect(list(page)).toHaveCount(0)
})

test('ограничивает счётчик целью и сохраняет количество рядов при её изменении', async ({ page }) => {
  await login(page)
  await createProject(page)
  const goal = page.getByLabel('Целевое количество рядов')
  const count = page.getByRole('status', { name: 'Провязано рядов' })
  const increase = page.getByRole('button', { name: 'Добавить один ряд' })
  const decrease = page.getByRole('button', { name: 'Убавить один ряд' })
  const progress = page.getByRole('progressbar', { name: 'Прогресс по рядам' })
  await goal.fill('2')
  await increase.click()
  await increase.click()
  await expect(count).toHaveText('2 / 2')
  await expect(increase).toBeDisabled()
  await expect(progress).toHaveAttribute('aria-valuenow', '100')
  await expect(page.getByText('Все ряды провязаны!')).toBeVisible()
  await goal.fill('1')
  await expect(count).toHaveText('2 / 1')
  await expect(increase).toBeDisabled()
  await expect(page.getByText('План превышен на 1 ряд')).toBeVisible()
  await decrease.click()
  await expect(count).toHaveText('1 / 1')
  await goal.clear()
  await expect(progress).toHaveCount(0)
  await increase.click()
  await expect(count).toHaveText('2')
})
