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
  await page.addInitScript(() => {
    window.payouts = []
    // Identify each decoded sound by its asset, independent of its duration.
    const names = new WeakMap()
    const read = Response.prototype.arrayBuffer
    Response.prototype.arrayBuffer = async function () {
      const bytes = await read.call(this)
      names.set(bytes, this.url.split('/').pop())
      return bytes
    }
    const decode = AudioContext.prototype.decodeAudioData
    AudioContext.prototype.decodeAudioData = async function (bytes) {
      const buffer = await decode.call(this, bytes)
      names.set(buffer, names.get(bytes))
      return buffer
    }
    const start = AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start = function (...args) {
      const name = names.get(this.buffer)
      if (['prize.wav', 'dodge.wav', 'bullseye.wav'].includes(name))
        payouts.push(name)
      return start.apply(this, args)
    }
  })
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
  await page.waitForTimeout(3000)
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
  // Body, face, then a rival hit. Only the first two should pay out.
  assert.deepEqual(await page.evaluate(() => payouts), [
    'prize.wav',
    'bullseye.wav',
  ])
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
  assert.equal(await page.evaluate(() => payouts.at(-1)), 'dodge.wav')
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
  await page.click('#restart')
  await page.click('#prepare')
  for (const x of [550, 640])
    for (const y of [490, 410, 350, 280, 205]) {
      await page.mouse.move(360, 710)
      await page.mouse.down()
      await page.mouse.move(x, y, { steps: 4 })
      await page.mouse.up()
    }
  await page.click('#fight')
  assert.equal(await page.isVisible('#build'), false)
  assert.equal(await page.isVisible('#prepare'), false)
  await page.mouse.click(930, 530, { button: 'right' })
  assert.equal(await page.textContent('#count'), '10 packed')
  assert.equal(await page.getAttribute('#tally', 'data-phase'), 'playing')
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
  await page.click('#restart')
  await page.click('#prepare')
  await waitForBlocks(10)
  await page.click('#reset')
  await page.click('#build')
  await waitForBlocks(0)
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
  const tryBuilding = async () => {
    for (const [y, z, grip] of [[0.16, -0.39, 1], [0.38, -0.56, 1], [0.38, -0.56, 0]]) {
      await page.evaluate(([y, z, grip]) => {
        const c = device.controllers.left
        c.position.set(-0.09, y, z)
        c.updateButtonValue('squeeze', grip)
      }, [y, z, grip])
      await page.waitForTimeout(110)
    }
  }
  assert.equal(await page.getAttribute('#tally', 'data-phase'), 'setup')
  await toggle()
  await page.screenshot({ path: 'review/VR-builder.png' })
  await tryBuilding()
  await waitForBlocks(1)
  assert.equal(await page.getAttribute('#tally', 'data-throws'), '0')
  await toggle()
  assert.equal(await page.getAttribute('#tally', 'data-phase'), 'playing')
  await waitForBlocks(1)
  await page.evaluate(() =>
    device.controllers.right.position.set(0.34, 1, -0.39),
  )
  await button('trigger', 1)
  // Pressing at the former waist-high pickup and then reaching the pile must not grab.
  await page.evaluate(() => {
    device.quaternion.set(-Math.sin(0.59), 0, 0, Math.cos(0.59))
    device.controllers.right.position.set(0.09, 0.16, -0.39)
  })
  await button('trigger', 0)
  assert.equal(await page.getAttribute('#tally', 'data-launched'), '0')
  await page.screenshot({ path: 'review/VR-pickup.png' })
  await button('trigger', 1)
  await page.evaluate(() => {
    device.quaternion.set(0, 0, 0, 1)
    const c = device.controllers.right
    c.position.set(-0.24, 1.5, -0.14)
    // Point away from the target so only hand movement can make the hit.
    c.quaternion.set(0, -0.2, 0, Math.sqrt(0.96))
  })
  // The same grip motion must not stack a second block during battle.
  await tryBuilding()
  await waitForBlocks(1)
  await page.waitForTimeout(740)
  assert.equal(await page.getAttribute('#tally', 'data-launched'), '0')
  await page.screenshot({ path: 'review/Emulated-throw.png' })
  await page.evaluate(async () => {
    const c = device.controllers.right
    for (let i = 1; i <= 7; i++) {
      c.position.set(
        -0.24 - 0.0056 * i,
        1.55 - 0.001 * (7 - i) ** 2,
        -0.14 - 0.05 * i,
      )
      await new Promise((resolve) =>
        device.activeSession.requestAnimationFrame(resolve),
      )
    }
    c.updateButtonValue('trigger', 0)
  })
  await page.waitForTimeout(800)
  await waitForScore(5, 0)
  await page.waitForFunction(
    () => document.querySelector('#tally').dataset.throws === '1',
  )
  await page.evaluate(() => device.position.set(0.54, 1.6, 0))
  await waitForScore(8, 0)
  assert.deepEqual(await page.evaluate(() => payouts.slice(-2)), [
    'bullseye.wav',
    'dodge.wav',
  ])
  assert.equal(await page.getAttribute('#tally', 'data-taken'), '0')
  console.log('VR overhand throw and tracked dodge passed')
  await page.evaluate(async () => {
    const c = device.controllers.left
    c.position.set(-0.09, 0.16, -0.39)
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
    device.controllers.right.position.set(0.09, 0.16, -0.39),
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
    // The pile stayed centered while the player moved left about 0.7 m.
    c.position.set(0.6, 0.16, -0.39)
    c.quaternion.set(0, 0, 0, 1)
  })
  await button('trigger', 1)
  await button('trigger', 0)
  assert.equal(await page.getAttribute('#tally', 'data-launched'), '3')
  console.log('VR stationary release passed')
  await toggle()
  assert.equal(await page.getAttribute('#tally', 'data-phase'), 'playing')
  await waitForBlocks(1)
  await page.evaluate(() => device.activeSession.end())
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  await server.close()
}
