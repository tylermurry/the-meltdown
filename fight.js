import * as T from 'three'
import { Match } from './match.js'
import { matchUI } from './match-ui.js'
import { makeCast } from './motion.js'
import { snowSplat } from './splat.js'
import { columns, LEVELS, ORIGIN_Z, pulse } from './fort.js'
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
  points,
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

// A single ground pile stays inside the fort, even while strafing.
function snowPile(parent) {
  const rack = new T.Group()
  rack.position.set(0, radius, ORIGIN_Z - 0.48)
  parent.add(rack)
  const balls = []
  const blue = ice.clone()
  blue.color.setHex(0x58cdf5)
  blue.emissive.setHex(0x174359)
  let taken = null
  const local = new V()
  for (const width of [3, 2]) {
    const y = (3 - width) * Math.SQRT2 * radius
    for (let x = 1 - width; x < width; x += 2)
      for (let z = 1 - width; z < width; z += 2) {
        const snow = ball(radius)
        snow.position.set(x * radius, y, z * radius)
        rack.add(snow)
        balls.push(snow)
      }
  }
  function refill() {
    if (taken) taken.visible = true
    taken = null
  }
  function reset() {
    refill()
    rack.visible = false
  }
  function frame() {
    rack.visible = true
    for (const snow of balls) snow.children[0].material = ice
  }
  function reach(hand, grab) {
    local.subVectors(hand, rack.position)
    let nearest = null
    let distance = (radius + 0.065) ** 2
    for (const snow of balls) {
      const d = local.distanceToSquared(snow.position)
      if (d < distance) {
        distance = d
        nearest = snow
      }
    }
    if (!nearest) return false
    if (grab) {
      taken = nearest
      taken.visible = false
    } else nearest.children[0].material = blue
    return true
  }
  return { frame, reach, refill, reset }
}

// Draw the same comic lettering in the world for both eyes and on desktop.
function drawPrize(ctx, text, value) {
  ctx.lineJoin = 'round'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font = "92px 'Permanent Marker',sans-serif"
  ctx.strokeStyle = '#fffef6'
  ctx.lineWidth = 23
  ctx.strokeText(text, 272, 146, 460)
  ctx.fillStyle = '#181923'
  ctx.fillText(text, 272, 146, 460)
  // Uneven rays and a double ink edge match the hand-drawn scene.
  function star(x, y, rays, inner, outer) {
    ctx.beginPath()
    for (let i = 0; i < 2 * rays; i++) {
      const a = (i * Math.PI) / rays
      const r = i % 2 ? inner : outer * (1 + 0.07 * Math.sin(i * 2))
      ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r)
    }
    ctx.closePath()
    ctx.strokeStyle = '#fffef6'
    ctx.lineWidth = 18
    ctx.stroke()
    ctx.strokeStyle = '#181923'
    ctx.lineWidth = 7
    ctx.stroke()
    ctx.fillStyle = '#ffd054'
    ctx.fill()
  }
  star(598, 136, 11, 86, 119)
  star(477, 48, 4, 9, 31)
  star(725, 211, 4, 8, 25)
  ctx.fillStyle = '#181923'
  ctx.font = "100px 'Permanent Marker',sans-serif"
  ctx.fillText('+' + value, 598, 137, 144)
}

