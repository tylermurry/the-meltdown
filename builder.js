import * as T from 'three'
import {
  Fort,
  ORIGIN_Z,
  STEP,
  RISE,
  LEVELS,
  columns,
  canScoop,
  pulse,
} from './fort.js'
import { snowPieces } from './snow.js'

const ready = 'Drag from open snow to a slot or stack'
const hold = 'Move to a blue slot and release'
const floor = new T.Plane(new T.Vector3(0, 1, 0), 0)
const spawn = new T.Vector3(0, 1.65, ORIGIN_Z)

function instructions(scene) {
  const canvas = document.createElement('canvas')
  canvas.width = 1024
  canvas.height = 220
  const ctx = canvas.getContext('2d')
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  const sign = new T.Mesh(
    new T.PlaneGeometry(1.48, 0.318),
    new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false }),
  )
  scene.add(sign)
  sign.position.set(0, 1.88, 1.38)
  sign.visible = false
  const ready = 'Hold side grip near the ground to scoop'
  let expires = Infinity
  return {
    show(text = ready, duration = Infinity) {
      ctx.clearRect(0, 0, 1024, 220)
      ctx.beginPath()
      ctx.roundRect(7, 7, 1010, 206, 32)
      ctx.fillStyle = '#fffef5'
      ctx.fill()
      ctx.strokeStyle = '#171921'
      ctx.lineWidth = 8
      ctx.stroke()
      ctx.fillStyle = '#171921'
      ctx.textAlign = 'center'
      ctx.font = '48px "Permanent Marker", sans-serif'
      ctx.fillText('Build snow fort', 265, 85, 460)
      ctx.fillStyle = '#215a80'
      ctx.fillText('A / X to fight', 763, 85, 445)
      ctx.fillStyle = '#171921'
      ctx.font = 'bold 46px Kalam, sans-serif'
      ctx.fillText(text, 512, 165, 952)
      map.needsUpdate = true
      expires = performance.now() + duration
      sign.visible = true
    },
    tick() {
      if (performance.now() > expires) this.show()
    },
    hide() {
      sign.visible = false
    },
  }
}

