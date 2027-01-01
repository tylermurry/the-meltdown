import * as T from 'three'
import { difficulties, winningScore } from './match.js'

const ink = '#171921'
const names = Object.keys(difficulties)
const $ = (id) => document.getElementById(id)
function sprite(canvas, width) {
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  const panel = new T.Sprite(
    new T.SpriteMaterial({ map, depthWrite: false, depthTest: false }),
  )
  panel.scale.set(width, (width * canvas.height) / canvas.width, 1)
  panel.renderOrder = 7
  panel.visible = false
  return panel
}
function paper(canvas) {
  const ctx = canvas.getContext('2d')
  ctx.clearRect(0, 0, canvas.width, canvas.height)
  ctx.beginPath()
  ctx.roundRect(9, 9, canvas.width - 26, canvas.height - 26, [45, 33, 41, 32])
  ctx.fillStyle = '#fffef5'
  ctx.strokeStyle = ink
  ctx.lineWidth = 8
  ctx.shadowColor = ink
  ctx.shadowOffsetX = 7
  ctx.shadowOffsetY = 8
  ctx.fill()
  ctx.stroke()
  ctx.shadowColor = 'transparent'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  return ctx
}
function label(ctx, text, x, y, size, color = ink) {
  ctx.font = '400 ' + size + 'px "Permanent Marker"'
  ctx.fillStyle = color
  ctx.fillText(text, x, y, ctx.canvas.width - 65)
}
export function matchUI(group, match, start, restart, sound, preview) {
  const menu = $('match'),
    levels = $('levels'),
    canvas = $('scoreboard')
  const hud = sprite(canvas, 1.46)
  const card = document.createElement('canvas')
  card.width = 1100
  card.height = 680
  const panel = sprite(card, 1.72)
  group.add(hud, panel)
  let mode,
    lastPaint,
    pulseEnd = 0
  $('startMatch').onclick = start
  $('restart').onclick = restart
  for (const name of names) {
    const button = document.createElement('button')
    button.textContent = name
    button.onclick = () => {
      sound.chime()
      match.difficulty = name
      show(mode)
    }
    levels.append(button)
  }
  function show(next) {
    mode = next
    lastPaint = ''
    pulseEnd = 0
    const playing = match.phase === 'playing'
    $('tally').dataset.phase = mode ? match.phase : 'off'
    menu.hidden = mode !== 'desktop' || playing
    canvas.hidden = mode !== 'desktop' || !playing
    const inVR = mode === 'xr'
    canvas.height = inVR ? 368 : 300
    hud.scale.y = (hud.scale.x * canvas.height) / canvas.width
    hud.visible = inVR && playing
    panel.visible = mode === 'xr' && !playing
    if (!mode || playing) return
    const setup = match.phase === 'setup'
    const count = match.tuning.opponents
    if (setup) preview(count)
    const [you, rivals] = match.scores
    const title = setup
      ? 'Snowball fight'
      : match.winner === 0
        ? 'You win!'
        : 'Rivals win!'
    const tag = setup
      ? 'First to ' +
        winningScore +
        ' points  ·  ' +
        count +
        (count === 1 ? ' rival' : ' rivals')
      : 'Final score'
    const recap = setup
      ? ['Body +1   ·   Face +5   ·   Dodge +3']
      : [`You  ${you}    –    ${rivals}  Rivals`]
    const action = setup ? 'Ready to fight' : 'Play again'
    $('matchTag').textContent = tag
    $('matchTitle').textContent = title
    $('summary').textContent = recap.join('\n')
    $('startMatch').textContent = action
    for (const button of levels.children)
      button.setAttribute(
        'aria-pressed',
        button.textContent === match.difficulty,
      )
    if (mode !== 'xr') return
    const ctx = paper(card)
    label(ctx, tag, 550, 75, 43, '#b4351e')
    label(ctx, title, 550, 169, 87)
    recap.forEach((line, i) => label(ctx, line, 550, 302, 54))
    label(
      ctx,
      'B / Y   •   Difficulty   •   ' + match.difficulty,
      550,
      431,
      48,
      '#b4351e',
    )
    label(ctx, 'Trigger   •   ' + action, 550, 519, 56)
    label(ctx, 'A / X   •   Build fort first', 550, 604, 56, '#215a80')
    panel.material.map.needsUpdate = true
  }
  function reward(time) {
    pulseEnd = time + 0.44
  }
  function tick(time) {
    if (!pulseEnd) return
    draw(time)
    if (time >= pulseEnd) pulseEnd = 0
  }
  function draw(time) {
    const scores = match.scores
    // Quantize the brief flash to limit texture uploads on the headset.
    const pulse = Math.max(0, Math.ceil((pulseEnd - time) * 24)) / 11
    const key = scores.join('/') + '/' + pulse
    if (key === lastPaint) return
    lastPaint = key
    const ctx = paper(canvas)
    label(ctx, 'First to ' + winningScore, 250, 66, 58)
    label(ctx, match.difficulty, 733, 65, 46, '#465d6c')
    scores.forEach((score, i) => {
      const y = 145 + i * 83
      label(ctx, i ? 'Rivals' : 'You', 119, y, 48)
      ctx.save()
      ctx.beginPath()
      ctx.roundRect(221, y - 20, 550, 40, 17)
      ctx.fillStyle = '#e1eaef'
      ctx.fill()
      ctx.save()
      ctx.clip()
      ctx.fillStyle = i ? '#6794b0' : '#ff5535'
      ctx.fillRect(221, y - 20, (550 * score) / winningScore, 40)
      ctx.restore()
      ctx.lineWidth = 5
      ctx.stroke()
      ctx.restore()
      if (!i && pulse) {
        ctx.fillStyle = 'rgba(255, 201, 52, ' + pulse + ')'
        ctx.beginPath()
        ctx.roundRect(788, y - 42, 136, 84, 38)
        ctx.fill()
      }
      label(ctx, score, 856, y, i ? 63 : 63 + 18 * pulse)
    })
    if (mode === 'xr')
      label(ctx, 'Trigger to throw   •   B / Y to restart', 480, 305, 43, '#215a80')
    canvas.setAttribute(
      'aria-label',
      `First to ${winningScore} points. You ${scores[0]}, rivals ${scores[1]}.`,
    )
    hud.material.map.needsUpdate = true
  }
  let buttonDown = false,
    triggerDown = false
  function xrInput(sources, head) {
    panel.position.set(head.x, head.y - 0.08, head.z - 1.65)
    hud.position.set(head.x, Math.max(2.03, head.y + 0.85), head.z - 2.15)
    const button = sources.some((s) => s.gamepad?.buttons[5]?.pressed)
    const trigger = sources.some((s) => s.gamepad?.buttons[0]?.pressed)
    const cycle = button && !buttonDown,
      confirm = trigger && !triggerDown
    buttonDown = button
    triggerDown = trigger
    if (cycle) {
      if (match.phase === 'playing') restart()
      else {
        sound.chime()
        match.difficulty =
          names[(names.indexOf(match.difficulty) + 1) % names.length]
        show(mode)
      }
      return true
    }
    if (match.phase === 'playing') return false
    if (confirm) start()
    return true
  }
  return { show, draw, reward, tick, xrInput }
}
