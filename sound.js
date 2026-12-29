import { Vector3, Quaternion } from 'three'

const effects = {
  scoop: 0.32,
  pack: 0.55,
  throw: 0.36,
  fly: 0.37,
  splat: 0.86,
  thud: 0.72,
  crumble: 0.79,
}

export function makeSound() {
  let context,
    music,
    duck,
    fx,
    master,
    muted = false,
    fighting = false
  const buffers = new Map()
  const active = new Set()
  const panel = document.querySelector('#mix')
  const button = document.querySelector('#sound')
  const mute = document.querySelector('#mute')
  const score = document.querySelector('#musicVolume')
  const volume = document.querySelector('#fxVolume')
  try {
    const saved = JSON.parse(localStorage.getItem('meltdown-audio'))
    if (saved) {
      score.value = saved.music
      volume.value = saved.fx
      muted = saved.muted
    }
  } catch {
    /* Sound also works without persistent storage. */
  }

  function mix() {
    button.classList.toggle('muted', muted)
    mute.textContent = muted ? 'Unmute' : 'Mute all'
    if (!context) return
    const t = context.currentTime
    master.gain.setTargetAtTime(muted ? 0 : 0.84, t, 0.012)
    fx.gain.setTargetAtTime(volume.valueAsNumber / 100, t, 0.02)
    music.gain.setTargetAtTime(
      (score.valueAsNumber / 100) * (fighting ? 0.54 : 0.36),
      t,
      0.25,
    )
  }
  function save() {
    mix()
    try {
      localStorage.setItem(
        'meltdown-audio',
        JSON.stringify({
          muted,
          music: score.value,
          fx: volume.value,
        }),
      )
    } catch {
      /* Private browsing */
    }
  }
  function toggleMute() {
    muted = !muted
    save()
  }
  function open(value) {
    panel.hidden = !value
    button.setAttribute('aria-expanded', String(value))
  }
  button.onclick = () => open(panel.hidden)
  mute.onclick = toggleMute
  score.oninput = volume.oninput = save
  document.addEventListener('pointerdown', (e) => {
    if (!e.target.closest('#audioControls')) open(false)
  })
  document.addEventListener('keydown', (e) => {
    if (e.code === 'Escape') open(false)
    if (e.code === 'KeyM' && !e.repeat && !e.metaKey && !e.ctrlKey && !e.altKey)
      toggleMute()
  })
  mix()

  async function load(name, file) {
    try {
      const response = await fetch(new URL('audio/' + file, document.baseURI))
      if (!response.ok) throw new Error(response.statusText)
      const buffer = await context.decodeAudioData(await response.arrayBuffer())
      if (name !== 'music') return buffers.set(name, buffer)
      const source = context.createBufferSource()
      source.buffer = buffer
      source.loop = true
      source.connect(music)
      source.start()
    } catch (error) {
      console.warn('Audio unavailable', file, error)
    }
  }

  // Browsers require a gesture, including the click that enters WebXR.
  function unlock() {
    if (!window.AudioContext) return
    if (!context) {
      context = new AudioContext({ latencyHint: 'interactive' })
      music = context.createGain()
      music.gain.value = 0
      fx = context.createGain()
      master = context.createGain()
      master.gain.value = 0
      const limiter = context.createDynamicsCompressor()
      limiter.threshold.value = -6
      limiter.knee.value = 5
      limiter.ratio.value = 10
      duck = context.createGain()
      music.connect(duck).connect(master)
      fx.connect(master)
      master.connect(limiter).connect(context.destination)
      mix()
      for (const key of Object.keys(effects)) load(key, key + '.wav')
      for (const name of ['prize', 'dodge', 'bullseye'])
        load(name, name + '.wav')
      load('music', 'cheese-touch-loop.mp3')
    }
    if (context.state !== 'running' && !document.hidden) context.resume()
  }
  for (const event of ['pointerdown', 'keydown', 'click'])
    document.addEventListener(event, unlock, true)
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) context?.suspend()
    else context?.resume()
  })

  const position = new Vector3(),
    rotation = new Quaternion()
  const front = new Vector3(),
    up = new Vector3()
  function listen(camera) {
    if (!context || muted) return
    // Read the rendered eye matrices. The XR union camera may sit behind the head.
    const eyes = camera.cameras
    if (eyes?.length === 2) {
      position
        .setFromMatrixPosition(eyes[0].matrixWorld)
        .lerp(front.setFromMatrixPosition(eyes[1].matrixWorld), 0.5)
    } else position.setFromMatrixPosition(camera.matrixWorld)
    rotation.setFromRotationMatrix(camera.matrixWorld)
    front.set(0, 0, -1).applyQuaternion(rotation)
    up.set(0, 1, 0).applyQuaternion(rotation)
    const listener = context.listener
    listener.positionX.value = position.x
    listener.positionY.value = position.y
    listener.positionZ.value = position.z
    listener.forwardX.value = front.x
    listener.forwardY.value = front.y
    listener.forwardZ.value = front.z
    listener.upX.value = up.x
    listener.upY.value = up.y
    listener.upZ.value = up.z
  }

  // Keep score cues centred so the spatial flight sounds stay easy to locate.
  const cues = {
    confirm: { name: 'prize', offset: 0.208, level: 0.085 },
    opponentBody: { name: 'prize', offset: 0.208, level: 0.25 },
    dodge: { name: 'dodge', offset: 0, level: 0.145 },
    opponent: { name: 'bullseye', offset: 0, level: 0.34 },
  }
  let lastChime = -Infinity
  function chime(kind = 'confirm', won = false) {
    const { name, offset, level } = cues[kind]
    const buffer = buffers.get(name)
    const confirmation = kind === 'confirm'
    if (
      !buffer ||
      muted ||
      !volume.valueAsNumber ||
      context.state !== 'running'
    )
      return
    const source = context.createBufferSource()
    source.buffer = buffer
    const gain = context.createGain()
    const t = context.currentTime + (confirmation ? 0 : 0.055)
    const crowded = t - lastChime < 0.22
    lastChime = t
    source.playbackRate.value = confirmation ? 1.22 : 1
    gain.gain.setValueAtTime(0, t)
    gain.gain.linearRampToValueAtTime(
      level * (won ? 1.2 : crowded ? 0.55 : 1),
      t + 0.006,
    )
    if (confirmation) gain.gain.setTargetAtTime(0, t + 0.045, 0.038)
    source.connect(gain).connect(fx)
    source.onended = () => {
      source.disconnect()
      gain.disconnect()
    }
    source.start(t, offset)
  }

  function play(name, point, rate = 1, level = 1) {
    const buffer = buffers.get(name)
    if (
      !buffer ||
      muted ||
      !volume.valueAsNumber ||
      context.state !== 'running' ||
      active.size >= 16
    )
      return
    // Make room for the incoming rush and the impact without stopping the score.
    if (name === 'fly' || name === 'splat' || name === 'crumble') {
      const t = context.currentTime
      duck.gain.cancelScheduledValues(t)
      duck.gain.setTargetAtTime(0.62, t, 0.05)
      duck.gain.setTargetAtTime(
        1,
        t + (name === 'fly' ? 0.5 / rate : 0.2),
        0.18,
      )
    }
    const source = context.createBufferSource()
    source.buffer = buffer
    source.playbackRate.value =
      rate * (name === 'fly' ? 1 : 0.94 + Math.random() * 0.12)
    const gain = context.createGain()
    gain.gain.value = effects[name] * level
    const panner = context.createPanner()
    panner.panningModel = 'HRTF'
    panner.refDistance = 1
    panner.rolloffFactor = 0.24
    function move(p) {
      panner.positionX.value = p.x
      panner.positionY.value = p.y
      panner.positionZ.value = p.z
    }
    move(point)
    source.connect(gain).connect(panner).connect(fx)
    active.add(source)
    source.onended = () => {
      active.delete(source)
      source.disconnect()
      gain.disconnect()
      panner.disconnect()
    }
    source.start()
    return {
      move,
      pass(point) {
        const end = context.currentTime + 0.12
        panner.positionX.linearRampToValueAtTime(point.x, end)
        panner.positionY.linearRampToValueAtTime(point.y, end)
        panner.positionZ.linearRampToValueAtTime(point.z, end)
      },
      stop() {
        gain.gain.setTargetAtTime(0, context.currentTime, 0.012)
        source.stop(context.currentTime + 0.06)
      },
    }
  }

  return {
    listen,
    play,
    chime,
    toggleMute,
    combat(value) {
      fighting = value
      mix()
    },
  }
}