export function makeBuilder(world, sound) {
  const { camera, renderer, scene } = world
  const canvas = renderer.domElement
  const fort = new Fort()
  const pieces = snowPieces(scene)
  const sign = instructions(scene)
  const hint = document.querySelector('#guide')
  const counter = document.querySelector('#count')
  let owner = null,
    target = null,
    lastSnap = null,
    live = false,
    desktop = false
  const removeButton = document.querySelector('#remove')
  let removing = false
  let aiming = null
  const triggers = new Set()
  function setRemoving(active) {
    removing = active
    removeButton.setAttribute('aria-pressed', String(active))
    removeButton.textContent = active ? 'Done' : 'Remove'
    pieces.highlight(-1)
    message(active ? 'Click a block to remove it' : ready)
  }
  removeButton.onclick = () => {
    if (owner === null) setRemoving(!removing)
  }
  function removeBlock(index, manual = true) {
    const block = fort.blocks[index]
    if (!fort.remove(index)) return
    if (manual) sound.play('crumble', block.center, 1.15, 0.7)
    pieces.clear()
    for (const block of fort.blocks) pieces.place(block)
    count()
  }
  const pressed = new Set()
  const pickup = new T.Vector3()
  const snapPointer = new T.Vector2()
  let mouseDrag = false
  let moved = false
  let edgeTimer = null
  function clearEdgeTimer() {
    clearTimeout(edgeTimer)
    edgeTimer = null
  }
  // Pointer events may run several times between frames. Keep the cell the
  // player actually saw until the next frame replaces or clears the preview.
  let displayedSnap = null
  scene.onAfterRender = () => {
    if (desktop && owner !== null)
      displayedSnap = lastSnap === null ? null : target
  }
  function message(text) {
    if (hint.textContent !== text) hint.textContent = text
  }
  function count() {
    counter.textContent = fort.blocks.length + ' packed'
    document.querySelector('#reset').disabled = !fort.blocks.length
    removeButton.disabled = !fort.blocks.length
    if (!fort.blocks.length && removing) setRemoving(false)
  }
  count()
  function cancel() {
    clearEdgeTimer()
    aiming = null
    pieces.highlight(-1)
    owner = target = lastSnap = displayedSnap = null
    mouseDrag = false
    pieces.held.visible = false
    pieces.preview(null)
    canvas.classList.remove('carrying')
    message(removing ? 'Click a block to remove it' : ready)
  }
  function grab(source, point) {
    if (
      owner !== null ||
      !canScoop(point) ||
      fort.blocks.some((b) => b.bounds.containsPoint(point))
    )
      return false
    sound.play('scoop', point)
    pickup.copy(point)
    moved = false
    owner = source
    pieces.held.visible = true
    canvas.classList.add('carrying')
    message(hold)
    return true
  }
  function aim(next, head, pad) {
    const valid = fort.valid(next, head)
    target = valid ? next : null
    pieces.preview(target)
    if (valid && lastSnap !== next.key) pulse(pad)
    lastSnap = valid ? next.key : null
    message(
      valid
        ? 'Release to pack snow'
        : next
          ? 'Stack full · Try another column'
          : hold,
    )
  }
  function pack(drop, head) {
    if (!fort.place(drop, head)) return false
    sound.play('pack', drop.center)
    sound.chime()
    pieces.place(drop)
    count()
    return true
  }
  function release(head, drop = target) {
    const placed = moved && pack(drop, head)
    if (placed && !live && !desktop) {
      if (fort.blocks.length === 1)
        sign.show('Hold trigger to aim. Release to remove.', 5500)
      else sign.show()
    }
    cancel()
    if (!placed && !live) {
      if (desktop) message('Drag fresh snow and release on blue')
      else sign.show('Scoop again and release on blue', 3500)
    }
  }
  function reset() {
    cancel()
    fort.clear()
    pieces.clear()
    count()
  }
  document.querySelector('#reset').onclick = reset

  // Mouse/touch uses the same pickup and final validity checks as XR.
  const raycaster = new T.Raycaster()
  function pointer(e) {
    const rect = canvas.getBoundingClientRect()
    const ndc = new T.Vector2(
      ((e.clientX - rect.left) / rect.width) * 2 - 1,
      1 - ((e.clientY - rect.top) / rect.height) * 2,
    )
    raycaster.setFromCamera(ndc, camera)
    return ndc
  }
  function move(e) {
    if (!desktop || owner !== e.pointerId) return
    const mouse = pointer(e)
    // Ignore a few pixels of hand wobble at the edge of a blue preview.
    const pointOnScreen = new T.Vector2(e.clientX, e.clientY)
    const drift = pointOnScreen.distanceTo(snapPointer)
    if (lastSnap !== null && drift < 8) {
      clearEdgeTimer()
      return
    }
    const ground = raycaster.ray.intersectPlane(floor, new T.Vector3())
    if (!moved && (!ground || ground.distanceTo(pickup) > 0.045)) moved = true
    let snap = null
    if (moved) {
      // The painted footprint and the visible top of a stack are both valid
      // drop surfaces. Test the actual camera ray before applying any padding.
      const hit = fort.firstHit(
        camera.position,
        ground ?? raycaster.ray.at(20, new T.Vector3()),
      )
      const point = hit?.point ?? ground
      const surface =
        hit?.block.column ??
        columns.findIndex(
          (c) =>
            point &&
            Math.abs(c.x - point.x) <= STEP / 2 &&
            Math.abs(c.z - point.z) <= STEP / 2,
        )
      if (
        surface >= 0 &&
        fort.heights[surface] < LEVELS &&
        (!hit || hit.block.level === fort.heights[surface] - 1)
      ) {
        snap = fort.next(surface)
      }
      // Also accept the space above the supporting block. A little extra
      // margin on the active preview keeps a small release wobble from losing it.
      let best = Infinity
      if (!snap)
        for (let i = 0; i < columns.length; i++) {
          const next = fort.next(i)
          if (next.level >= LEVELS) continue
          const projected = next.center.clone().project(camera)
          const scale =
            camera.projectionMatrix.elements[5] /
            -next.center.clone().applyMatrix4(camera.matrixWorldInverse).z
          const dx = ((projected.x - mouse.x) * camera.aspect) / scale
          const dy = (projected.y - mouse.y) / scale
          const margin = lastSnap === next.key ? 0.055 : 0.012
          const score = dx * dx + dy * dy
          if (
            Math.abs(dx) <= STEP / 2 + margin &&
            Math.abs(dy) <= RISE * 0.8 + margin &&
            score < best
          ) {
            best = score
            snap = next
          }
        }
    }
    const distance = snap
      ? snap.center.distanceTo(camera.position)
      : camera.position.distanceTo(spawn)
    raycaster.ray.at(distance * 0.78, pieces.held.position)
    pieces.held.position.x += 0.12
    pieces.held.rotation.set(-0.12, -0.47, 0.07)
    // A fast final move can travel arbitrarily far between paints. Keep
    // the blue square and its cell together briefly, regardless of speed.
    // A new slot replaces it immediately. Further misses do not extend it.
    if (!snap && lastSnap !== null) {
      edgeTimer ??= setTimeout(() => {
        edgeTimer = null
        aim(null, spawn)
      }, 150)
      return
    }
    clearEdgeTimer()
    snapPointer.copy(pointOnScreen)
    aim(snap, spawn)
  }
  canvas.addEventListener('contextmenu', (e) => {
    if (desktop) e.preventDefault()
  })
  canvas.addEventListener('pointerleave', () => pieces.highlight(-1))
  canvas.addEventListener('pointerdown', (e) => {
    if (!desktop || owner !== null || ![0, 2].includes(e.button)) return
    pointer(e)
    if (removing || e.button === 2) {
      removeBlock(pieces.pick(raycaster))
      return
    }
    const point = raycaster.ray.intersectPlane(floor, new T.Vector3())
    if (
      !point ||
      fort.firstHit(camera.position, point) ||
      !grab(e.pointerId, point)
    ) {
      message('Start on open snow in the foreground')
      return
    }
    mouseDrag = e.pointerType === 'mouse'
    canvas.setPointerCapture(e.pointerId)
    move(e)
  })
  function finishDrag() {
    // Commit the last rendered blue cell, even if another move has already
    // been queued for the next frame. Never re-aim from release coordinates.
    release(spawn, displayedSnap ?? (lastSnap !== null ? target : null))
  }
  // Capture can be lost before the physical release. Keep following the
  // original pointer at window level until release, cancellation or blur.
  window.addEventListener(
    'pointermove',
    (e) => {
      if (!desktop || owner !== e.pointerId) return
      if (mouseDrag && !(e.buttons & 1)) finishDrag()
      else move(e)
    },
    true,
  )
  canvas.addEventListener('pointermove', (e) => {
    if (desktop && removing) {
      pointer(e)
      pieces.highlight(pieces.pick(raycaster))
    }
  })
  window.addEventListener(
    'pointerup',
    (e) => {
      if (desktop && owner === e.pointerId) finishDrag()
    },
    true,
  )
  window.addEventListener(
    'mouseup',
    (e) => {
      if (desktop && mouseDrag && e.button === 0) finishDrag()
    },
    true,
  )
  window.addEventListener(
    'pointercancel',
    (e) => {
      if (desktop && owner === e.pointerId) cancel()
    },
    true,
  )
  window.addEventListener('blur', () => {
    if (desktop) cancel()
  })

  function xrFrame(frame, throwingHand = null) {
    if (!live) sign.tick()
    const space = world.xrReferenceSpace
    const session = frame.session
    const view = space && frame.getViewerPose(space)
    if (!view || session.visibilityState !== 'visible') {
      cancel()
      return
    }
    const head = new T.Vector3()
      .copy(view.transform.position)
      .add(world.player.position)
    let tracked = false
    let aimTracked = false
    for (const source of session.inputSources) {
      if (!source.gripSpace || !source.gamepad || source.hand) continue
      const trigger = !live && source.gamepad.buttons[0]?.pressed === true
      const startAim = trigger && !triggers.has(source)
      if (trigger) triggers.add(source)
      else triggers.delete(source)
      const down = source.gamepad.buttons[1]?.pressed === true
      const started = down && !pressed.has(source)
      if (down) pressed.add(source)
      else pressed.delete(source)
      const pose = frame.getPose(source.gripSpace, space)
      if (!pose) continue
      const grip = new T.Vector3()
        .copy(pose.transform.position)
        .add(world.player.position)
      // Use the controller pointing ray for removal, independent of grip reach.
      if (
        startAim &&
        !down &&
        !aiming &&
        owner === null &&
        fort.blocks.length
      ) {
        aiming = source
        sign.show('Release trigger to remove. Aim away to cancel.')
      }
      if (aiming === source) {
        const aimPose = frame.getPose(source.targetRaySpace, space)
        if (!aimPose) continue
        aimTracked = true
        raycaster.ray.origin
          .copy(aimPose.transform.position)
          .add(world.player.position)
        raycaster.ray.direction
          .set(0, 0, -1)
          .applyQuaternion(
            new T.Quaternion().copy(aimPose.transform.orientation),
          )
        const index = pieces.pick(raycaster)
        pieces.highlight(index)
        if (!trigger) {
          removeBlock(index)
          pieces.highlight(-1)
          sign.show()
          aiming = null
        }
        continue
      }
      if (started && owner === null && !aiming && source !== throwingHand) {
        const grabbed = grab(source, grip)
        if (!live)
          sign.show(
            grabbed
              ? 'Reach toward a slot. Release grip on blue.'
              : 'Lower a controller to open snow, then grip',
          )
      }
      if (owner !== source) continue
      tracked = true
      pieces.held.position.copy(grip)
      pieces.held.position.y += 0.105
      pieces.held.position.z -= 0.09
      pieces.held.quaternion.copy(pose.transform.orientation)
      // Amplify horizontal reach so the wall can be built from one spot.
      const x = head.x + (grip.x - head.x) * 1.55
      const z = head.z + (grip.z - head.z) * 1.72 - 0.13
      if (grip.distanceTo(pickup) > 0.045) moved = true
      // Horizontal reach selects the stack. Height comes from its support,
      // so a raised hand cannot preview a floating or occupied cell.
      if (!down && target) {
        release(head)
        continue
      }
      let candidate = null
      if (
        moved &&
        target &&
        lastSnap !== null &&
        Math.abs(target.center.x - x) < STEP / 2 + 0.04 &&
        Math.abs(target.center.z - z) < STEP / 2 + 0.04
      ) {
        candidate = target
      } else if (moved && grip.y >= -0.05) {
        const index = columns.findIndex(
          (c) => Math.abs(c.x - x) <= STEP / 2 && Math.abs(c.z - z) <= STEP / 2,
        )
        if (index >= 0) candidate = fort.next(index)
      }
      aim(candidate, head, source.gamepad)
      if (!down) release(head)
    }
    if ((!tracked && owner !== null) || (!aimTracked && aiming)) cancel()
    for (const source of triggers)
      if (!Array.from(session.inputSources).includes(source))
        triggers.delete(source)
    for (const source of pressed)
      if (!Array.from(session.inputSources).includes(source))
        pressed.delete(source)
  }
  function setMode(mode) {
    cancel()
    pressed.clear()
    triggers.clear()
    setRemoving(false)
    live = mode === 'live'
    desktop = mode === 'desktop'
    pieces.group.visible = !!mode
    pieces.marks.visible = mode !== 'fight'
    sign.hide()
    if (mode === 'xr') sign.show()
  }
  return {
    setMode,
    xrFrame,
    cancel,
    holding: (source) => source === owner,
    packFront(x, head) {
      const column = T.MathUtils.clamp(Math.round(x / STEP) + 2, 0, 4)
      return pack(fort.next(column), head) ? fort.heights[column] : 0
    },
    fort,
    restore(columns) {
      reset()
      for (const column of columns) {
        const block = fort.next(column)
        if (fort.place(block, spawn)) pieces.place(block)
      }
      count()
    },
    destroy(block) {
      removeBlock(fort.blocks.indexOf(block), false)
    },
  }
}
