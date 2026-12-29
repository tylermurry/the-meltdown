import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { createServer } from 'vite'

const server = await createServer({ server: { port: 5198 } })
await server.listen()
const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--enable-unsafe-swiftshader'],
})
try {
  const page = await browser.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.text().includes('Audio unavailable')) errors.push(m.text())
  })
  await page.addInitScript({ path: 'node_modules/iwer/build/iwer.js' })
  await page.addInitScript(() => {
    window.sounds = []
    const start = AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start = function (...args) {
      sounds.push(this)
      return start.apply(this, args)
    }
    window.panners = []
    const create = AudioContext.prototype.createPanner
    AudioContext.prototype.createPanner = function () {
      const p = create.call(this)
      panners.push(p)
      return p
    }
  })
  await page.goto(server.resolvedUrls.local[0])
  await page.click('#build')
  await page.waitForFunction(() =>
    sounds.some((s) => s.loop && s.context.state === 'running'),
  )
  const loop = await page.evaluate(
    () => sounds.find((s) => s.loop).buffer.duration,
  )
  console.log('Decoded soundtrack duration', loop)
  assert.ok(Math.abs(loop - 39.2) < 0.002)
  await page.click('#sound')
  await page.locator('#musicVolume').press('ArrowLeft')
  await page.click('#mute')
  await page.reload()
  await page.waitForSelector('#vr:enabled')
  assert.equal(await page.inputValue('#musicVolume'), '51')
  assert.equal(await page.textContent('#mute'), 'Unmute')
  await page.keyboard.press('m')
  await page.click('#fight')
  await page.click('#startMatch')
  await page.waitForFunction(() => sounds.some((s) => s.loop))
  await page.mouse.click(539, 368)
  await page.waitForFunction(() => panners.length >= 3)
  assert.ok(
    await page.evaluate(() => panners.every((p) => p.panningModel === 'HRTF')),
  )
  await page.waitForFunction(
    () => document.querySelector('#tally').dataset.throws === '1',
  )
  await page.evaluate(() => {
    window.rush = panners.at(-1)
  })
  await page.waitForFunction(() => rush.positionZ.value > 1.6, null, {
    timeout: 2000,
  })
  await page.click('#fight')
  await page.evaluate(() => {
    window.device = new IWER.XRDevice(IWER.metaQuest3)
    device.installRuntime({ forceInstall: true })
  })
  await page.click('#vr')
  await page.waitForFunction(
    () => device.activeSession?.inputSources.length >= 2,
  )
  await page.evaluate(() => {
    device.position.set(0.38, 1.55, 0)
    device.quaternion.set(0, Math.sin(0.3), 0, Math.cos(0.3))
  })
  await page.waitForFunction(
    () => {
      const l = sounds.find((s) => s.loop).context.listener
      return (
        Math.abs(l.positionX.value - 0.38) < 0.02 &&
        Math.abs(l.forwardX.value + Math.sin(0.6)) < 0.02
      )
    },
    null,
    { timeout: 4000 },
  )
  assert.equal(
    await page.evaluate(() => sounds.filter((s) => s.loop).length),
    1,
  )
  await page.evaluate(() =>
    device.controllers.right.updateButtonValue('thumbstick', 1),
  )
  await page.waitForFunction(
    () => document.querySelector('#mute').textContent === 'Unmute',
    null,
    { timeout: 2500 },
  )
  await page.evaluate(() =>
    device.controllers.right.updateButtonValue('thumbstick', 0),
  )
  await page.evaluate(() => device.activeSession.end())
  assert.deepEqual(errors, [])
  console.log(
    'Audio loop, mix persistence, spatial effects and tracked XR listener passed',
  )
} finally {
  await browser.close()
  await server.close()
}
