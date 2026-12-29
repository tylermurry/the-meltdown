import * as T from 'three'
import { radius, faceRadius, hitPause } from './combat.js'

const V = T.Vector3,
  ease = T.MathUtils.smoothstep
const up = new V(0, 1, 0)
const cylinder = new T.CylinderGeometry(1, 1, 1, 10, 1, true)
const joint = new T.SphereGeometry(1, 12, 8)
const ink = new T.MeshBasicMaterial({ color: 0x191923 })
const white = new T.MeshBasicMaterial({ color: 0xfffefa })
const border = new T.MeshBasicMaterial({ color: 0x191923, side: T.BackSide })

// Two linked bones meet on the circle midway between their endpoints.
// The pole selects which way the knee or elbow bends.
function limb(parent, sleeve) {
  const group = new T.Group()
  parent.add(group)
  function piece(geometry) {
    const part = new T.Group()
    const core = new T.Mesh(geometry, sleeve ? white : ink)
    part.add(core)
    if (sleeve) {
      const edge = new T.Mesh(geometry, border)
      edge.scale.set(1.32, geometry === joint ? 1.32 : 1, 1.32)
      part.add(edge)
    }
    group.add(part)
    return part
  }
  const a = piece(cylinder),
    b = piece(cylinder),
    mid = piece(joint)
  const width = sleeve ? 0.033 : 0.031
  mid.scale.setScalar(width)
  const axis = new V()
  function bone(mesh, start, end) {
    axis.subVectors(end, start)
    mesh.position.lerpVectors(start, end, 0.5)
    mesh.scale.set(width, axis.length() + 0.005, width)
    mesh.quaternion.setFromUnitVectors(up, axis.normalize())
  }
  return (start, end, pole, length) => {
    axis.subVectors(end, start)
    const bend = Math.sqrt(
      Math.max(0, length * length - axis.lengthSq() * 0.25),
    )
    axis.normalize()
    pole.addScaledVector(axis, -pole.dot(axis)).normalize()
    mid.position.lerpVectors(start, end, 0.5).addScaledVector(pole, bend)
    bone(a, start, mid.position)
    bone(b, mid.position, end)
  }
}

// Wrist path in body space. Timings are relative to release at zero.
const path = [
  [-3.2, -0.29, 0.69, 0.11],
  [-2.9, -0.31, 0.58, 0.18],
  [-2.37, -0.355, 0.058, 0.53],
  [-2.2, -0.286, 0.075, 0.455],
  [-1.63, -0.08, 0.89, 0.38],
  [-1.28, -0.055, 1.015, 0.39],
  [-1.04, -0.096, 0.982, 0.39],
  [-0.66, -0.43, 1.17, 0.22],
  [-0.32, -0.456, 1.29, -0.12],
  [-0.19, -0.435, 1.4, -0.015],
  [-0.08, -0.345, 1.44, 0.25],
  [0, -0.155, 1.26, 0.501],
  [0.14, 0.091, 0.97, 0.42],
  [0.36, 0.015, 0.842, 0.32],
  [0.8, -0.29, 0.69, 0.11],
]
const curve = new T.CatmullRomCurve3(path.map(([, x, y, z]) => new V(x, y, z)))
function wrist(t) {
  const i = path.findIndex(([time]) => time > t)
  if (i <= 0) return curve.points[0].clone()
  const f = (t - path[i - 1][0]) / (path[i][0] - path[i - 1][0])
  return curve.getPoint((i - 1 + f) / (path.length - 1))
}
// A scalloped mound of snow, attached in the same local frame as the face.
function faceSnow(head, index) {
  const mount = new T.Group()
  if (index === 0) {
    mount.position.set(-0.087, 0.254, 0.026)
    mount.rotation.set(0, -0.49, 0.054, 'ZYX')
  } else {
    mount.position.y = 0.236
    mount.rotation.z = index === 1 ? -0.08 : 0.11
  }
  head.add(mount)
  const snow = new T.Group()
  mount.add(snow)
  const frost = new T.MeshLambertMaterial({
    color: 0xf6fcff,
    emissive: 0x727983,
  })
  function clump(geometry, x, y, z, width, height, depth) {
    const core = new T.Mesh(geometry, frost)
    core.scale.set(width, height, depth)
    core.position.set(x, y, z)
    const edge = new T.Mesh(geometry, border)
    edge.scale.setScalar(1.065)
    core.add(edge)
    snow.add(core)
  }
  const mound = new T.SphereGeometry(1, 64, 28)
  const points = mound.attributes.position
  for (let i = 0; i < points.count; i++) {
    const x = points.getX(i),
      y = points.getY(i)
    const a = Math.atan2(y, x)
    const r =
      1 +
      (x * x + y * y) *
        (0.15 * Math.sin(7 * a + index) + 0.08 * Math.cos(11 * a))
    points.setXYZ(i, x * r, y * r, points.getZ(i) - 0.47 * (x * x + y * y))
  }
  mound.computeVertexNormals()
  clump(mound, 0, 0, 0, 0.197, 0.151, 0.116)
  clump(joint, -0.085, -0.14, -0.025, 0.033, 0.082, 0.038)
  clump(joint, 0.044, -0.119, 0.012, 0.024, 0.062, 0.029)
  clump(joint, 0.218, 0.069, -0.064, 0.028, 0.027, 0.023)
  clump(joint, -0.19, 0.1, -0.058, 0.021, 0.022, 0.019)
  return (age) => {
    snow.visible = age < 1
    if (!snow.visible) return
    const melt = ease(age, 0.65, 1)
    const spread =
      0.68 + 0.42 * ease(age, 0, 0.08) - 0.1 * ease(age, 0.08, 0.19)
    snow.position.set(0, -0.012 - 0.16 * melt, index === 0 ? 0.258 : 0.234)
    snow.scale.setScalar(spread * (1 - melt))
  }
}

