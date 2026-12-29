import { points } from './combat.js'

export const winningScore = 100
const awards = {
  opponent: [0, points.face],
  opponentBody: [0, points.body],
  dodge: [0, points.dodge],
  player: [1, points.face],
  playerBody: [1, points.body],
  rivalDodge: [1, points.dodge],
}
export const difficulties = {
  Easy: { opponents: 1, cadence: 4.6, flight: 0.71, lock: 0.52, spread: 0.25 },
  Medium: {
    opponents: 2,
    cadence: 3.5,
    flight: 0.56,
    lock: 0.3,
    spread: 0.095,
  },
  Hard: { opponents: 5, cadence: 2.8, flight: 0.445, lock: 0.18, spread: 0.035 },
}

export class Match {
  difficulty = 'Medium'
  constructor() {
    this.reset()
  }
  reset() {
    this.scores = [0, 0]
    this.winner = null
    this.phase = 'setup'
  }
  start() {
    if (this.phase === 'playing') return
    this.reset()
    this.phase = 'playing'
  }
  record(kind) {
    const award = awards[kind]
    if (this.phase !== 'playing' || !award) return
    const [side, value] = award
    this.scores[side] += value
    if (this.scores[side] >= winningScore) {
      this.winner = side
      this.phase = 'final'
    }
  }
  get tuning() {
    return difficulties[this.difficulty]
  }
}
