import test from 'node:test'
import assert from 'node:assert/strict'
import { Vector3 as V, Box3, Group, Sphere } from 'three'
import {
  flight,
  lob,
  throwVelocity,
  rivalZ,
  crossedTarget,
  contact,
} from './combat.js'
import { Fort } from './fort.js'
import { makeCast } from './motion.js'
const head = new V(0, 1.6, 3.1)
test('lob reaches the aimed point and curves above its chord', () => {
  const start = new V(0, 1.2, 3),
    goal = new V(-0.8, 1.3, 0)
  const velocity = lob(start, goal, 0.53)
  assert.ok(flight(start, velocity, 0.53).distanceTo(goal) < 1e-6)
  assert.ok(flight(start, velocity, 0.265).y > 1.25)
})
test('VR throws follow palm momentum and stationary or stale releases drop', () => {
  const start = new V(0, 1.35, 2.7)
  const swing = (speed, time = 0.06) =>
    throwVelocity(
      start,
      [
        { time: 0, point: start.clone().addScaledVector(speed, -0.06) },
        { time: 0.06, point: start },
      ],
      time,
    )
  assert.equal(swing(new V()).length(), 0)
  assert.equal(swing(new V(0, 0, -3), 0.2).length(), 0)
  assert.equal(swing(new V(2, 0, 0)).z, 0)
  assert.ok(swing(new V(0, 0, -3)).z < swing(new V(0, 0, -1)).z)
  assert.ok(swing(new V(-1, 0, -2)).x < 0)
  assert.ok(swing(new V(1, 0, -2)).x > 0)
})
test('overhand throws near the apex stay at face height across refresh rates', () => {
  for (const rate of [60, 72, 90, 120]) {
    let lastHeight = Infinity
    for (const release of [-0.02, 0, 0.02, 0.04]) {
      const samples = []
      for (let i = 15; i >= 0; i--) {
        const time = release - i / rate
        samples.push({
          time,
          point: new V(-0.3 * time, 1.86 - 6 * time * time, 2.8 - 3 * time),
        })
      }
      const start = samples.at(-1).point
      const v = throwVelocity(start, samples, release)
      const landing = flight(start, v, (rivalZ - start.z) / v.z)
      assert.ok(Math.abs(landing.x + 0.59) < 0.001)
      assert.ok(landing.y > 1.2 && landing.y < 1.62)
      assert.ok(landing.y < lastHeight)
      lastHeight = landing.y
    }
  }
})
test('standing takes a hit, moving the head sideways or down clears the shot', () => {
  const fort = new Fort()
  const hit = (player, y = 1.5) =>
    contact(new V(0, y, 0), new V(0, y, 4), true, player, fort, [])
  assert.equal(hit(head).kind, 'player')
  assert.equal(hit(head, 1.37).kind, 'player')
  assert.equal(hit(head, 1.35).kind, 'playerBody')
  assert.equal(hit(head, 0.92).kind, 'playerBody')
  assert.equal(hit(head, 1.6).kind, 'player')
  assert.equal(hit(new V(0.15, 1.75, 3.1), 1.6).kind, 'player')
  assert.equal(hit(new V(0.24, 1.6, 3.1), 1.6), null)
  assert.equal(hit(new V(0.44, 1.6, 3.1)), null)
  assert.equal(hit(new V(0, 0.83, 3.1)), null)
  for (let i = 0; i < 5; i++) fort.place(fort.next(2), head)
  assert.equal(hit(head).kind, 'cover')
  fort.remove(4)
  assert.equal(hit(head).kind, 'player')
})
test('shots stop at either wall before reaching a target', () => {
  const fort = new Fort()
  const shot = (wall = []) =>
    contact(new V(0, 1.2, 3), new V(-0.9, 1.2, 0), false, head, fort, wall, [
      { face: new Sphere(new V(-0.9, 1.2, 0), 0.235) },
    ])
  assert.equal(shot().kind, 'opponent')
  const wall = [new Box3(new V(-1, 0, 0.3), new V(1, 1.3, 0.8))]
  assert.equal(shot(wall).kind, 'wall')
  for (let i = 0; i < 4; i++) fort.place(fort.next(1), head)
  assert.equal(shot(wall).kind, 'cover')
})

