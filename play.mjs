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
  await page.click('#build')
  const checkCount = async (n) =>
    assert.equal(await page.textContent('#count'), n + ' packed')
  async function drag(x, y, save = false) {
    await page.mouse.move(360, 710)
    await page.mouse.down()
    await page.mouse.move(x, y, { steps: 5 })
    if (save) await page.screenshot({ path: 'review/Preview.png' })
    await page.mouse.up()
  }
  // Pressing directly on a dashed slot must never pick up snow.
  await page.mouse.click(640, 520)
  await page.mouse.move(640, 520)
  await page.mouse.down()
  await page.mouse.move(730, 520)
  await page.mouse.up()
  await checkCount(0)
  await page.mouse.click(640, 475)
  await checkCount(0)
  await drag(80, 200)
  await checkCount(0)
  await drag(640, 490, true)
  await drag(640, 411)
  await drag(550, 490)
  await drag(730, 490)
  await drag(460, 490)
  await drag(820, 490)
  await drag(550, 411)
  await drag(730, 411)
  await checkCount(8)
  await drag(640, 352)
  for (const x of [445, 835]) await drag(x, 593)
  for (const x of [430, 850]) await drag(x, 668)
  await checkCount(13)
  await page.screenshot({ path: 'review/Build.png' })
  await page.click('#build')
  await page.click('#build')
  await checkCount(13)
  await page.click('#remove')
  await page.mouse.move(640, 430)
  await page.waitForTimeout(100)
  await page.screenshot({ path: 'review/Remove.png' })
  await page.mouse.click(640, 430)
  await checkCount(12)
  await page.click('#remove')
  await page.mouse.click(640, 430, { button: 'right' })
  await checkCount(11)
  await drag(640, 411)
  await checkCount(12)
  await page.click('#reset')
  await checkCount(0)
  // Release coordinates can differ from the visible preview, and a final
  // move can arrive in the same frame as the release.
  for (const finalMove of [false, true]) {
    await page.mouse.move(360, 710)
    await page.mouse.down()
    await page.mouse.move(640, 490)
    await page.waitForSelector('canvas.carrying')
    assert.equal(await page.textContent('#guide'), 'Release to pack snow')
    await page.evaluate(async (finalMove) => {
      await new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(resolve)),
      )
      const canvas = document.querySelector('#stage canvas')
      const params = {
        bubbles: true,
        pointerId: 1,
        pointerType: 'mouse',
        clientX: 730,
        clientY: 490,
      }
      if (finalMove)
        canvas.dispatchEvent(
          new PointerEvent('pointermove', { ...params, buttons: 1 }),
        )
      canvas.dispatchEvent(
        new PointerEvent('pointerup', { ...params, clientX: 80, clientY: 200 }),
      )
    }, finalMove)
    await page.mouse.up()
    await checkCount(1)
    // It must be the center block, even when the last move pointed elsewhere.
    await page.mouse.click(640, 490, { button: 'right' })
    await checkCount(0)
  }
  // A fast sweep can cross the snap boundary by more than 48px while the
  // player releases. Keep the last blue slot through that short overshoot.
  for (const loseCapture of [false, true]) {
    await page.mouse.move(360, 710)
    await page.mouse.down()
    await page.mouse.move(640, 490, { steps: 5 })
    await page.waitForTimeout(50)
    if (loseCapture)
      await page.evaluate(() =>
        document.querySelector('canvas.carrying').releasePointerCapture(1),
      )
    await page.mouse.move(640, 638)
    await page.waitForTimeout(40)
    assert.equal(await page.textContent('#guide'), 'Release to pack snow')
    await page.mouse.up()
    await checkCount(1)
    await page.mouse.click(640, 490, { button: 'right' })
    await checkCount(0)
  }
  // Once the blue preview visibly disappears, releasing must cancel.
  await page.mouse.move(360, 710)
  await page.mouse.down()
  await page.mouse.move(640, 490)
  const nextPaint = () =>
    page.evaluate(
      () =>
        new Promise((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(resolve)),
        ),
    )
  await nextPaint()
  await page.mouse.move(180, 580)
  await page.waitForFunction(
    () =>
      document.querySelector('#guide').textContent !== 'Release to pack snow',
    null,
    { timeout: 1000 },
  )
  await nextPaint()
  await page.mouse.up()
  await checkCount(0)
  // Cross the lower edge in continuous motion and release without pausing.
  for (const pause of [false, true]) {
    await page.mouse.move(360, 710)
    await page.mouse.down()
    await page.mouse.move(640, 480, { steps: 8 })
    await page.mouse.move(640, 585, { steps: 6 })
    if (pause) await page.waitForTimeout(240)
    await page.mouse.up()
    await checkCount(pause ? 0 : 1)
    if (!pause) await page.click('#reset')
  }
  // Near edge of the footprint, well below the old center-only drop region.
  await drag(640, 540)
  await checkCount(1)
  await drag(640, 485)
  await checkCount(2)
  await page.click('#reset')
  await page.mouse.move(360, 710)
  await page.mouse.down()
  await page.mouse.move(640, 543)
  assert.equal(await page.textContent('#guide'), 'Release to pack snow')
  await page.mouse.move(640, 549)
  await page.mouse.up()
  await checkCount(1)
  await page.click('#reset')
  await page.evaluate(() => {
    window.device = new IWER.XRDevice(IWER.metaQuest3)
    device.installRuntime({ forceInstall: true })
  })
  await page.click('#vr')
  await page.waitForFunction(
    () => device.activeSession?.inputSources.length >= 2,
    null,
    { timeout: 5000 },
  )
  await page.evaluate(() => {
    window.pulses = []
    for (const source of device.activeSession.inputSources) {
      const motor = source.gamepad.hapticActuators[0]
      const send = motor.pulse.bind(motor)
      motor.pulse = (a, b) => {
        pulses.push([source.handedness, a, b])
        return send(a, b)
      }
    }
    device.quaternion.set(-Math.sin(0.45), 0, 0, Math.cos(0.45))
  })
  const pose = async (x, y, z, v, hand = 'right') => {
    await page.evaluate(
      ([x, y, z, v, hand]) => {
        const c = device.controllers[hand]
        c.position.set(x, y, z)
        c.updateButtonValue('squeeze', v)
      },
      [x, y, z, v, hand],
    )
    await page.waitForTimeout(130)
  }
  await pose(0.15, 1, -0.2, 1)
  await pose(0.02, 0.18, -0.56, 0)
  await checkCount(0)
  await pose(0.18, 0.17, -0.21, 1)
  await pose(0.02, 0.53, -0.56, 1)
  // A high grip on an empty column should place its first layer.
  await pose(0.02, 0.53, -0.56, 0)
  await checkCount(1)
  await page.evaluate(() => document.querySelector('#reset').click())
  await pose(0.18, 0.17, -0.21, 1)
  await pose(0.02, 0.18, -0.56, 1)
  await pose(0.23, 0.18, -0.56, 1)
  await page.screenshot({ path: 'review/Emulated-build.png' })
  // A small rise past the layer boundary on release keeps the active snap.
  await pose(0.23, 0.36, -0.56, 0)
  await checkCount(1)
  await pose(-0.18, 0.17, -0.21, 1, 'left')
  await pose(0.23, 0.14, -0.56, 1, 'left')
  await pose(0.23, 0.45, -0.56, 0, 'left')
  await checkCount(2)
  assert.deepEqual(await page.evaluate(() => pulses), [
    ['right', 0.42, 38],
    ['right', 0.42, 38],
    ['right', 0.42, 38],
    ['left', 0.42, 38],
  ])
  const trigger = async (x, value) => {
    await page.evaluate(
      ([x, value]) => {
        const c = device.controllers.right
        c.position.set(x, 0.14, -0.26)
        c.quaternion.set(0, 0, 0, 1)
        c.updateButtonValue('trigger', value)
      },
      [x, value],
    )
    await page.waitForTimeout(175)
  }
  await trigger(0.36, 1)
  await trigger(-0.5, 0)
  await checkCount(2)
  await trigger(0.36, 1)
  await page.screenshot({ path: 'review/Emulated-remove.png' })
  await trigger(0.36, 0)
  await checkCount(1)
  await page.evaluate(() => device.activeSession.end())
  await checkCount(1)
  assert.deepEqual(errors, [])
  console.log('Desktop and XR building passed')
} finally {
  await browser.close()
  await server.close()
}
