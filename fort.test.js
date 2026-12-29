import test from 'node:test'
import assert from 'node:assert/strict'
import { Vector3 } from 'three'
import { Fort, columns, LEVELS, cell, canScoop, ORIGIN_Z } from './fort.js'
const head = new Vector3(0, 1.6, ORIGIN_Z)
test('scooping is limited to the reachable snow layer', () => {
  assert.ok(canScoop(new Vector3(0.25, 0.18, 3)))
  for (const { x, z } of columns) {
    assert.ok(!canScoop(new Vector3(x, 0.12, z)))
    assert.ok(!canScoop(new Vector3(x + 0.16, 0, z - 0.16)))
  }
  assert.ok(!canScoop(head))
  assert.ok(!canScoop(new Vector3(0, -0.2, 3)))
  assert.ok(!canScoop(new Vector3(0, 0.1, 0)))
})
test('unsupported, overlapping and player-intersecting placements do not change the fort', () => {
  const fort = new Fort()
  assert.equal(fort.place(null, head), false)
  assert.equal(fort.place(cell(1, 1), head), false)
  const base = cell(1, 0)
  assert.equal(fort.place(base, base.center), false)
  assert.equal(fort.place(base, head), true)
  assert.equal(fort.place(base, head), false)
  assert.equal(fort.place(cell(1, 1), new Vector3(-0.36, 1.6, 2.15)), false)
  assert.equal(fort.blocks.length, 1)
})
test('all nine columns stack up to five courses, then reset', () => {
  const fort = new Fort()
  for (let i = 0; i < columns.length; i++) {
    for (let j = 0; j < LEVELS; j++) assert.ok(fort.place(fort.next(i), head))
    assert.ok(!fort.place(fort.next(i), head))
  }
  assert.equal(fort.blocks.length, 45)
  fort.clear()
  assert.equal(fort.blocks.length, 0)
  assert.equal(fort.next(4).level, 0)
})
test('swept cover collision stops the nearest crossing, including grazing shots', () => {
  const fort = new Fort()
  const start = new Vector3(0.72, 0.15, 0),
    end = new Vector3(0.72, 0.15, 3.5)
  assert.equal(fort.firstHit(start, end, 0.06), null)
  fort.place(cell(8, 0), head)
  fort.place(cell(4, 0), head)
  assert.equal(fort.firstHit(start, end, 0.06).block.column, 4)
  assert.equal(fort.firstHit(end, start, 0.06).block.column, 8)
  assert.equal(fort.firstHit(start, new Vector3(0.72, 0.15, 1)), null)
  start.y = end.y = 0.34
  assert.equal(fort.firstHit(start, end), null)
  assert.ok(fort.firstHit(start, end, 0.06))
})

test('removing a support settles only its column and updates cover', () => {
  const fort = new Fort()
  for (const column of [2, 3, 2, 2]) fort.place(fort.next(column), head)
  const from = new Vector3(0, 0.75, 0),
    to = new Vector3(0, 0.75, 3)
  assert.ok(fort.firstHit(from, to))
  assert.equal(fort.remove(-1), false)
  assert.ok(fort.remove(0))
  assert.deepEqual(
    fort.blocks.map((b) => [b.column, b.level]),
    [
      [3, 0],
      [2, 0],
      [2, 1],
    ],
  )
  assert.equal(fort.firstHit(from, to), null)
  assert.ok(fort.place(fort.next(2), head))
  assert.ok(fort.firstHit(from, to))
  assert.ok(fort.remove(0))
  assert.equal(fort.next(3).level, 0)
})
