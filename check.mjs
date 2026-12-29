import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { createServer } from 'vite'
const server = await createServer({ server: { port: 5199 } })
await server.listen()
const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--enable-unsafe-swiftshader'],
})
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } })
  const errors = []
  page.on('pageerror', (e) => {
    errors.push(e.message)
    console.error(e)
  })
  page.on('console', (m) => {
    if (m.type() === 'error') console.log(m.text().slice(0, 300))
  })
  await page.addInitScript({ path: 'node_modules/iwer/build/iwer.js' })
  await page.goto(server.resolvedUrls.local[0] + '?review')
  await page.waitForSelector('#vr:enabled', { timeout: 15000 })
  await page.evaluate(() => document.fonts.ready)
  for (let name of [
    'Front view',
    'Side view',
    'Back view',
    'Close-up',
    'Play distance',
  ]) {
    assert.equal(await page.textContent('#view'), name)
    await page.mouse.move(0, 0)
    await page.evaluate(
      () =>
        new Promise((r) =>
          requestAnimationFrame(() => requestAnimationFrame(r)),
        ),
    )
    await page.screenshot({ path: 'review/' + name.split(' ')[0] + '.png' })
    await page.click('#next')
  }
  for (let label of ['Line details', 'No outline', 'Ink outline']) {
    await page.click('#ink')
    await page.getByText(label, { exact: true }).last().click()
    assert.equal(await page.textContent('#ink span'), label)
  }
  await page.evaluate(() => {
    window.device = new IWER.XRDevice(IWER.metaQuest3)
    device.installRuntime({ forceInstall: true })
  })
  await page.click('#vr')
  await page.waitForFunction(() => device.activeSession != null, null, {
    timeout: 5000,
  })
  await page.waitForTimeout(1200)
  await page.screenshot({ path: 'review/Emulated-XR.png' })
  await page.evaluate(() => {
    const session = device.activeSession
    if (!session.inputSources.length) throw Error('Missing controllers')
    for (const name of ['select', 'squeeze'])
      session.dispatchEvent(new Event(name))
  })
  assert.equal(await page.textContent('#ink span'), 'Line details')
  await page.waitForTimeout(400)
  await page.screenshot({ path: 'review/Emulated-side-lines.png' })
  await page.evaluate(() => device.activeSession.end())
  await page.waitForFunction(
    () => document.querySelector('#note').textContent.includes('samples'),
    null,
    { timeout: 5000 },
  )
  console.log(await page.textContent('#note'))
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  await server.close()
}
