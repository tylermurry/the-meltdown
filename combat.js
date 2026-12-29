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

// Sampled grip motion covers runtimes without XRPose.linearVelocity. Use
// the strongest recent forward part of the swing, before the fingers open.
export function throwVelocity(start, samples, forward) {
  let swing = new V()
  for (let i = 1; i < samples.length; i++) {
    const a = samples[i - 1],
      b = samples[i],
      dt = b.time - a.time
    if (dt <= 0 || dt > 0.15) continue
    const v = b.point.clone().sub(a.point).divideScalar(dt)
    if (v.length() > 12) continue
    if (-v.z > -swing.z) swing = v
  }
  const range = Math.max(0.5, start.z - rivalZ)
  if (swing.z > -0.48) {
    const goal = start
      .clone()
      .addScaledVector(forward, range / Math.max(0.7, -forward.z))
    return lob(start, goal, throwTime)
  }
  const speed = Math.min(13, 6 + 1.6 * swing.length())
  const direction = swing.normalize()
  // Reduce the upward bias of a short underhand swing.
  direction.y *= 0.64
  direction.normalize().multiplyScalar(speed)
  direction.y += (gravity * range) / (2 * speed)
  return direction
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
