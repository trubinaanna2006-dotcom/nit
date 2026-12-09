import { expect, test } from '@playwright/test'

import { authDisplayName, emailA, emailB, mockSupabase, testPassword } from './mockSupabase.js'

let api
test.beforeEach(async ({ page }) => { api = await mockSupabase(page) })

const project = 'Носки для теста'
const list = page => page.getByRole('heading', { name: 'Мои проекты' })
const projectCard = (page, name = project) => page.getByRole('button', { name: new RegExp('^' + name) })

async function submitLogin(page, email = emailA) {
  await page.goto('./')
  await expect(page.locator('.nit-splash')).toHaveCount(0)
  await page.getByLabel('Email', { exact: true }).fill(email)
  await page.getByLabel('Пароль', { exact: true }).fill(testPassword)
  await page.getByRole('button', { name: 'Войти', exact: true }).click()
}

async function login(page, email = emailA) {
  await submitLogin(page, email)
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

const chocolate = 'rgb(73, 51, 43)'
const terracotta = 'rgb(185, 71, 50)'
const white = 'rgb(255, 255, 255)'
const muted = 'rgb(112, 93, 83)'
const destructive = 'rgb(166, 47, 50)'

async function expectIconColor(control, color) {
  const icon = control.locator('svg')
  await expect(icon).toBeVisible()
  await expect(icon).toHaveCSS('color', color)
  await expect(icon).toHaveAttribute('stroke', 'currentColor')
}

for (const viewport of [{ width: 1280, height: 900 }, { width: 390, height: 844 }, { width: 320, height: 740 }]) {
  test.describe(`Основной сценарий при ширине ${viewport.width}px`, () => {
    test.use({ viewport })

    test('сохраняет цвета и оформление интерактивных элементов', async ({ page }) => {
      const button = name => page.getByRole('button', { name, exact: true })
      await login(page)
      await createProject(page)
      await page.mouse.move(0, 0)

      const back = button('К списку проектов')
      const edit = button('Редактировать')
      await expect(back).toHaveCSS('color', chocolate)
      await expect(edit).toHaveCSS('color', chocolate)
      await expectIconColor(edit, chocolate)
      await expect(button('Убавить один ряд')).toBeDisabled()
      await expect(button('Убавить один ряд')).toHaveCSS('opacity', '0.5')
      await expect(button('Добавить один ряд')).toHaveCSS('background-color', terracotta)
      await expect(button('Добавить один ряд')).toHaveCSS('color', white)

      await edit.click()
      await page.mouse.move(0, 0)
      const editDialog = page.getByRole('dialog', { name: 'Редактировать проект' })
      await expect(editDialog.getByLabel('Название изделия (обязательно)')).toHaveCSS('color', chocolate)
      await expect(editDialog.getByLabel('Тип изделия')).toHaveCSS('color', chocolate)
      await expect(editDialog.locator('[data-slot="native-select-icon"]')).toHaveCSS('color', muted)
      await expect(button('Сохранить изменения')).toHaveCSS('color', white)
      await expect(button('Сохранить изменения')).toHaveCSS('background-color', terracotta)
      await expect(button('Отмена')).toHaveCSS('color', terracotta)
      await button('Отмена').click()

      const care = page.locator('.fiber-care > summary')
      await expect(care).toHaveCSS('color', chocolate)
      await expect(care.locator('.fiber-chevron')).toHaveCSS('color', chocolate)
      await care.click()
      await expect(woolRow(page).getByLabel('Волокно', { exact: true })).toHaveCSS('color', chocolate)
      await expect(woolRow(page).getByLabel('Доля, %')).toHaveCSS('color', chocolate)
      const addFiber = button('Добавить волокно')
      await expect(addFiber).toHaveCSS('color', terracotta)
      await expectIconColor(addFiber, terracotta)
      await addFiber.click()
      await expectIconColor(button('Удалить волокно 2'), terracotta)
      await expectIconColor(button('Удалить проект'), chocolate)

      await back.click()
      const remove = button(`Удалить проект «${project}»`)
      await expectIconColor(remove, muted)
      await remove.click()
      await page.mouse.move(0, 0)
      await expect(page.getByRole('dialog', { name: 'Удалить проект?' })).toBeVisible()
      await expect(button('Удалить')).toHaveCSS('background-color', destructive)
      await expect(button('Удалить')).toHaveCSS('color', white)
      await button('Отмена').click()

      const profile = button('Мой профиль')
      await expectIconColor(profile, chocolate)
      await profile.click()
      const profileDialog = page.getByRole('dialog', { name: 'Мой профиль' })
      await expect(profileDialog.getByLabel('Email', { exact: true })).toHaveCSS('color', chocolate)
      await expect(button('Сохранить')).toHaveCSS('color', white)
      await expect(button('Выйти')).toHaveCSS('color', terracotta)
      await button('Выйти').click()
      await page.mouse.move(0, 0)
      await expect(button('Забыли пароль?')).toHaveCSS('color', terracotta)
      await expect(button('Зарегистрироваться')).toHaveCSS('color', terracotta)
      await expect(page.getByLabel('Пароль', { exact: true })).toHaveCSS('color', chocolate)
      await expect(button('Войти')).toHaveCSS('color', white)
      await expect(button('Войти')).toHaveCSS('background-color', terracotta)
    })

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
      await expect(page.getByText('Изменения сохранены.')).toBeVisible()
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
  await page.goto('./')
  await page.getByLabel('Email', { exact: true }).fill(emailA)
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
  await expect(profile.getByLabel('Email', { exact: true })).toHaveValue(emailA)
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

test('создаёт отсутствующий профиль даже с именем из метаданных и обновляет его при повторном сохранении', async ({ page }) => {
  await login(page)
  const open = page.getByRole('button', { name: 'Мой профиль' })
  const profile = page.getByRole('dialog', { name: 'Мой профиль' })
  const name = profile.getByLabel('Отображаемое имя')
  const save = profile.getByRole('button', { name: 'Сохранить', exact: true })
  expect(api.profileName()).toBeUndefined()
  await open.click()
  await expect(name).toHaveValue(authDisplayName)
  await save.click()
  await expect(profile).toBeHidden()
  expect(api.profileName()).toBe(authDisplayName)

  await open.click()
  await name.fill('Новое имя профиля')
  await save.click()
  await expect(profile).toBeHidden()
  expect(api.requests.profileWrites.map(write => write.method)).toEqual(['POST', 'PATCH'])
  expect(api.requests.profileWrites[1].body).toEqual({ display_name: 'Новое имя профиля' })

  await open.click()
  await profile.getByRole('button', { name: 'Выйти' }).click()
  await expect(page.getByRole('heading', { name: 'Вход', exact: true })).toBeVisible()
  await login(page)
  await open.click()
  await expect(name).toHaveValue('Новое имя профиля')
})

for (const [response, label] of [['error', 'ошибке сервера'], ['empty', 'ответе без подтверждённой строки']]) {
  test(`оставляет профиль открытым при ${label} и позволяет повторить сохранение`, async ({ page }) => {
    await login(page)
    const profile = page.getByRole('dialog', { name: 'Мой профиль' })
    await page.getByRole('button', { name: 'Мой профиль' }).click()
    await profile.getByLabel('Отображаемое имя').fill('Имя для повторного сохранения')
    const save = profile.getByRole('button', { name: 'Сохранить', exact: true })
    api.profileWriteResponse(response)
    await save.click()
    await expect(profile.getByText('Не удалось сохранить имя.', { exact: false })).toBeVisible()
    await expect(profile.getByLabel('Отображаемое имя')).toHaveValue('Имя для повторного сохранения')
    expect(api.profileName()).toBeUndefined()
    api.profileWriteResponse(undefined)
    await save.click()
    await expect(profile).toBeHidden()
    expect(api.profileName()).toBe('Имя для повторного сохранения')
  })
}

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
  await expect(page.getByText('Изменения сохранены.')).toBeVisible()
})

test('регистрация запрашивает подтверждение электронной почты', async ({ page, baseURL }) => {
  await page.goto('./')
  await page.getByRole('button', { name: 'Зарегистрироваться' }).click()
  await page.getByLabel('Имя', { exact: true }).fill('Тестовое имя')
  await page.getByLabel('Email', { exact: true }).fill('signup@example.test')
  await page.getByLabel('Пароль', { exact: true }).fill(testPassword)
  await page.getByLabel('Повторите пароль').fill('другой')
  const submit = page.getByRole('button', { name: 'Зарегистрироваться', exact: true })
  await submit.click()
  await expect(page.getByRole('alert')).toHaveText('Пароли не совпадают.')
  await page.getByLabel('Повторите пароль').fill(testPassword)
  await submit.click()
  await expect(page.getByRole('status')).toContainText('подтвердить почту')
  expect(api.requests.registrations).toMatchObject([{
    body: { email: 'signup@example.test', data: { display_name: 'Тестовое имя' } },
    url: baseURL,
  }])
  await expect(list(page)).toHaveCount(0)
})

test('запрашивает письмо и показывает установку пароля только после события восстановления', async ({ page, baseURL }) => {
  await page.goto('./')
  await page.getByRole('button', { name: 'Забыли пароль?' }).click()
  await page.getByLabel('Email', { exact: true }).fill(emailA)
  await page.getByRole('button', { name: 'Отправить ссылку' }).click()
  await expect(page.getByRole('status')).toContainText('письмо со ссылкой')
  expect(api.requests.recoveries).toMatchObject([{
    body: { email: emailA }, url: new URL('?recovery=1', baseURL).href,
  }])
  await page.goto('./?recovery=1')
  await expect(page.getByText(/Ссылка восстановления недействительна/)).toBeVisible()
  await page.goto('./?recovery=1#' + api.recoveryHash())
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Новый пароль' })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Новый пароль' })).toBeVisible()
  await expect(list(page)).toHaveCount(0)
  await page.getByLabel('Новый пароль', { exact: true }).fill('new-synthetic-password')
  await page.getByLabel('Повторите пароль').fill('new-synthetic-password')
  await page.getByRole('button', { name: 'Сохранить пароль' }).click()
  await expect(list(page)).toBeVisible()
  expect(api.requests.passwords).toEqual(['new-synthetic-password'])
})

