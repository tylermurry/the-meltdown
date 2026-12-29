import * as T from 'three'
export function landscape(scene, rand) {
  const canvas = document.createElement('canvas'),
    w = 8192,
    h = 1536
  canvas.width = w / 2
  canvas.height = h / 2
  const ctx = canvas.getContext('2d')
  ctx.scale(0.5, 0.5)
  const sky = ctx.createLinearGradient(0, 190, 0, 1050)
  sky.addColorStop(0, '#a6c8e1')
  sky.addColorStop(1, '#f6f6ef')
  ctx.fillStyle = sky
  ctx.fillRect(0, 0, w, h)
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'
  function shape(p, c, s = '#6a7c8e', l = 2) {
    ctx.beginPath()
    for (const a of p) ctx.lineTo(...a)
    if (c) {
      ctx.closePath()
      ctx.fillStyle = c
      ctx.fill()
    }
    if (s) {
      ctx.strokeStyle = s
      ctx.lineWidth = l
      ctx.stroke()
    }
  }
  for (let i = 0; i < 40; i++) {
    let x = rand() * w,
      y = 520 + rand() * 360
    ctx.fillStyle = '#ffffff9c'
    for (let j = -3; j <= 3; j++) {
      ctx.beginPath()
      ctx.ellipse(
        x + j * 37,
        y,
        58,
        8 + (3 - Math.abs(j)) * rand() * 24,
        0,
        Math.PI,
        2 * Math.PI,
      )
      ctx.fill()
    }
  }
  for (let i = -1; i < 38; i++) {
    let x = i * 233,
      y = 745 + rand() * 151
    const p = []
    for (let j = -13; j <= 13; j++)
      p.push([x + 28 * j, y + Math.abs(j) * 22 + rand() * 29])
    shape(p, '#edf3f6', '#99adbc')
    for (let j = 0; j < 12; j++)
      shape(
        [
          [x + j * 11, y + 38 + j * 9],
          [x + j * 12 - 49, y + 122 + j * 9],
          [x + j * 12 - 23, y + 95 + j * 9],
        ],
        '#ccdce6',
        null,
      )
  }
  function pine(x, y, H, c, s, k) {
    let b = H * 0.254
    shape(
      [
        [x - b * 0.085, y],
        [x - 3, y - H],
        [x + b * 0.085, y],
      ],
      s,
      s,
      k,
    )
    for (let j = 0; j < 5; j++) {
      let Y = y - H * (0.36 + j * 0.155),
        r = b * (1 - j * 0.142)
      const p = [[x, Y - H * 0.17]]
      for (let i = -6; i <= 6; i++)
        p.push([
          x + (r * i) / 6,
          Y + H * (0.12 + 0.001 * i * i + rand() * 0.042),
        ])
      // Layered snow boughs with uneven scalloped ends
      p.splice(1, 0, [x - r * 0.55, Y], [x - r * 0.32, Y])
      p.push([x + r * 0.34, Y], [x + r * 0.59, Y])
      shape(p, c, s, k)
      shape(
        p.map(([u, v], i) => [u, v - (i > 2 && i < 16 ? H * 0.057 : 0)]),
        '#fcfdf9',
        s,
        k,
      )
    }
  }
  for (let i = 0; i < 350; i++)
    pine(i * 24, 1090 + rand() * 44, 90 + rand() * 167, '#c8d8e1', '#b3c6d2', 1)
  for (let i = 0; i < 58; i++) {
    let x = i * 146 + rand() * 70
    pine(x, 1130, 165 + rand() * 215, '#94a9b7', '#687889', 2)
  }
  for (let x of [3160, 3330, 4860, 5045, 5220, 1300, 1820, 6440, 7330])
    pine(x, 1154, 375 + rand() * 119, '#92aaba', '#617583', 3)
  let ridge = []
  for (let i = 0; i <= 512; i++)
    ridge.push([i * 16, 1080 + 20 * Math.sin(i * 0.19) + rand() * 3])
  shape([...ridge, [w, h], [0, h]], '#fffef8', '#879baa')
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  const wall = new T.Mesh(
    new T.CylinderGeometry(14, 14, (14 * 2 * Math.PI * h) / w, 128, 1, true),
    new T.MeshBasicMaterial({ map, side: T.BackSide }),
  )
  wall.scale.x = -1
  wall.position.y = 3.18
  scene.add(wall)
  scene.background = new T.Color(0xa6c8e1)
  const flakes = []
  for (let i = 0; i < 2400; i++)
    flakes.push(rand() * 22 - 11, rand() * 9, rand() * 22 - 11)
  // Give the extra flakes their own seed so the shared scene layout stays fixed.
  let seed = 4597
  const snowRandom = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  for (let i = 0; i < 4800; i++)
    flakes.push(snowRandom() * 22 - 11, snowRandom() * 9, snowRandom() * 22 - 11)
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(flakes, 3))
  const elapsed = { value: 0 }
  const points = new T.Points(
    geo,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { elapsed },
      vertexShader: `
     uniform float elapsed;
     varying float opacity;
     void main(){
       float seed = fract(position.x * 17.31 + position.z * 4.71);
       vec3 flake = position;
       flake.y = mod(position.y - elapsed * mix(.20, .46, seed), 9.);
       flake.x += .26 * sin(position.z + elapsed * .72 + seed * 6.28);
       vec4 pos=modelViewMatrix*vec4(flake,1.);
       opacity=smoothstep(.4,1.7,-pos.z);
       gl_Position=projectionMatrix*pos;
       gl_PointSize=clamp(mix(10.,21.,seed)/max(.1,-pos.z),1.25,9.);
     }`,
      fragmentShader: `
     varying float opacity;
     void main(){
       gl_FragColor=vec4(1.,1.,1.,opacity*(1.-smoothstep(.32,.5,length(gl_PointCoord-.5))));
     }`,
    }),
  )
  scene.add(points)
  // Animate the whole snowfall in one draw without streaming positions each frame.
  let before = performance.now()
  scene.onBeforeRender = () => {
    const now = performance.now()
    elapsed.value += Math.min(0.1, (now - before) / 1000)
    before = now
  }
}