function makeActor(parent, actor, props, index, ball) {
  const { torso, head, height, waist, x, z } = actor
  const root = new T.Group()
  root.scale.setScalar(height)
  parent.add(root)
  root.add(torso, ball)
  torso.add(head)
  head.position.set(0, 1.115 - waist, 0)
  const shadow = new T.Mesh(
    new T.CircleGeometry(1, 24).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({ color: 0xc3d5df }),
  )
  shadow.scale.set(0.39, 1, 0.15)
  shadow.position.set(0.034, 0.005, 0.035)
  root.add(shadow)
  const sides = [-1, 1].map((s) => {
    const foot = props.shoe.clone(),
      hand = props.glove.clone()
    root.add(foot, hand)
    foot.rotation.y = s * 0.3
    return { s, foot, hand, arm: limb(root, true), leg: limb(root, false) }
  })
  // Match the outer face dimensions in scene.js, excluding hair and accessories.
  const fullRadius = index === 0 ? 0.224 : index === 1 ? 0.253 : faceRadius
  const face = new T.Sphere(new V(), fullRadius * height)
  const center = index === 0 ? new V(-0.087, 0.254, 0.026) : new V(0, 0.236, 0)
  const body = new T.Box3()
  const snow = faceSnow(head, index)
  let hitAt = -Infinity
  let clock = 0
  let releasedAt = -Infinity
  let poseTime, interrupted, recoverAt
  function hit(now) {
    hitAt = now
    snow(0)
    if (!ball.visible) return null
    ball.visible = false
    interrupted = poseTime
    recoverAt = clock
    return ball
  }
  function paused(now) {
    return now < hitAt + hitPause
  }
  function update(now, dt, left, viewer) {
    if (now === 0) {
      clock = 0
      hitAt = releasedAt = recoverAt = -Infinity
    }
    snow(now - hitAt)
    if (paused(now)) return
    clock += dt
    poseTime = left === null ? clock - releasedAt : Math.min(0, -left)
    pose(clock, poseTime, viewer)
  }
  function release() {
    releasedAt = clock
    ball.visible = false
  }
  let strideClock = 0,
    previousTime = 0
  function pose(time, t, viewer) {
    // Stagger the steps. Plant both feet to load up and throw.
    // Lower the empty glove from the interrupted pose into the next scoop.
    const recovery = ease(time - recoverAt, 0, 0.34)
    function weight(start, peak, endPeak, end) {
      const at = (t) => ease(t, start, peak) * (1 - ease(t, endPeak, end))
      return recovery === 1
        ? at(t)
        : T.MathUtils.lerp(at(interrupted), at(t), recovery)
    }
    const bend = weight(-3.06, -2.36, -2.23, -1.62)
    const prep = weight(-1.15, -0.32, -0.32, 0.09)
    const follow = weight(-0.21, 0.135, 0.135, 0.81)
    const active = t >= -3.2 && t < 0.8
    const phase = time * 1.55 + index * 2
    const side = index === 0 ? 0.2 : index === 1 ? 0.26 : 0.34
    // Transfer weight from one foot to the next. Freeze each step cycle
    // while the feet are planted for the scoop or the throw.
    const mobile = 1 - ease(t, -3.17, -2.97) * (1 - ease(t, 0.44, 0.81))
    if (time === 0) strideClock = 0
    strideClock += Math.max(0, time - previousTime) * mobile
    previousTime = time
    const cycle = strideClock * 1.18 + index * 0.33
    const strideAt = (n) => side * Math.sin(n * 1.09 + index * 2)
    const stepIndex = Math.floor(cycle)
    const progress = cycle - stepIndex
    const stride = T.MathUtils.lerp(
      strideAt(stepIndex),
      strideAt(stepIndex + 1),
      ease(progress, 0, 1),
    )
    const lean = active ? 0.05 * (follow - prep) : 0.02 * Math.cos(phase)
    root.position.set(x + stride + lean, 0, z)
    root.rotation.y =
      Math.atan2(viewer.x - root.position.x, Math.max(1.6, viewer.z - z)) * 0.75
    const bob =
      0.009 * Math.sin(phase * 2) -
      0.023 * mobile * Math.sin(progress * 2 * Math.PI) ** 2
    const low = waist - 0.286
    torso.position.set(
      0.033 * bend + 0.045 * follow,
      waist - 0.029 + bob - low * bend - 0.066 * prep - 0.081 * follow,
      -0.16 * bend - 0.04 * prep + 0.072 * follow,
    )
    const pitch =
      (index === 1 ? 1.16 : 1.0) * bend + 0.08 + 0.34 * follow - 0.12 * prep
    const yaw = -0.58 * prep + 0.64 * follow
    torso.rotation.set(
      pitch,
      yaw,
      0.068 * bend - 0.095 * follow + 0.025 * Math.cos(phase),
      'YXZ',
    )
    head.rotation.set(
      -pitch * 0.61 +
        0.34 * bend +
        0.23 * ease(t, -3.18, -2.74) * (1 - ease(t, -2.32, -1.81)),
      (index === 0 ? 0.6 : 0) - yaw * 0.84,
      0.04 * Math.sin(phase),
    )
    const handPos = wrist(t)
    if (recovery < 1) handPos.lerp(wrist(interrupted), 1 - recovery)
    if (!active) handPos.y += bob
    const pack = ease(t, -2.35, -2.09)
    ball.visible = t >= -2.37 && t <= 0
    // Pack a handful at ground contact, carry it between both gloves, then wind up.
    ball.position
      .copy(handPos)
      .add(new V(-0.024 + 0.115 * prep, 0.037 + 0.065 * pack, 0.056))
    ball.scale.setScalar((0.12 + 0.88 * pack) / height)
    const gather = weight(-2.79, -2.23, -1.05, -0.68)
    for (const { s, foot, hand, arm, leg } of sides) {
      // Alternating planted and travelling feet during the lateral shuffle.
      const lead = Math.sign(strideAt(stepIndex + 1) - strideAt(stepIndex))
      const f = ease(progress, s === lead ? 0 : 0.5, s === lead ? 0.5 : 1)
      const footX = T.MathUtils.lerp(
        stride,
        T.MathUtils.lerp(strideAt(stepIndex), strideAt(stepIndex + 1), f),
        mobile,
      )
      const lift = mobile * Math.sin(f * Math.PI)
      foot.position.set(
        s * 0.162 + (footX - stride - lean) / height,
        0.06 + 0.064 * lift,
        0.042 + 0.03 * lift,
      )
      const hip = new V(s * 0.099, 0, 0)
        .applyQuaternion(torso.quaternion)
        .add(torso.position)
      const ankle = foot.position.clone().add(new V(0, 0.023, -0.038))
      leg(hip, ankle, new V(s * 0.36, 0, 1), (waist - 0.079) / 2)
      const shoulder = new V(s * 0.115, 1.061 - waist, 0)
        .applyQuaternion(torso.quaternion)
        .add(torso.position)
      if (s < 0) {
        hand.position.copy(handPos)
        hand.rotation.set(
          0.6 + 1.7 * bend,
          -0.2,
          -0.3 - 0.95 * bend + 0.36 * prep - 1.32 * follow,
        )
      } else {
        hand.position.set(
          0.277 + 0.15 * prep,
          0.69 + bob + 0.36 * prep - 0.14 * follow,
          0.11 + 0.22 * prep - 0.24 * follow,
        )
        hand.position.lerp(new V(0.156, 0.12, 0.48), bend)
        hand.position.lerp(
          ball.position.clone().add(new V(0.13, 0.005, 0)),
          gather,
        )
        hand.rotation.set(1.4, 0.1, gather + 0.4)
      }
      arm(shoulder, hand.position, new V(s * 0.86, -1, -0.58), 0.265)
    }
    root.updateMatrixWorld(true)
    face.center.copy(center).applyMatrix4(head.matrixWorld)
    const neck = head.getWorldPosition(new V())
    body.setFromPoints([root.position, torso.getWorldPosition(new V()), neck])
    body.expandByVector(new V(0.17, 0.025, 0.15).multiplyScalar(height))
    body.max.y = Math.min(body.max.y, face.center.y - face.radius)
  }
  return { update, hit, paused, release, face, body, ball, root }
}

export function makeCast(parent, art, makeBall, offset = 0) {
  const all = art.actors.map((actor, i) =>
    makeActor(
      parent,
      { ...actor, z: actor.z + offset },
      art.props,
      i,
      makeBall(radius),
    ),
  )
  const order = [all[0], all[2], all[1], ...all.slice(3)]
  let kids = all
  function select(count) {
    for (const kid of all) kid.root.visible = order.indexOf(kid) < count
    kids = all.filter((kid) => kid.root.visible)
  }
  function update(time, dt, left, turn, viewer) {
    const active = order[turn % kids.length]
    for (const kid of kids)
      kid.update(time, dt, kid === active && left <= 3.2 ? left : null, viewer)
    return active
  }
  return {
    get kids() {
      return kids
    },
    update,
    select,
  }
}