test('очищает проекты предыдущего аккаунта при смене пользователя', async ({ page }) => {
  await login(page)
  await createProject(page)
  const logout = async () => {
    await page.getByRole('button', { name: 'Мой профиль' }).click()
    await page.getByRole('button', { name: 'Выйти' }).click()
    await expect(page.getByRole('heading', { name: 'Вход', exact: true })).toBeVisible()
  }
  await logout()
  await login(page, emailB)
  await expect(page.getByRole('heading', { name: 'У вас пока нет проектов' })).toBeVisible()
  await expect(projectCard(page)).toHaveCount(0)
  await logout()
  await login(page)
  await expect(projectCard(page)).toBeVisible()
})

test('сохраняет последние значения после быстрой серии изменений и повторяет запись после сбоя', async ({ page }) => {
  await login(page)
  await createProject(page)
  const release = api.holdWrite()
  const plus = page.getByRole('button', { name: 'Добавить один ряд' })
  await plus.click()
  await plus.click()
  await plus.click()
  await expect(page.getByRole('status', { name: 'Провязано рядов' })).toHaveText('3')
  await expect(page.getByText('Сохраняем изменения…')).toBeVisible()
  api.failWrites(true)
  release()
  await expect(page.getByRole('alert')).toContainText('Изменения пока не сохранены')
  await expect(page.getByRole('status', { name: 'Провязано рядов' })).toHaveText('3')
  api.failWrites(false)
  await page.getByRole('button', { name: 'Повторить сохранение' }).click()
  await expect(page.getByText('Изменения сохранены.')).toBeVisible()
  await page.reload()
  await projectCard(page).click()
  await expect(page.getByRole('status', { name: 'Провязано рядов' })).toHaveText('3')
})

test('после отказа обновить истёкшую сессию снова требует вход', async ({ page }) => {
  await login(page)
  await createProject(page)
  api.expireSession()
  await page.evaluate(() => {
    const key = 'sb-nit-test-auth-token'
    const session = JSON.parse(localStorage.getItem(key))
    localStorage.setItem(key, JSON.stringify({ ...session, expires_at: 1 }))
  })
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Вход', exact: true })).toBeVisible()
  await expect(projectCard(page)).toHaveCount(0)
})

test('ошибка загрузки предлагает повтор и не подставляет старые локальные проекты', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('nit.projects', JSON.stringify([{ name: 'Старый локальный проект' }]))
  })
  api.failReads(true)
  await submitLogin(page)
  await expect(page.getByRole('alert')).toContainText('Не удалось загрузить проекты', { timeout: 15_000 })
  await expect(page.getByText('Старый локальный проект')).toHaveCount(0)
  api.failReads(false)
  await page.getByRole('button', { name: 'Повторить загрузку' }).click()
  await expect(page.getByRole('heading', { name: 'У вас пока нет проектов' })).toBeVisible()
  expect(await page.evaluate(() => localStorage.getItem('nit.projects'))).toContain('Старый локальный проект')
})
