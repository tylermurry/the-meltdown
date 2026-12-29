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
  await page.goto(server.resolvedUrls.local[0])
  await page.waitForSelector('#vr:enabled', { timeout: 15000 })
  await page.evaluate(() => document.fonts.ready)
  await page.click('#fight')
  await page.click('#startMatch')
  await page.waitForTimeout(850)
  await page.screenshot({ path: 'review/Scoop.png' })
  await page.waitForTimeout(350)
  await page.mouse.click(544, 430)
  await page.waitForTimeout(870)
  assert.match(await page.textContent('#tally'), /^You  1   \/   Rivals  0$/)
  console.log('Desktop torso point passed')
  await page.mouse.move(539, 368)
  await page.mouse.down()
  await page.waitForTimeout(150)
  await page.screenshot({ path: 'review/Aim.png' })
  await page.mouse.up()
  await page.waitForTimeout(1060)
  await page.screenshot({ path: 'review/Hit.png' })
  await page.waitForTimeout(650)
  assert.equal(await page.getAttribute('#tally', 'data-throws'), '0')
  await page.waitForTimeout(3300)
  await page.screenshot({ path: 'review/Incoming.png' })
  const waitForScore = (you, rivals) =>
    page.waitForFunction(
      ([you, rivals]) =>
        document.querySelector('#tally').textContent ===
        `You  ${you}   /   Rivals  ${rivals}`,
      [you, rivals],
      { timeout: 6000 },
    )
  await waitForScore(6, 0)
  await page.mouse.down()
  assert.equal(await page.textContent('#lesson'), 'Release to throw')
  await page.waitForFunction(
    () => document.querySelector('#tally').dataset.taken === '1',
  )
  await waitForScore(6, 5)
  await page.mouse.up()
  await page.mouse.click(539, 368)
  assert.equal(await page.getAttribute('#tally', 'data-launched'), '2')
  assert.match(await page.textContent('#lesson'), /Recovering/)
  console.log('Desktop disarm and pause passed')
  await page.waitForTimeout(190)
  await page.screenshot({ path: 'review/Splat.png' })
  await page.waitForTimeout(680)
  await page.screenshot({ path: 'review/Melt.png' })
  await page.waitForFunction(
    () => document.querySelector('#tally').dataset.throws === '2',
  )
  await page.keyboard.down('Space')
  await waitForScore(9, 5)
  await page.keyboard.up('Space')
  await page.waitForFunction(
    () => document.querySelector('#tally').dataset.throws === '3',
  )
  await page.keyboard.down('KeyD')
  await page.waitForTimeout(380)
  await page.keyboard.up('KeyD')
  await waitForScore(12, 5)
  console.log('Desktop hits, duck and strafe passed')
  // Keep more than ten misses airborne, then release while moving.
  for (let i = 0; i < 12; i++) await page.mouse.click(990, 100)
  await page.mouse.down()
  await page.mouse.move(1020, 90, { steps: 3 })
  await page.mouse.up()
  assert.equal(await page.getAttribute('#tally', 'data-launched'), '15')
  console.log('Rapid off-target releases passed')
  await page.mouse.click(734, 451)
  await page.waitForFunction(
    () => document.querySelector('#tally').dataset.blocks === '1',
    null,
    { timeout: 2500 },
  )
  await page.screenshot({ path: 'review/Breach.png' })
  await page.click('#build')
  for (const x of [550, 640])
    for (const y of [490, 410, 350, 280, 205]) {
      await page.mouse.move(360, 710)
      await page.mouse.down()
      await page.mouse.move(x, y, { steps: 4 })
      await page.mouse.up()
    }
  assert.equal(await page.textContent('#count'), '10 packed')
  await page.click('#fight')
  await page.click('#startMatch')
  await page.mouse.click(465, 470)
  await page.waitForTimeout(195)
  await page.screenshot({ path: 'review/Cover.png' })
  const waitForBlocks = (n) =>
    page.waitForFunction(
      (n) => document.querySelector('#count').textContent === n + ' packed',
      n,
      { timeout: 6000 },
    )
  await waitForBlocks(9)
  // Crouch so the five-course wall covers the face.
  await page.keyboard.down('Space')
  await waitForBlocks(8)
  await waitForScore(0, 0)
  await page.keyboard.up('Space')
  assert.equal(await page.getAttribute('#tally', 'data-taken'), '0')
  console.log('Outgoing and incoming cover passed')
  await page.click('#build')
  await page.click('#reset')
  await page.evaluate(() => {
    window.device = new IWER.XRDevice(IWER.metaQuest3)
    device.installRuntime({ forceInstall: true })
  })
  await page.click('#vr')
  await page.waitForFunction(
    () => device.activeSession?.inputSources.length >= 2,
  )
  const button = async (id, value) => {
    await page.evaluate(
      ([id, value]) => device.controllers.right.updateButtonValue(id, value),
      [id, value],
    )
    await page.waitForTimeout(110)
  }
  const toggle = async () => {
    await button('a-button', 1)
    await button('a-button', 0)
  }
  await toggle()
  await button('trigger', 1)
  await button('trigger', 0)
  await page.evaluate(() =>
    device.controllers.right.position.set(-0.27, 0.65, -0.2),
  )
  await button('trigger', 1)
  await page.evaluate(() => {
    device.controllers.right.position.set(-0.27, 1.28, -0.39)
    device.controllers.right.quaternion.set(
      0,
      0.055,
      0,
      Math.sqrt(1 - 0.055 ** 2),
    )
  })
  await page.waitForTimeout(1580)
  await page.screenshot({ path: 'review/Emulated-throw.png' })
  await button('trigger', 0)
  await page.waitForTimeout(800)
  await waitForScore(5, 0)
  await page.waitForFunction(
    () => document.querySelector('#tally').dataset.throws === '1',
  )
  await page.evaluate(() => device.position.set(0.54, 1.6, 0))
  await waitForScore(8, 0)
  assert.equal(await page.getAttribute('#tally', 'data-taken'), '0')
  console.log('VR aimed throw and tracked dodge passed')
  await page.evaluate(async () => {
    const c = device.controllers.left
    c.position.set(-0.18, 0.55, -0.2)
    const frame = () =>
      new Promise((resolve) =>
        device.activeSession.requestAnimationFrame(() => resolve()),
      )
    c.updateButtonValue('trigger', 1)
    await frame()
    await frame()
    c.position.set(-0.16, 1.29, -0.18)
    for (let i = 0; i < 9; i++) await frame()
    for (let i = 1; i <= 5; i++) {
      c.position.set(-0.16 - 0.0046 * i, 1.29, -0.18 - 0.05 * i)
      await frame()
    }
    c.updateButtonValue('trigger', 0)
  })
  await waitForScore(13, 0)
  console.log('VR left-hand swing passed')
  await page.evaluate(() =>
    device.controllers.right.position.set(0.18, 0.6, -0.3),
  )
  await button('trigger', 1)
  await page.evaluate(() =>
    device.controllers.right.position.set(0.18, 1.25, -0.3),
  )
  await page.waitForFunction(
    () => document.querySelector('#tally').dataset.taken === '1',
    null,
    { timeout: 5500 },
  )
  await button('trigger', 0)
  await button('trigger', 1)
  await button('trigger', 0)
  assert.equal(await page.getAttribute('#tally', 'data-launched'), '2')
  await waitForScore(13, 5)
  console.log('VR disarm passed')
  await page.screenshot({ path: 'review/Emulated-splat.png' })
  await page.waitForFunction(
    () => document.querySelector('#tally').dataset.throws === '3',
  )
  await page.evaluate(() =>
    device.controllers.left.updateAxes('thumbstick', -1, 0),
  )
  await page.waitForTimeout(580)
  await page.evaluate(() =>
    device.controllers.left.updateAxes('thumbstick', 0, 0),
  )
  await waitForScore(16, 5)
  console.log('VR hit and thumbstick strafe passed')
  await page.evaluate(() => {
    const c = device.controllers.right
    c.position.set(0.22, 0.55, -0.2)
    c.quaternion.set(0, -0.6, 0, 0.8)
  })
  await button('trigger', 1)
  await button('trigger', 0)
  assert.equal(await page.getAttribute('#tally', 'data-launched'), '3')
  console.log('VR off-target release passed')
  await toggle()
  await page.evaluate(() => device.activeSession.end())
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  await server.close()
}
