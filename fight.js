import * as T from 'three'
import { Match } from './match.js'
import { matchUI } from './match-ui.js'
import { makeCast } from './motion.js'
import { snowSplat } from './splat.js'
import { ORIGIN_Z, pulse } from './fort.js'
import {
  flight,
  lob,
  throwVelocity,
  contact,
  crossedTarget,
  radius,
  hitPause,
  rivalZ,
  throwTime,
} from './combat.js'

const V = T.Vector3,
  ink = 0x181923
const sphere = new T.SphereGeometry(1, 20, 14)
const shell = new T.MeshBasicMaterial({ color: ink, side: T.BackSide })
const ice = new T.MeshLambertMaterial({ color: 0xffffff, emissive: 0x646774 })
// Three short hatch marks follow the curve of the snow, like those on the fort.
const hatchGeometry = new T.BufferGeometry()
const marks = []
for (const x of [-0.61, -0.49, -0.37]) {
  for (let i = 0; i < 4; i++)
    for (const j of [i, i + 1]) {
      const u = x + j * 0.037,
        v = -0.47 + j * 0.058
      marks.push(u, v, Math.sqrt(1 - u * u - v * v) + 0.015)
    }
}
hatchGeometry.setAttribute('position', new T.Float32BufferAttribute(marks, 3))
const pen = new T.LineBasicMaterial({ color: ink })
function ball(size) {
  const group = new T.Group()
  const core = new T.Mesh(sphere, ice),
    edge = new T.Mesh(sphere, shell)
  core.scale.setScalar(size)
  edge.scale.setScalar(size * 1.08)
  group.add(core, edge)
  if (size === radius) {
    const scratches = new T.LineSegments(hatchGeometry, pen)
    scratches.scale.setScalar(size)
    group.add(scratches)
  }
  return group
}

// Draw the same comic lettering in the world for both eyes and on desktop.
function caption(text, accent = false) {
  const canvas = document.createElement('canvas')
  canvas.width = 768
  canvas.height = 160
  const ctx = canvas.getContext('2d')
  ctx.font = "80px 'Permanent Marker',sans-serif"
  ctx.lineJoin = 'round'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.lineWidth = 21
  ctx.strokeStyle = '#fffef6'
  ctx.strokeText(text, 384, 80, 720)
  ctx.fillStyle = accent ? '#ee4227' : '#181923'
  ctx.fillText(text, 384, 80, 720)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  const sprite = new T.Sprite(
    new T.SpriteMaterial({
      map,
      transparent: true,
      depthWrite: false,
      depthTest: false,
    }),
  )
  sprite.renderOrder = 10
  return sprite
}

