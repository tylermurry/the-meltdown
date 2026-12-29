import { Box3, Vector3, Ray } from 'three'

export const ORIGIN_Z = 3.1
export const STEP = 0.36,
  RISE = 0.29,
  LEVELS = 5
// One front wall with short returns on each side. Coordinates are in metres.
export const columns = []
for (let row = 0; row < 3; row++) {
  for (let i = -2; i <= 2; i++) {
    if (row && Math.abs(i) !== 2) continue
    columns.push({ x: i * STEP, z: 2.02 + row * STEP })
  }
}
export function cell(column, level) {
  const { x, z } = columns[column]
  const center = new Vector3(x, (level + 0.5) * RISE, z)
  const bounds = new Box3().setFromCenterAndSize(
    center,
    new Vector3(STEP + 0.018, RISE + 0.014, STEP + 0.018),
  )
  return { column, level, center, bounds, key: column + level * columns.length }
}

export function canScoop(point) {
  return (
    point.y >= -0.05 &&
    point.y <= 0.32 &&
    Math.abs(point.x) < 1.65 &&
    Math.abs(point.z - ORIGIN_Z) < 1.5 &&
    !columns.some(
      ({ x, z }) =>
        Math.abs(x - point.x) <= STEP / 2 && Math.abs(z - point.z) <= STEP / 2,
    )
  )
}

export class Fort {
  constructor() {
    this.clear()
  }
  clear() {
    this.heights = columns.map(() => 0)
    this.blocks = []
  }
  next(i) {
    return cell(i, this.heights[i])
  }
  valid(target, head) {
    if (
      !target ||
      target.level !== this.heights[target.column] ||
      target.level >= LEVELS
    )
      return false
    const { x, y, z } = head
    const body = new Box3(
      new Vector3(x - 0.23, 0, z - 0.23),
      new Vector3(x + 0.23, y + 0.17, z + 0.23),
    )
    return !target.bounds.intersectsBox(body)
  }
  place(target, head) {
    if (!this.valid(target, head)) return false
    this.blocks.push(target)
    this.heights[target.column]++
    return true
  }
  remove(index) {
    const removed = this.blocks[index]
    if (!removed) return false
    this.blocks.splice(index, 1)
    this.heights[removed.column]--
    // Close the gap immediately, keeping render order and collision cells in sync.
    this.blocks = this.blocks.map((b) =>
      b.column === removed.column && b.level > removed.level
        ? cell(b.column, b.level - 1)
        : b,
    )
    return true
  }
  // Swept segment so fast projectiles cannot tunnel through a wall between frames.
  firstHit(from, to, radius = 0) {
    const delta = to.clone().sub(from)
    let distance = delta.length()
    const ray = new Ray(from, delta.normalize())
    let hit = null
    for (const block of this.blocks) {
      const bounds = block.bounds.clone().expandByScalar(radius)
      const point = bounds.containsPoint(from)
        ? from.clone()
        : ray.intersectBox(bounds, new Vector3())
      if (point && point.distanceTo(from) <= distance) {
        distance = point.distanceTo(from)
        hit = { point, block, distance }
      }
    }
    return hit
  }
}

export function pulse(pad) {
  try {
    const actuator = pad?.hapticActuators?.[0] ?? pad?.vibrationActuator
    const result = actuator?.pulse
      ? actuator.pulse(0.42, 38)
      : actuator?.playEffect?.('dual-rumble', {
          duration: 38,
          strongMagnitude: 0.4,
          weakMagnitude: 0.25,
        })
    result?.catch(() => {})
  } catch {
    /* The outline still signals a snap on controllers without haptics. */
  }
}