test('a hit pauses only its owner for one second after the last impact', () => {
  const actors = [-1, 0, 1].map((x) => ({
    x,
    z: 0,
    height: 1,
    waist: 0.5,
    head: new Group(),
    torso: new Group(),
  }))
  const props = { glove: new Group(), shoe: new Group() }
  const cast = makeCast(new Group(), { actors, props }, () => new Group())
  const active = cast.update(0, 0, 0.3, 0, head)
  const center = active.face.center
  const aim = (x, y) =>
    contact(
      center.clone().add(new V(x, y, 1)),
      center.clone().add(new V(x, y, -1)),
      false,
      head,
      new Fort(),
      [],
      cast.kids,
    )
  assert.equal(aim(0, 0).target, active)
  assert.equal(aim(0.17, 0).target, active)
  for (const [x, y] of [
    [0.15, 0.15],
    [0.22, 0],
    [-0.22, 0],
    [0, -0.22],
    [0, 0.22],
  ])
    assert.equal(aim(x, y).kind, 'opponent')
  assert.equal(aim(0.24, 0), null)
  assert.equal(aim(0, 0.23), null)
  assert.equal(aim(0, -0.45).kind, 'opponentBody')
  const hand = active.ball.position.clone()
  const neighbor = actors[1].torso.position.clone()
  assert.equal(active.hit(0), active.ball)
  assert.equal(active.ball.visible, false)
  cast.update(0.5, 0.5, 0.3, 0, head)
  assert.ok(active.ball.position.equals(hand))
  assert.ok(!actors[1].torso.position.equals(neighbor))
  assert.equal(active.hit(0.5), null)
  cast.update(1.49, 0.99, 0.3, 0, head)
  assert.ok(active.paused(1.49))
  assert.ok(active.ball.position.equals(hand))
  cast.update(1.51, 0.02, 3.18, 0, head)
  assert.ok(!active.paused(1.51))
  assert.ok(!active.ball.position.equals(hand))
  assert.equal(active.ball.visible, false)
  assert.equal(cast.kids[2].hit(1.51), null)
  assert.ok(!active.paused(1.51))
  cast.update(2.6, 1.09, 2.09, 0, head)
  assert.equal(active.ball.visible, true)
  active.release()
  assert.equal(active.hit(2.6), null)
  cast.update(0, 0, 3.2, 0, head)
  assert.ok(!cast.update(0.1, 0.1, 3.1, 1, head).paused(0.1))
})

test('a rival dodge requires crossing the original target, not just missing', () => {
  const kid = {
    face: new Sphere(new V(0, 1.4, 0), 0.235),
    body: new Box3(new V(-0.16, 0, -0.15), new V(0.16, 1.18, 0.15)),
  }
  const snapshot = [{ kid, face: kid.face.clone(), body: kid.body.clone() }]
  kid.face.center.x = 0.65
  kid.body.translate(new V(0.65, 0, 0))
  const shot = (x, y, z) =>
    crossedTarget(new V(x, y, 2), new V(x, y, z), snapshot)
  assert.equal(shot(0, 1.4, -1), kid)
  assert.equal(shot(0, 0.8, -1), kid)
  assert.equal(shot(0, 1.4, 0.4), null)
  assert.equal(shot(-0.5, 1.4, -1), null)
})

test('difficulty limits visible, hittable and throwing rivals at the longer range', () => {
  const actors = [-1, -2, 1, 3, -3].map((x) => ({
    x,
    z: 0,
    height: 1,
    waist: 0.5,
    head: new Group(),
    torso: new Group(),
  }))
  const props = { glove: new Group(), shoe: new Group() }
  const cast = makeCast(
    new Group(),
    { actors, props },
    () => new Group(),
    rivalZ,
  )
  const all = [...cast.kids]
  for (const count of [1, 2, 5, 1]) {
    cast.select(count)
    const turns = new Set()
    for (let turn = 0; turn < count * 2; turn++) {
      const actor = cast.update(0, 0, 3.2, turn, head)
      assert.ok(cast.kids.includes(actor))
      assert.equal(head.z - actor.root.position.z, 6.2)
      turns.add(actor)
    }
    assert.deepEqual(
      all.filter((k) => k.root.visible),
      cast.kids,
    )
    assert.equal(turns.size, count)
    assert.equal(cast.kids.length, count)
  }
})
