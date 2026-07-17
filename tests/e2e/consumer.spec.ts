import { expect, test } from '@playwright/test'

test('customer receives a labelled KB answer and can open ticketing', async ({ page, isMobile }) => {
  await page.route('**/api/chat', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        answer: 'Your annual deductible is listed in Section 3 of your policy document.',
        source: 'kb',
        confidence: 1,
        citations: [],
        matchedKbIds: ['kb-deductible'],
        canEscalate: true,
        topic: 'Policy costs',
      }),
    })
  })

  await page.goto('/')
  await expect(page.getByRole('heading', { name: /Clear answers/i })).toBeVisible()
  if (isMobile) {
    await page.getByLabel('Insurance question').fill('What is my deductible?')
    await page.getByLabel('Send message').click()
  } else {
    await page.getByRole('button', { name: 'What is my deductible?' }).click()
  }
  await expect(page.getByText('Answered from KB')).toBeVisible()
  await expect(page.getByText('100% confidence')).toBeVisible()
  await page.getByRole('button', { name: /Create a support ticket/i }).click()
  await expect(page.getByRole('heading', { name: 'Tell us how we can help' })).toBeVisible()
})

test('mobile layout keeps chat composer available', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'Mobile project only')
  await page.goto('/')
  await expect(page.getByLabel('Insurance question')).toBeVisible()
  await expect(page.getByRole('main').getByText('Insurance Support', { exact: true })).toBeVisible()
})
