import { makeSound } from './sound.js'
import './style.css'
import { makeFight } from './fight.js'
import { makeBuilder } from './builder.js'
import { ORIGIN_Z } from './fort.js'
import { World } from '@iwsdk/core'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { build } from './scene.js'
const $ = (s) => document.querySelector(s)
const note = $('#note')
async function start() {
  const world = await World.create($('#stage'), {
    xr: {
      offer: 'none',
      referenceSpace: { type: 'local-floor', required: true },
    },
    render: { stencil: true, fov: 42, near: 0.035, far: 60 },
  })
  const { scene, camera, renderer } = world
  const art = build(scene)
  const { outline } = art
  const controls = new OrbitControls(camera, renderer.domElement)
  controls.enablePan = false
  controls.minDistance = 1.25
  controls.maxDistance = 10
  controls.maxPolarAngle = Math.PI * 0.53
  const views = [
    'Front view',
    'Side view',
    'Back view',
    'Close-up',
    'Play distance',
  ]
  let view = 0,
    mode = 0
  function show(i) {
    view = (i + views.length) % views.length
    const d = Math.max(4.04, 6.48 / camera.aspect)
    const pose = [
      [0, 1.59, d],
      [-d - 1.15, 1.72, 1.83],
      [0, 1.7, -d - 1.15],
      [-1.27, 1.34, 1.82],
      [0, 1.65, 3.1],
    ][view]
    $('header').hidden = view !== 0
    camera.fov =
      view === 4
        ? Math.max(
            55,
            (2 * Math.atan(2.48 / (3.1 * camera.aspect)) * 180) / Math.PI,
          )
        : 42
    camera.updateProjectionMatrix()
    camera.position.set(...pose)
    controls.target.set(...(view === 3 ? [-0.89, 1.18, 0] : [0, 0.88, 0]))
    controls.update()
    $('#view').textContent = views[view]
  }
  const sound = makeSound()
  const builder = makeBuilder(world, sound)
  const combat = makeFight(world, builder, art, sound)
  const renderSky = scene.onBeforeRender
  scene.onBeforeRender = (...args) => {
    renderSky(...args)
    combat.desktopFrame()
    sound.listen(args[2])
  }
  const review = new URLSearchParams(location.search).has('review')
  let building = !review && new URLSearchParams(location.search).has('build')
  let fighting = !review && new URLSearchParams(location.search).has('fight')
  let xrFight = false,
    switchDown = false
  const fightButton = $('#fight')
  fightButton.disabled = false
  const buildButton = $('#build')
  buildButton.disabled = false
  const original = buildButton.innerHTML
  function restoreDesktop() {
    document.body.classList.toggle('building', building && !fighting)
    document.body.classList.toggle('fighting', fighting)
    fightButton.textContent = fighting
      ? 'End fight'
      : building ? 'Ready to fight' : 'Snowball fight'
    if (fighting) {
      controls.enabled = false
      buildButton.innerHTML = original
      builder.setMode('fight')
      combat.setMode('desktop')
      return
    }
    combat.setMode(null)
    buildButton.innerHTML = building ? '← Scene' : original
    controls.enabled = !building
    builder.setMode(building ? 'desktop' : null)
    if (!building) return show(view)
    camera.position.set(0, 2.05, 4.82)
    controls.target.set(0, 0.4, 1.64)
    camera.fov = Math.max(
      53,
      (2 * Math.atan(0.52 / camera.aspect) * 180) / Math.PI,
    )
    camera.updateProjectionMatrix()
    controls.update()
    camera.updateMatrixWorld()
  }
  fightButton.onclick = () => {
    const ready = building && !fighting
    fighting = !fighting
    building = false
    note.textContent = ''
    restoreDesktop()
    if (ready) combat.startMatch()
  }
  $('#prepare').onclick = buildButton.onclick = () => {
    if (combat.playing) return
    building = fighting || !building
    fighting = false
    $('header').hidden = false
    note.textContent = ''
    restoreDesktop()
  }
  restoreDesktop()
  addEventListener('resize', () => {
    if (!renderer.xr.isPresenting && !fighting) restoreDesktop()
  })
  $('#next').onclick = () => show(view + 1)
  $('#prev').onclick = () => show(view - 1)
  $('#view').onclick = () => show(view)
  const menu = $('section')
  function toggle(open) {
    menu.hidden = !open
    $('#ink').setAttribute('aria-expanded', open)
  }
  $('#ink').onclick = () => toggle(menu.hidden)
  document.addEventListener('click', (e) => {
    if (!e.target.closest('#ink')) toggle(false)
  })
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') toggle(false)
  })
  function style(i) {
    mode = i
    outline(i)
    $('#ink span').textContent = menu.children[i].textContent
  }
  Array.from(menu.children).forEach((b, i) => (b.onclick = () => style(i)))
  $('#full').onclick = () =>
    document.fullscreenElement
      ? document.exitFullscreen()
      : document.documentElement.requestFullscreen()
  note.textContent = ''
  let timer
  function notify(msg) {
    clearTimeout(timer)
    note.textContent = msg
    timer = setTimeout(() => (note.textContent = ''), 7000)
  }
  const vr = $('#vr')
  vr.disabled = false
  vr.onclick = () => {
    if (!navigator.xr)
      return notify(
        'Open this scene over HTTPS in Meta Quest Browser to enter VR.',
      )
    world.launchXR()
    const check = setInterval(() => {
      if (world.sessionRequestPending) return
      clearInterval(check)
      if (!renderer.xr.isPresenting)
        notify('VR unavailable. Check headset support and browser permissions.')
    }, 300)
  }
  let times = [],
    last = 0
  renderer.xr.addEventListener('sessionstart', () => {
    controls.enabled = false
    world.player.position.set(0, 0, ORIGIN_Z)
    times = []
    last = 0
    const session = renderer.xr.getSession()
    xrFight = !review && (fighting || !building)
    switchDown = false
    combat.setMode(xrFight ? 'xr' : null)
    builder.setMode(review ? null : xrFight ? 'fight' : 'xr')
    if (!review) return
    session.addEventListener('select', () => style((mode + 1) % 3))
    let index = 0
    const stations = [
      [0, 3.1, 0],
      [-3.5, 1.3, -1.215],
      [0, -4, Math.PI],
      [-0.91, 1.35, 0],
      [0, 4.6, 0],
    ]
    session.addEventListener('squeeze', () => {
      const [x, z, yaw] = stations[++index % stations.length]
      world.player.position.set(x, 0, z)
      world.player.rotation.y = yaw
    })
  })
  let muteDown = false
  world.onXRFrame((frame) => {
    const stick = Array.from(frame.session.inputSources).some(
      (s) => s.handedness === 'right' && s.gamepad?.buttons[3]?.pressed,
    )
    if (stick && !muteDown) sound.toggleMute()
    muteDown = stick
    if (!review) {
      const down = Array.from(frame.session.inputSources).some(
        (s) => s.gamepad?.buttons[4]?.pressed,
      )
      if (down && !switchDown && !combat.playing) {
        xrFight = !xrFight
        builder.setMode(xrFight ? 'fight' : 'xr')
        combat.setMode(xrFight ? 'xr' : null)
        if (xrFight) combat.startMatch()
      }
      switchDown = down
      if (xrFight) combat.xrFrame(frame)
      else builder.xrFrame(frame)
    }
    const now = performance.now()
    if (last) times.push(now - last)
    last = now
  })
  renderer.xr.addEventListener('sessionend', () => {
    world.player.position.set(0, 0, 0)
    world.player.rotation.y = 0
    controls.enabled = true
    builder.setMode(null)
    combat.setMode(null)
    fighting = false
    if (!review && builder.fort.blocks.length) building = true
    requestAnimationFrame(restoreDesktop)
    if (times.length) {
      times.sort((a, b) => a - b)
      const msg =
        'XR frame intervals · ' +
        times.length +
        ' samples · median ' +
        times[times.length >> 1].toFixed(1) +
        ' ms · p95 ' +
        times[Math.floor(times.length * 0.95)].toFixed(1) +
        ' ms'
      console.info(msg)
      notify(msg)
    }
  })
}
start().catch((e) => {
  console.error(e)
  note.textContent = 'Scene failed to load. Check WebGL and reload.'
})