function caption(text, accent = false, value = 0) {
  const canvas = document.createElement('canvas')
  canvas.width = 768
  canvas.height = value ? 276 : 160
  const ctx = canvas.getContext('2d')
  if (value) drawPrize(ctx, text, value)
  else {
    ctx.font = "80px 'Permanent Marker',sans-serif"
    ctx.lineJoin = 'round'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.lineWidth = 21
    ctx.strokeStyle = '#fffef6'
    ctx.strokeText(text, 384, 80, 720)
    ctx.fillStyle = accent ? '#ee4227' : '#181923'
    ctx.fillText(text, 384, 80, 720)
  }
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

export function makeFight(world, builder, art, sound) {
  const { scene, camera, renderer } = world
  const canvas = renderer.domElement
  const { wall } = art
  const group = new T.Group()
  group.visible = false
  scene.add(group)
  const cast = makeCast(group, art, ball, rivalZ)
  const splat = snowSplat(group)
  const pile = snowPile(group)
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
  const help = caption('Center pile • Grip low or trigger on blue')
  help.scale.set(1.45, 0.3, 1)
  help.position.set(0, 1.08, 1.22)
  const match = new Match()
  const ui = matchUI(group, match, startMatch, restart, sound, (count) => {
    cast.select(count)
    cast.update(0, 0, 3.2, 0, head)
  })
  let blueprint = []
  const labels = {
    opponent: 'Bullseye!',
    opponentBody: 'Hit!',
    playerBody: 'Hit!',
    player: 'Splat!',
    cover: 'Blocked!',
    wall: 'Smashed!',
    ground: 'Poof!',
    dodge: 'Dodged!',
    rivalDodge: 'Dodged!',
  }
  const rewards = {
    opponent: points.face,
    opponentBody: points.body,
    dodge: points.dodge,
  }
  const pops = {}
  for (const [kind, text] of Object.entries(labels)) {
    pops[kind] = caption(text, kind === 'player', rewards[kind])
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
  const lesson = 'Left drag to throw · Right-click to build'
  function counts() {
    const [score, rivals] = match.scores
    readout.textContent = `You  ${score}   /   Rivals  ${rivals}`
    if (match.phase === 'playing') ui.draw(now)
  }
  function clearHand() {
    pile.refill()
    owner = null
    held.visible = guide.visible = false
    samples.length = 0
    controls.textContent = lesson
  }
  function stop(shot) {
    shot.wind?.stop()
    shot.wind = null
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
    builder.setMode('fight')
    match.reset()
    builder.restore(blueprint)
    resetScene()
  }
  function startMatch() {
    if (!mode || match.phase === 'playing') return
    match.start()
    builder.setMode('live')
    builder.restore(blueprint)
    resetScene()
  }
  let scooping = null
  function resetScene() {
    scooping = null
    sound.combat(match.phase === 'playing')
    ui.show(mode)
    pile.reset()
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
    shot.justReleased = !incoming && mode === 'xr'
    shot.evaded = null
    shot.originalTargets = incoming
      ? []
      : cast.kids.map((kid) => ({
          kid,
          face: kid.face.clone(),
          body: kid.body.clone(),
        }))
    if (velocity.lengthSq() > 1) {
      sound.play('throw', start, incoming ? 0.9 : 1.1, incoming ? 1.65 : 0.8)
      // Align the rush of air with the ball reaching the listener.
      if (incoming)
        shot.wind = sound.play('fly', start, 0.5 / match.tuning.flight)
    }
    shot.mesh.position.copy(start)
    shot.mesh.visible = true
    shot.mesh.quaternion.copy(held.quaternion)
    return shot.mesh
  }
  function feedback(kind, point) {
    if (kind === 'player') readout.dataset.taken++
    if (kind === 'wall' || kind === 'cover') readout.dataset.blocks++
    if (kind === 'player' || kind === 'opponent') sound.play('splat', point)
    else if (kind === 'wall' || kind === 'cover') sound.play('crumble', point)
    else if (kind === 'ground') sound.play('pack', point, 0.85, 0.7)
    else if (kind === 'playerBody' || kind === 'opponentBody')
      sound.play('thud', point)
    const before = match.scores[0]
    match.record(kind)
    const earned = match.scores[0] - before
    if (earned) {
      sound.chime(kind, match.winner === 0)
      ui.reward(now)
    }
    counts()
    if (kind === 'player') {
      if (owner !== null) drop(held, true)
      clearHand()
      builder.cancel()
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
    pop.userData.earned = earned
    const w = Math.max(0.66, head.distanceTo(pop.position) * 0.32)
    pop.userData.width = w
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
        sound.play('pack', dropped.position, 0.85, 0.55)
        scatter(dropped.position)
      }
    }
    const tuning = match.tuning
    // Preserve the full scoop and wind-up even at the fastest cadence.
    const animationLeft = (launchAt - now) * Math.max(1, 3.2 / tuning.cadence)
    const thrower = cast.update(now, dt, animationLeft, turn, head)
    if (thrower.ball.visible && scooping !== thrower) {
      sound.play('scoop', thrower.ball.getWorldPosition(new V()), 0.92)
      scooping = thrower
    } else if (!thrower.ball.visible) scooping = null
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
      // VR release is sampled at the end of this interval.
      if (s.justReleased) s.justReleased = false
      else s.age += dt
      const next = flight(s.start, s.velocity, s.age)
      s.wind?.move(next)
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
        // Let the sound travel behind the head after the dodge is scored.
        const pass = s.wind
        s.wind = null
        pass?.pass(flight(s.start, s.velocity, s.age + 0.12))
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
      builder.setMode('fight')
      clearHand()
      pile.reset()
      keys.clear()
      for (const shot of shots) stop(shot)
      for (const pop of Object.values(pops)) pop.visible = false
      for (const f of flakes) f.mesh.visible = false
      for (const mesh of drops) mesh.visible = false
      help.visible = warning.visible = streaks.visible = false
      splat.reset()
      sound.combat(false)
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
    ui.draw(now)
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
        if (pop.userData.earned) {
          const { width, earned } = pop.userData
          const bounce = Math.exp(-age * 12) * Math.cos(age * 24)
          const size = width * (0.89 + earned * 0.046) * (1 - 0.8 * bounce)
          pop.scale.set(size, (size * 276) / 768, 1)
          pop.material.rotation = 0.08 - bounce * 0.24
          pop.position.y += dt * width * (0.06 + 0.38 * Math.exp(-age * 6))
        } else pop.position.y += dt * 0.11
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
  function buildFront(x = head.x) {
    if (now < pausedUntil) return
    const height = builder.packFront(x, head)
    if (owner === null)
      controls.textContent = height
        ? `Packed layer ${height} of ${LEVELS} · Right-click to build`
        : 'Stack full · Aim to either side'
  }
  canvas.addEventListener('contextmenu', (e) => {
    if (mode === 'desktop') e.preventDefault()
  })
  canvas.addEventListener('pointerdown', (e) => {
    if (mode === 'desktop' && match.phase === 'playing' && e.button === 2) {
      mouseAim(e)
      ray.setFromCamera(mouse, camera)
      const front = ray.ray.at(
        (columns[0].z - head.z) / ray.ray.direction.z,
        new V(),
      )
      buildFront(front.x)
      return
    }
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
    sound.play('scoop', held.position)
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
      e.target.closest('#audioControls') ||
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
      builder.cancel()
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
    pile.frame()
    if (now >= pausedUntil) builder.xrFrame(frame, owner)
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
      // A brief tracking gap at release still has a valid last hand position.
      if (!pose && owner === source && !down) {
        shoot(held.position, throwVelocity(held.position, samples, t), false)
        clearHand()
      }
      if (!pose) continue
      const wrist = new T.Quaternion().copy(pose.transform.orientation)
      // Track the palm in physical space so strafing doesn't steer the ball.
      const palm = new V(0, 0.08, -0.085)
        .applyQuaternion(wrist)
        .add(pose.transform.position)
      const hand = palm.clone().add(world.player.position)
      if (!owner && !builder.holding(source) && now >= pausedUntil) {
        const inReach = pile.reach(hand, started)
        if (!started) continue
        if (!inReach) {
          helpUntil = now + 2
          continue
        }
        sound.play('scoop', hand)
        owner = source
        pulse(source.gamepad)
        held.visible = true
      }
      if (owner !== source) continue
      held.position.copy(hand)
      held.quaternion.copy(wrist)
      samples.push({ time: t, point: palm })
      while (samples.length > 2 && samples[1].time < t - 0.1) samples.shift()
      const velocity = throwVelocity(held.position, samples, t)
      if (!down) {
        shoot(held.position, velocity, false)
        pulse(source.gamepad)
        clearHand()
      } else showPath(velocity)
    }
    step(lastXR ? Math.min(0.06, t - lastXR) : 0)
    lastXR = t
  }
  return {
    setMode,
    desktopFrame,
    xrFrame,
    buildFront,
    get playing() {
      return match.phase === 'playing'
    },
  }
}
