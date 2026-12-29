import test from 'node:test'
import assert from 'node:assert/strict'
import { Match, difficulties, winningScore } from './match.js'

test('first side to reach 100 wins immediately, even with another hit pending', () => {
  const m = new Match()
  assert.equal(winningScore, 100)
  m.start()
  for (let i = 0; i < 19; i++) {
    m.record('opponent')
    m.record('player')
  }
  m.record('opponentBody')
  m.record('dodge')
  m.record('playerBody')
  m.record('rivalDodge')
  m.record('cover')
  m.record('ground')
  assert.deepEqual(m.scores, [99, 99])
  assert.equal(m.phase, 'playing')
  m.record('opponentBody')
  m.record('player')
  assert.equal(m.phase, 'final')
  assert.equal(m.winner, 0)
  assert.deepEqual(m.scores, [100, 99])
})
test('crossing 100 counts, full points are kept and replay clears both totals', () => {
  const m = new Match()
  m.difficulty = 'Easy'
  m.start()
  for (let i = 0; i < 33; i++) m.record('rivalDodge')
  m.record('player')
  assert.equal(m.winner, 1)
  assert.deepEqual(m.scores, [0, 104])
  m.start()
  assert.equal(m.phase, 'playing')
  assert.equal(m.winner, null)
  assert.equal(m.difficulty, 'Easy')
  assert.deepEqual(m.scores, [0, 0])
})
test('each difficulty increases speed, frequency and accuracy', () => {
  assert.deepEqual(
    Object.values(difficulties).map((d) => d.opponents),
    [1, 2, 5],
  )
  for (const key of ['flight', 'cadence', 'lock', 'spread']) {
    assert.ok(difficulties.Easy[key] > difficulties.Medium[key])
    assert.ok(difficulties.Medium[key] > difficulties.Hard[key])
  }
  assert.deepEqual(
    Object.values(difficulties).map((d) => d.flight),
    [0.71, 0.56, 0.445],
  )
})
