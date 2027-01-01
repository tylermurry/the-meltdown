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
  const p = await browser.newPage({ viewport: { width: 1280, height: 800 } })
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  await p.addInitScript({ path: 'node_modules/iwer/build/iwer.js' })
  await p.goto(server.resolvedUrls.local[0])
  const phase = (name) =>
    p.waitForFunction(
      (n) => document.querySelector('#tally').dataset.phase === n,
      name,
      { timeout: 6500 },
    )
  const ready = async () => {
    await phase('playing')
    assert.equal(await p.textContent('#tally'), 'You  0   /   Rivals  0')
  }
  await p.click('#fight')
  await phase('setup')
  await p.click('#levels button:text("Hard")')
  await p.click('#prepare')
  for (const y of [490, 410, 350, 280, 205]) {
    await p.mouse.move(360, 710)
    await p.mouse.down()
    await p.mouse.move(640, y, { steps: 4 })
    await p.mouse.up()
  }
  assert.equal(await p.textContent('#count'), '5 packed')
  assert.equal(await p.textContent('#fight'), 'Ready to fight')
  await p.click('#fight')
  await ready()
  await p.mouse.click(640, 470)
  await p.waitForFunction(
    () => document.querySelector('#count').textContent === '4 packed',
  )
  await p.click('#restart')
  await phase('setup')
  assert.equal(await p.textContent('#count'), '5 packed')
  await p.click('#prepare')
  await p.click('#reset')
  await p.click('#build')
  await p.click('#fight')
  await p.click('#levels button:text("Easy")')
  await p.screenshot({ path: 'review/Match.png' })
  await p.click('#startMatch')
  await ready()
  await p.waitForTimeout(2050)
  for (let i = 0; i < 28; i++) {
    await p.mouse.click(539, 368)
    await p.waitForTimeout(90)
    if ((await p.getAttribute('#tally', 'data-phase')) === 'final') break
  }
  await phase('final')
  assert.equal(await p.textContent('#matchTitle'), 'You win!')
  await p.screenshot({ path: 'review/Results.png' })
  assert.match(await p.textContent('#summary'), /You  10[0-4]/)
  await p.click('#startMatch')
  await ready()
  await p.click('#fight')
  console.log('Desktop difficulty, fort reset, 100-point win and replay passed')
  await p.evaluate(() => {
    window.device = new IWER.XRDevice(IWER.metaQuest3)
    device.installRuntime({ forceInstall: true })
  })
  await p.click('#vr')
  await p.waitForFunction(() => device.activeSession?.inputSources.length >= 2)
  const press = async (id) => {
    for (const value of [1, 0]) {
      await p.evaluate(
        ([id, value]) => device.controllers.right.updateButtonValue(id, value),
        [id, value],
      )
      await p.waitForTimeout(110)
    }
  }
  await phase('setup')
  await press('b-button')
  assert.equal(await p.textContent('#levels [aria-pressed=true]'), 'Medium')
  await press('trigger')
  await ready()
  await press('b-button')
  await phase('setup')
  await press('b-button')
  assert.equal(await p.textContent('#levels [aria-pressed=true]'), 'Hard')
  await press('trigger')
  await ready()
  await p.waitForFunction(
    () => document.querySelector('#tally').dataset.phase === 'final',
    null,
    { timeout: 90000 },
  )
  assert.equal(await p.textContent('#matchTitle'), 'Rivals win!')
  assert.match(await p.textContent('#summary'), /100  Rivals/)
  await p.waitForTimeout(150)
  await p.screenshot({ path: 'review/VR-results.png' })
  await press('trigger')
  await ready()
  await p.evaluate(() => device.activeSession.end())
  assert.deepEqual(errors, [])
  console.log(
    'Emulated Quest difficulty, restart, rival win at 100 and replay passed',
  )
} finally {
  await browser.close()
  await server.close()
}
