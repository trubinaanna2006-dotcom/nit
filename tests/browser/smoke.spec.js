import { expect, test } from '@playwright/test'

import { emailA, mockSupabase, testPassword } from './mockSupabase.js'

test('сборка загружает ресурсы и показывает экран входа', async ({ page, baseURL }) => {
  const pageErrors = []
  const assetErrors = []
  const loaded = new Set()
  const mainTypes = new Set(['script', 'stylesheet', 'font'])
  page.on('pageerror', error => pageErrors.push(error.message))
  page.on('requestfailed', request => {
    if (mainTypes.has(request.resourceType())) assetErrors.push(request.url())
  })
  page.on('response', response => {
    const type = response.request().resourceType()
    if (!mainTypes.has(type)) return
    if (response.ok() || response.status() === 304) loaded.add(type)
    else if (response.status() >= 400) assetErrors.push(response.url())
  })

  const isolated = !process.env.SMOKE_BASE_URL && process.env.SMOKE_LOCAL_DIST !== '1'
  if (isolated) await mockSupabase(page)
  const response = await page.goto(baseURL)
  expect(response?.ok()).toBe(true)
  await expect(page.locator('main .nit-brand .nit-brand-mark')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Вход', exact: true })).toBeVisible()
  await page.evaluate(() => document.fonts.ready.then(() => undefined))
  expect((await page.reload())?.ok()).toBe(true)
  await expect(page.getByLabel('Email', { exact: true })).toBeEditable()
  await expect(page.getByLabel('Пароль', { exact: true })).toBeEditable()
  await expect(page.getByRole('button', { name: 'Войти', exact: true })).toBeEnabled()
  if (isolated) {
    await page.getByLabel('Email', { exact: true }).fill(emailA)
    await page.getByLabel('Пароль', { exact: true }).fill(testPassword)
    await page.getByRole('button', { name: 'Войти', exact: true }).click()
    await expect(page.getByRole('heading', { name: 'Мои проекты' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Создать проект' })).toBeVisible()
  }
  await page.evaluate(() => document.fonts.ready.then(() => undefined))
  expect([...loaded]).toEqual(expect.arrayContaining(['script', 'stylesheet', 'font']))
  expect(assetErrors).toEqual([])
  expect(pageErrors).toEqual([])
})