export function makeFight(world, builder, art) {
  const { scene, camera, renderer } = world
  const canvas = renderer.domElement
  const { wall } = art
  const group = new T.Group()
  group.visible = false
  scene.add(group)
  const cast = makeCast(group, art, ball, rivalZ)
  const splat = snowSplat(group)
  const held = ball(radius),
    guide = new T.Group()
  const dotted = new T.MeshBasicMaterial({ color: 0x13678a })
  for (let i = 0; i < 10; i++) {
    const dot = new T.Mesh(sphere, dotted)
    dot.scale.setScalar(0.012 + i * 0.0018)
    guide.add(dot)
  }
  const speedLines = []
  for (let i = 0; i < 9; i++) {
    const a = (i * Math.PI * 2) / 9
    for (const r of [0.119, 0.14 + (i % 3) * 0.025])
      speedLines.push(Math.cos(a) * r, Math.sin(a) * r, -r * 0.64)
  }
  const burst = new T.BufferGeometry()
  burst.setAttribute('position', new T.Float32BufferAttribute(speedLines, 3))
  const streaks = new T.LineSegments(burst, pen)
  group.add(streaks)
  const warning = caption('Incoming!', true)
  warning.scale.set(1.72, 0.36, 1)
  warning.position.set(-0.9, 1.95, 0)
  const help = caption('Trigger low • B/Y restart • A/X build')
  help.scale.set(1.45, 0.3, 1)
  help.position.set(0, 1.08, 1.22)
  const match = new Match()
  const ui = matchUI(group, match, startMatch, restart, (count) => {
    cast.select(count)
    cast.update(0, 0, 3.2, 0, head)
  })
  let blueprint = []
  const labels = {
    opponent: 'Bullseye! +5',
    opponentBody: 'Hit! +1',
    playerBody: 'Hit!',
    player: 'Splat!',
    cover: 'Blocked!',
    wall: 'Smashed!',
    ground: 'Poof!',
    dodge: 'Dodged! +3',
    rivalDodge: 'Dodged!',
  }
  const pops = {}
  for (const [kind, text] of Object.entries(labels)) {
    pops[kind] = caption(text, kind === 'player')
    group.add(pops[kind])
  }
  group.add(held, guide, warning, help)
  const flakes = Array.from({ length: 36 }, () => {
    const mesh = ball(0.023)
    group.add(mesh)
    return { mesh, speed: new V(), life: 0 }
  })
  // A player and an opponent can be disarmed on the same frame.
  const drops = [ball(radius), ball(radius)]
  group.add(...drops)
  function drop(source, player) {
    const mesh = drops[player ? 0 : 1]
    source.updateWorldMatrix(true, false)
    source.matrixWorld.decompose(mesh.position, mesh.quaternion, mesh.scale)
    mesh.visible = true
    mesh.userData.speed = player
      ? new V(0, 0, -0.65)
      : new V(-0.42, 0, 0.62).applyQuaternion(mesh.quaternion)
  }
  const shots = []
  function createShot() {
    const mesh = ball(radius)
    const trail = Array.from({ length: 4 }, (_, i) => {
      const dot = new T.Mesh(
        sphere,
        new T.MeshBasicMaterial({
          color: 0x6faac6,
          transparent: true,
          opacity: 0.6 - i * 0.1,
          depthWrite: false,
        }),
      )
      dot.scale.setScalar(0.065 - i * 0.012)
      group.add(dot)
      return dot
    })
    group.add(mesh)
    const shot = { mesh, trail }
    shots.push(shot)
    return shot
  }
  const head = new V(0, 1.6, ORIGIN_Z),
    mouse = new T.Vector2()
  const ray = new T.Raycaster()
  const keys = new Set(),
    pressed = new Set()
  const samples = []
  const aimPoint = new V()
  const forward = new V()
  let pausedUntil = 0,
    now = 0,
    launchAt = 0,
    turn = 0,
    owner = null,
    mode = null,
    flakeIndex = 0
  let lastXR = 0,
    lastDesktop = 0,
    helpUntil = 0,
    scoopTime = 0
  const readout = document.querySelector('#tally')
  const controls = document.querySelector('#lesson')
  const lesson = 'Hold to scoop · Aim for faces · Release to throw'
  function counts() {
    const [score, rivals] = match.scores
    readout.textContent = `You  ${score}   /   Rivals  ${rivals}`
    if (match.phase === 'playing') ui.draw()
  }
  function clearHand() {
    owner = null
    held.visible = guide.visible = false
    samples.length = 0
    controls.textContent = lesson
  }
  function stop(shot) {
    shot.mesh.visible = false
    for (const dot of shot.trail) dot.visible = false
  }
  function setMode(next) {
    if (mode) builder.restore(blueprint)
    mode = next
    blueprint = builder.fort.blocks.map((block) => block.column)
    match.reset()
    resetScene()
  }
  function restart() {
    match.reset()
    builder.restore(blueprint)
    resetScene()
  }
  function startMatch() {
    if (!mode || match.phase === 'playing') return
    match.start()
    builder.restore(blueprint)
    resetScene()
  }
  function resetScene() {
    ui.show(mode)
    clearHand()
    keys.clear()
    pressed.clear()
    art.resetWall(mode ? rivalZ : 0)
    now = turn = lastDesktop = lastXR = 0
    pausedUntil = 0
    for (const mesh of drops) mesh.visible = false
    readout.dataset.throws = '0'
    readout.dataset.launched = '0'
    launchAt = 3.2
    helpUntil = 2.4
    held.scale.setScalar(mode === 'desktop' ? 0.61 : 1)
    readout.dataset.taken = '0'
    readout.dataset.blocks = '0'
    counts()
    head.set(0, 1.6, ORIGIN_Z)
    group.visible = !!mode
    art.still.visible = !mode
    splat.reset()
    if (mode) {
      cast.select(match.tuning.opponents)
      cast.update(0, 0, launchAt, 0, head)
    }
    if (renderer.xr.isPresenting) world.player.position.x = 0
    streaks.visible = false
    warning.visible = false
    help.visible = mode === 'xr' && match.phase === 'playing'
    for (const shot of shots) stop(shot)
    for (const pop of Object.values(pops)) pop.visible = false
    for (const flake of flakes) flake.mesh.visible = false
    if (mode === 'desktop') desktopCamera(0)
  }
  function shoot(start, velocity, incoming) {
    const shot = shots.find((s) => !s.mesh.visible) ?? createShot()
    if (!incoming)
      readout.dataset.launched = String(+readout.dataset.launched + 1)
    for (const dot of shot.trail) dot.visible = false
    Object.assign(shot, { start: start.clone(), velocity, incoming, age: 0 })
    shot.evaded = null
    shot.originalTargets = incoming
      ? []
      : cast.kids.map((kid) => ({
          kid,
          face: kid.face.clone(),
          body: kid.body.clone(),
        }))
    shot.mesh.position.copy(start)
    shot.mesh.visible = true
    shot.mesh.quaternion.copy(held.quaternion)
    return shot.mesh
  }
  function feedback(kind, point) {
    if (kind === 'player') readout.dataset.taken++
    if (kind === 'wall' || kind === 'cover') readout.dataset.blocks++
    match.record(kind)
    counts()
    if (kind === 'player') {
      if (owner !== null) drop(held, true)
      clearHand()
      pausedUntil = now + hitPause
      controls.textContent = 'Hit! Recovering…'
      splat.hit(now, mode === 'xr')
    }
    const pop = pops[kind]
    pop.visible = true
    pop.position.copy(point)
    if (kind === 'player' || kind === 'playerBody' || kind === 'dodge')
      pop.position.copy(head).add(new V(0, -0.24, -1.3))
    else pop.position.y += kind === 'opponent' ? 0.31 : 0.17
    pop.userData.start = now
    const w = Math.max(0.66, head.distanceTo(pop.position) * 0.32)
    pop.scale.set(w, w * 0.21, 1)
    if (kind === 'player') {
      pop.material.rotation = 0.14
      pop.scale.multiplyScalar(2.05)
    }
    if (kind !== 'dodge' && kind !== 'rivalDodge') scatter(point)
    if (kind === 'player' || kind === 'opponent') {
      for (const input of world.xrSession?.inputSources ?? [])
        pulse(input.gamepad)
    }
  }
  function scatter(point) {
    for (let i = 0; i < 12; i++) {
      const f = flakes[flakeIndex++ % flakes.length]
      f.mesh.visible = true
      f.mesh.position.copy(point)
      const spread = 0.32 + ((i * 7) % 11) * 0.085
      f.size = 0.42 + ((i * 3) % 7) * 0.12
      f.speed.set(
        Math.cos(i * 2.4) * spread,
        0.4 + Math.sin(i * 2.4) * spread,
        ((i % 5) - 2) * 0.26,
      )
      f.life = 0.39
    }
  }
  function step(dt) {
    if (now < pausedUntil && now + dt >= pausedUntil)
      controls.textContent = lesson
    now += dt
    help.visible =
      mode === 'xr' && now >= pausedUntil && now < helpUntil && !owner
    for (const dropped of drops) {
      if (!dropped.visible) continue
      const dropSpeed = dropped.userData.speed
      dropped.position.addScaledVector(dropSpeed, dt)
      dropped.position.y -= 4.9 * dt * dt
      dropSpeed.y -= 9.8 * dt
      dropped.rotateX(dt * 4)
      const floor = radius * dropped.scale.x
      if (dropped.position.y <= floor) {
        dropped.visible = false
        dropped.position.y = floor
        scatter(dropped.position)
      }
    }
    const tuning = match.tuning
    // Preserve the full scoop and wind-up even at the fastest cadence.
    const animationLeft = (launchAt - now) * Math.max(1, 3.2 / tuning.cadence)
    const thrower = cast.update(now, dt, animationLeft, turn, head)
    if (thrower.paused(now)) launchAt += dt
    const left = launchAt - now
    warning.visible = !thrower.paused(now) && left < 0.95 && left > 0
    warning.material.rotation = 0.06 * Math.sin(now * 20)
    warning.position.x = thrower.root.position.x
    warning.position.z = thrower.root.position.z
    warning.position.y = 1.96 * thrower.root.scale.y
    // Commit during the wind-up so a late sidestep can beat the throw.
    if (left > tuning.lock) aimPoint.copy(head)
    streaks.visible = false
    for (const s of shots) {
      if (match.phase === 'final') break
      if (!s.mesh.visible) continue
      s.age += dt
      const next = flight(s.start, s.velocity, s.age)
      const hit = contact(
        s.mesh.position,
        next,
        s.incoming,
        head,
        builder.fort,
        wall,
        cast.kids,
      )
      if (!s.incoming && !s.evaded && next.z < rivalZ + 1.5) {
        s.evaded = crossedTarget(
          s.mesh.position,
          hit?.point ?? next,
          s.originalTargets,
        )
      }
      // Wait until the ball clears the whole lineup. Actual hits and blocks
      // take priority, even if another rival moved out of the way first.
      if (
        s.evaded &&
        ((!hit && next.z < rivalZ - 1.5) || hit?.kind === 'ground')
      ) {
        feedback('rivalDodge', s.evaded.face.center)
        s.originalTargets = []
        s.evaded = null
      }
      if (hit) {
        if (hit.block) builder.destroy(hit.block)
        if (hit.kind === 'wall') art.breakWall(hit.target)
        if (hit.kind === 'opponent') {
          const lost = hit.target.hit(now)
          if (lost) {
            drop(lost, false)
            warning.visible = false
            launchAt = now + 3.2
          }
        }
        feedback(hit.kind, hit.point)
        stop(s)
      } else if (s.incoming && next.z > head.z + 0.32) {
        feedback('dodge', head)
        stop(s)
      } else if (s.age > 3 || next.length() > 12) stop(s)
      else {
        s.mesh.position.copy(next)
        if (s.incoming) {
          streaks.visible = s.age > 0.04
          streaks.scale.setScalar(T.MathUtils.smoothstep(s.age, 0.04, 0.16))
          streaks.position.copy(next)
          streaks.lookAt(head)
        }
        s.trail.forEach((dot, i) => {
          const t = s.age - (i + 1) * 0.032
          dot.visible = t > 0
          if (dot.visible) dot.position.copy(flight(s.start, s.velocity, t))
        })
      }
    }
    if (match.phase === 'final') {
      clearHand()
      keys.clear()
      for (const shot of shots) stop(shot)
      for (const pop of Object.values(pops)) pop.visible = false
      for (const f of flakes) f.mesh.visible = false
      for (const mesh of drops) mesh.visible = false
      help.visible = warning.visible = streaks.visible = false
      splat.reset()
      ui.show(mode)
      return
    }
    // Launch after integration so the first frame is exactly at the glove.
    if (now >= launchAt && !thrower.paused(now)) {
      const start = thrower.ball.getWorldPosition(new V())
      thrower.release()
      const goal = aimPoint.clone()
      goal.y = Math.max(0.15, goal.y - 0.045)
      goal.x += tuning.spread * Math.sin(2.4 * turn + 0.45)
      goal.y += tuning.spread * Math.cos(2.4 * turn + 0.45) * 0.6
      const projectile = shoot(start, lob(start, goal, tuning.flight), true)
      thrower.ball.getWorldQuaternion(projectile.quaternion)
      readout.dataset.throws = String(turn + 1)
      turn++
      launchAt = now + tuning.cadence
    }
    splat.step(now)
    for (const f of flakes)
      if (f.mesh.visible) {
        f.life -= dt
        f.speed.y -= 3.9 * dt
        f.mesh.position.addScaledVector(f.speed, dt)
        f.mesh.scale.setScalar(Math.max(0, (f.size * f.life) / 0.39))
        f.mesh.visible = f.life > 0 && f.mesh.position.y > 0
      }
    for (const pop of Object.values(pops))
      if (pop.visible) {
        const age = now - pop.userData.start
        pop.position.y += dt * 0.11
        pop.material.opacity = Math.min(1, (0.84 - age) * 4)
        pop.visible = age < 0.84
      }
  }

  function showPath(velocity) {
    guide.visible = true
    const duration = Math.min(
      1.3,
      (held.position.z - rivalZ) / Math.max(1, -velocity.z),
    )
    for (const [i, dot] of guide.children.entries()) {
      const p = flight(
        held.position,
        velocity,
        (duration * (i + 1)) / guide.children.length,
      )
      dot.position.copy(p)
      dot.visible = p.y > 0
    }
  }
  function desktopCamera(dt) {
    const right = keys.has('KeyD') || keys.has('ArrowRight'),
      left = keys.has('KeyA') || keys.has('ArrowLeft')
    head.x = T.MathUtils.clamp(
      head.x + (Number(right) - Number(left)) * dt * 1.72,
      -1.35,
      1.35,
    )
    head.y = T.MathUtils.damp(
      head.y,
      keys.has('Space') || keys.has('KeyS') || keys.has('ArrowDown')
        ? 0.83
        : 1.6,
      14,
      dt,
    )
    camera.position.copy(head)
    camera.fov = Math.max(
      60,
      Math.min(94, (2 * Math.atan(0.61 / camera.aspect) * 180) / Math.PI),
    )
    camera.updateProjectionMatrix()
    camera.lookAt(head.x * 0.7, 1.02, rivalZ)
    camera.updateMatrixWorld()
  }
  function desktopAim() {
    ray.setFromCamera(mouse, camera)
    const goal = ray.ray.at((rivalZ - head.z) / ray.ray.direction.z, new V())
    held.position.copy(head).add(new V(0.18, -0.21, -0.34))
    held.lookAt(head)
    held.position.y -=
      0.18 * (1 - T.MathUtils.smoothstep(now - scoopTime, 0, 0.17))
    const velocity = lob(held.position, goal, throwTime)
    showPath(velocity)
    return velocity
  }
  function mouseAim(e) {
    const r = canvas.getBoundingClientRect()
    mouse.set(
      (2 * (e.clientX - r.left)) / r.width - 1,
      1 - (2 * (e.clientY - r.top)) / r.height,
    )
  }
  canvas.addEventListener('pointerdown', (e) => {
    if (
      mode !== 'desktop' ||
      match.phase !== 'playing' ||
      e.button !== 0 ||
      owner !== null ||
      now < pausedUntil
    )
      return
    owner = e.pointerId
    scoopTime = now
    canvas.setPointerCapture(owner)
    mouseAim(e)
    held.visible = true
    controls.textContent = 'Release to throw'
    desktopAim()
  })
  function releaseMouse(e) {
    if (mode !== 'desktop' || owner !== e.pointerId) return
    mouseAim(e)
    const velocity = desktopAim()
    shoot(held.position, velocity, false)
    clearHand()
  }
  window.addEventListener(
    'pointermove',
    (e) => {
      if (mode !== 'desktop' || owner !== e.pointerId) return
      if (e.pointerType === 'mouse' && !(e.buttons & 1)) releaseMouse(e)
      else mouseAim(e)
    },
    true,
  )
  window.addEventListener('pointerup', releaseMouse, true)
  window.addEventListener('pointercancel', (e) => {
    if (mode === 'desktop' && owner === e.pointerId) clearHand()
  })
  window.addEventListener('keydown', (e) => {
    if (
      mode !== 'desktop' ||
      match.phase !== 'playing' ||
      ![
        'KeyA',
        'KeyD',
        'Space',
        'KeyS',
        'ArrowLeft',
        'ArrowRight',
        'ArrowDown',
      ].includes(e.code)
    )
      return
    e.preventDefault()
    keys.add(e.code)
  })
  window.addEventListener('keyup', (e) => keys.delete(e.code))
  window.addEventListener('blur', () => {
    keys.clear()
    clearHand()
  })
  function desktopFrame() {
    if (mode !== 'desktop' || match.phase !== 'playing') return
    const t = performance.now() / 1000
    const dt = lastDesktop ? Math.min(0.06, t - lastDesktop) : 0
    lastDesktop = t
    desktopCamera(now < pausedUntil ? 0 : dt)
    if (owner !== null) desktopAim()
    step(dt)
    // Desktop runs in onBeforeRender, after Three updates world matrices.
    group.updateMatrixWorld(true)
  }
  function xrFrame(frame) {
    const space = world.xrReferenceSpace
    const view = space && frame.getViewerPose(space)
    if (!view || frame.session.visibilityState !== 'visible') {
      clearHand()
      lastXR = 0
      return
    }
    const t = performance.now() / 1000
    const sources = Array.from(frame.session.inputSources)
    const dt = lastXR ? Math.min(0.06, t - lastXR) : 0
    head.copy(view.transform.position).add(world.player.position)
    if (ui.xrInput(sources, head)) {
      for (const source of sources)
        if (source.gamepad?.buttons[0]?.pressed) pressed.add(source)
      lastXR = 0
      return
    }
    const stick =
      sources.find((s) => s.handedness === 'left')?.gamepad?.axes[2] ?? 0
    if (now >= pausedUntil && Math.abs(stick) > 0.18)
      world.player.position.x = T.MathUtils.clamp(
        world.player.position.x + stick * dt * 1.2,
        -1.35,
        1.35,
      )
    head.copy(view.transform.position).add(world.player.position)
    if (owner && !sources.includes(owner)) clearHand()
    for (const source of pressed)
      if (!sources.includes(source)) pressed.delete(source)
    for (const source of sources) {
      if (!source.gripSpace || !source.gamepad || source.hand) continue
      const down = source.gamepad.buttons[0]?.pressed
      const started = down && !pressed.has(source)
      if (down) pressed.add(source)
      else pressed.delete(source)
      const pose = frame.getPose(source.gripSpace, space)
      // A brief tracking gap at release still has a valid last grip and aim.
      if (!pose && owner === source && !down) {
        shoot(
          held.position,
          throwVelocity(held.position, samples, forward),
          false,
        )
        clearHand()
      }
      if (!pose) continue
      const grip = new V()
        .copy(pose.transform.position)
        .add(world.player.position)
      if (started && !owner && now >= pausedUntil) {
        if (grip.y > Math.max(0.55, head.y * 0.66)) {
          helpUntil = now + 2
          continue
        }
        owner = source
        pulse(source.gamepad)
        held.visible = true
      }
      if (owner !== source) continue
      held.position.copy(grip).add(new V(0, 0.08, -0.085))
      held.lookAt(head)
      samples.push({ time: t, point: grip })
      while (samples.length > 1 && samples[0].time < t - 0.13) samples.shift()
      const aim = frame.getPose(source.targetRaySpace, space)
      forward
        .set(0, 0, -1)
        .applyQuaternion(
          new T.Quaternion().copy((aim ?? pose).transform.orientation),
        )
      const velocity = throwVelocity(held.position, samples, forward)
      if (!down) {
        shoot(held.position, velocity, false)
        pulse(source.gamepad)
        clearHand()
      } else showPath(velocity)
    }
    step(lastXR ? Math.min(0.06, t - lastXR) : 0)
    lastXR = t
  }
  return { setMode, desktopFrame, xrFrame }
}
