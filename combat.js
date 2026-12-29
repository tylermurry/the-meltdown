import { Box3, Sphere, Vector3 as V, Ray } from 'three'

import { ORIGIN_Z } from './fort.js'

// Keep the player and their cover fixed. Move the opposing line back 3.1 m.
export const rivalZ = -ORIGIN_Z
export const throwTime = 0.76
export const radius = 0.09
export const faceRadius = 0.235
export const hitPause = 1
export const points = { body: 1, face: 5, dodge: 3 }
const gravity = 1.55
export function flight(start, velocity, t) {
  const p = start.clone().addScaledVector(velocity, t)
  p.y -= (gravity * t * t) / 2
  return p
}
export function lob(start, goal, duration) {
  const v = goal.clone().sub(start).divideScalar(duration)
  v.y += (gravity * duration) / 2
  return v
}

// Average the ball's motion over the last 100 ms. Weight by elapsed time
// and recency so a fast frame early in the wind-up can't set the aim.
export function throwVelocity(start, samples, time) {
  const swing = new V()
  const delta = new V()
  let weight = 0
  const window = 0.1
  for (let i = samples.length - 1; i > 0; i--) {
    const a = samples[i - 1],
      b = samples[i]
    const dt = b.time - a.time
    const end = window - (time - b.time)
    if (end <= 0 || dt > window) break
    if (dt <= 0) continue
    delta.subVectors(b.point, a.point).divideScalar(dt)
    if (delta.lengthSq() > 12 ** 2) break
    const begin = Math.max(0, end - dt)
    const w = end ** 2 - begin ** 2
    swing.addScaledVector(delta, w)
    weight += w
  }
  if (!weight) return swing
  swing.divideScalar(weight)

  // Scale short real-world swings to the court without a minimum launch
  // speed. A still hand drops the ball and a sideways toss stays sideways.
  const horizontal = Math.hypot(swing.x, swing.z)
  if (horizontal < 0.15) return swing
  const speed = 13 * Math.tanh(horizontal / 2.6)
  swing.x *= speed / horizontal
  swing.z *= speed / horizontal

  // Soften upward pitch near the top of an overhand swing. A high
  // release already clears the fort and needs less lift than a low one.
  const range = Math.max(0.5, start.z - rivalZ)
  const assist = Math.min(1, Math.max(0, (-swing.z - 2) / 4))
  const height = Math.max(0, start.y - 1.35)
  const pitch = swing.y / horizontal
  swing.y = speed * Math.tanh(pitch) * (pitch > 0 ? 0.2 : 0.4)
  swing.y +=
    assist * ((gravity * range) / (2 * speed) - (height * speed) / range)
  return swing
}

// Only a shot that crossed a rival's original position can earn a dodge.
// Test the full segment so a fast ball cannot skip the target between frames.
export function crossedTarget(from, to, targets) {
  const ray = new Ray(from, to.clone().sub(from).normalize())
  const lengthSq = from.distanceToSquared(to)
  const point = new V()
  for (const { face, body, kid } of targets) {
    if (
      face.containsPoint(from) ||
      body.containsPoint(from) ||
      (ray.intersectSphere(face, point) &&
        from.distanceToSquared(point) <= lengthSq) ||
      (ray.intersectBox(body, point) &&
        from.distanceToSquared(point) <= lengthSq)
    )
      return kid
  }
  return null
}

// Check the whole path of each step and keep only the earliest contact.
export function contact(from, to, incoming, head, fort, wall, targets = []) {
  const hit = fort.firstHit(from, to, radius)
  let result = hit && {
    kind: 'cover',
    point: hit.point,
    distance: hit.distance,
    block: hit.block,
  }
  const ray = new Ray(from, to.clone().sub(from).normalize())
  const length = from.distanceTo(to)
  function check(shape, kind, target) {
    const point = shape.containsPoint(from)
      ? from
      : shape.isSphere
        ? ray.intersectSphere(shape, new V())
        : ray.intersectBox(shape, new V())
    if (!point) return
    const distance = from.distanceTo(point)
    if (distance <= length && (!result || distance < result.distance))
      result = { kind, point, distance, target }
  }
  if (incoming) {
    const { x, y, z } = head
    check(
      new Box3(
        new V(x - 0.17, 0, z - 0.15),
        new V(x + 0.17, y - faceRadius, z + 0.15),
      ),
      'playerBody',
    )
    check(new Sphere(head, faceRadius), 'player')
  } else {
    for (const box of wall) check(box, 'wall', box)
    // Use the snowball center, without expanding the circle for edge grazes.
    for (const kid of targets) {
      check(kid.face, 'opponent', kid)
      if (kid.body) check(kid.body, 'opponentBody', kid)
    }
  }
  if (to.y <= radius) {
    const point = from
      .clone()
      .lerp(to, Math.max(0, (from.y - radius) / (from.y - to.y)))
    if (!result || from.distanceTo(point) < result.distance)
      return { kind: 'ground', point }
  }
  return result
}
