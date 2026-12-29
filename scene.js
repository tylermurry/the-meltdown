import { silhouette } from './silhouette.js'
import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { landscape } from './sky.js'

const paper = 0xffffff,
  black = 0x191923,
  snow = 0xfffef8,
  red = 0xf44a2b,
  shade = 0xc2d3de
const V = T.Vector3,
  tau = Math.PI * 2
export function build(scene) {
  let seed = 842
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const layers = { solid: [], hull: [], lines: [] }
  // Bake the limited palette and shadow tones once, then batch static parts.
  function add(
    g,
    c,
    x,
    y,
    z,
    width = 0,
    rot = [0, 0, 0],
    layer = 'solid',
    lit = true,
  ) {
    g.applyQuaternion(
      rot.isQuaternion
        ? rot
        : new T.Quaternion().setFromEuler(new T.Euler(...rot)),
    )
    g.translate(x, y, z)
    if (g.index) g = g.toNonIndexed()
    g.deleteAttribute('uv')
    const n = g.attributes.normal,
      p = g.attributes.position
    const colors = new Float32Array(n.count * 3),
      base = new T.Color(c)
    for (let i = 0; i < n.count; i++) {
      const d = n.getY(i) * 0.8 - n.getX(i) * 0.5 + n.getZ(i) * 0.3
      const s = !lit
        ? 0
        : d < -0.45
          ? 1
          : d < -0.08
            ? 0.62
            : d < 0.18
              ? 0.21
              : 0
      if (c === paper) {
        colors.fill(1 - s * 0.245, i * 3, i * 3 + 3)
        continue
      }
      colors.set(
        [
          base.r * (1 - s * 0.46),
          base.g * (1 - s * 0.34),
          base.b * (1 - s * 0.23),
        ],
        i * 3,
      )
    }
    g.setAttribute('color', new T.BufferAttribute(colors, 3))
    layers[layer].push(g)
    if (width) {
      const h = g.clone(),
        a = h.attributes.position
      for (let i = 0; i < p.count; i++) {
        const w = width * (1 + 0.12 * Math.sin(34 * p.getX(i) + 19 * p.getY(i)))
        a.setXYZ(
          i,
          p.getX(i) + n.getX(i) * w,
          p.getY(i) + n.getY(i) * w,
          p.getZ(i) + n.getZ(i) * w,
        )
      }
      layers.hull.push(h)
    }
  }
  function ball(c, x, y, z, a, b = a, d = a, w = 0.009, r = 0) {
    const k = a < 0.03 ? 8 : a < 0.09 ? 14 : c === paper ? 24 : 20
    add(
      new T.SphereGeometry(1, k, (k * 0.65) | 0).scale(a, b, d),
      c,
      x,
      y,
      z,
      w,
      [0, 0, r],
    )
  }
  function box(
    c,
    x,
    y,
    z,
    a,
    b,
    d,
    r = 0.04,
    w = 0.009,
    rot = [0, 0, 0],
    rough = false,
  ) {
    const g = new RoundedBoxGeometry(a, b, d, rough ? 4 : 2, r)
    if (rough) {
      const p = g.attributes.position
      for (let i = 0; i < p.count; i++) {
        const u = p.getX(i),
          v = p.getY(i),
          t = p.getZ(i)
        p.setXYZ(
          i,
          u + 0.012 * Math.sin(22 * v + 11 * t + x),
          v + 0.013 * Math.sin(19 * u + 5 * t + y),
          t + 0.014 * Math.sin(19 * u + 21 * v),
        )
      }
    }
    add(g, c, x, y, z, w, rot)
  }
  function rod(c, a, b, r, w = 0, end = r) {
    const A = new V(...a),
      B = new V(...b),
      v = B.clone().sub(A)
    add(
      new T.CylinderGeometry(end, r, v.length(), 10),
      c,
      ...A.lerp(B, 0.5).toArray(),
      w,
      new T.Quaternion().setFromUnitVectors(new V(0, 1, 0), v.normalize()),
    )
  }
  function stroke(points, r = 0.005, c = black, detail = true) {
    const curve = new T.CatmullRomCurve3(points.map((a) => new V(...a)))
    add(
      new T.TubeGeometry(curve, points.length * 2, r, 5),
      c,
      0,
      0,
      0,
      0,
      undefined,
      detail ? 'lines' : 'solid',
      false,
    )
  }
  function shadow(x, z, a, b, c = shade) {
    add(
      new T.CircleGeometry(1, 24).scale(a, b, 1),
      c,
      x,
      0.002 + rand() * 0.001,
      z,
      0,
      [-Math.PI / 2, 0, 0],
      'solid',
      false,
    )
  }
  add(
    new T.PlaneGeometry(80, 80),
    snow,
    0,
    0,
    0,
    0,
    [-Math.PI / 2, 0, 0],
    'solid',
    false,
  )
  landscape(scene, rand)
  scene.add(new T.HemisphereLight(0xffffff, 0xbacada, 2.4))
  // Broken ink marks, drifts and footprints.
  for (let i = 0; i < 460; i++) {
    const x = rand() * 18 - 9,
      z = rand() * 15 - 7
    shadow(
      x,
      z,
      0.02 + rand() * 0.15,
      0.004 + rand() * 0.012,
      i % 5 ? 0xd3e0e6 : 0x6d7b88,
    )
    if (i % 4 === 0) shadow(x + 0.08, z + 0.045, 0.05, 0.006, 0x8996a2)
  }
  for (let i = 0; i < 11; i++) {
    const z = 0.7 + i * 0.31,
      x = -0.92 - 0.24 * i + Math.sin(i * 0.48) * 0.33 + (i % 2) * 0.2
    shadow(x, z, 0.085, 0.118)
    shadow(x, z + 0.134, 0.066, 0.034)
  }
  // Snow-capped garden fence
  for (let side of [-1, 1]) {
    for (let y of [0.28, 0.62]) {
      box(0x9399a1, side * 5, y, -3.8, 6, 0.12, 0.08, 0.01, 0.009)
      box(snow, side * 5, y + 0.08, -3.8, 6, 0.06, 0.12, 0.025, 0.007)
    }
    for (let i = 0; i < 6; i++) {
      let x = side * (2 + i * 1.14)
      box(0x828993, x, 0.42, -3.7, 0.16, 0.84, 0.14, 0.02, 0.012)
      ball(snow, x, 0.84, -3.7, 0.13, 0.059, 0.12)
      ball(snow, x, 0.035, -3.52, 0.62, 0.19, 0.46, 0.006)
    }
  }
  // The figure uses paper white, neutral graphite shadows and solid ink.
  function localParts(transform, draw) {
    const offsets = Object.fromEntries(
      Object.entries(layers).map(([name, parts]) => [name, parts.length]),
    )
    draw()
    for (const [name, parts] of Object.entries(layers))
      for (const g of parts.slice(offsets[name])) transform(g)
  }
  // Capture a subset of the illustration for the combat skeleton, leaving
  // the original pose intact for the art viewer and fort editor.
  function checkpoint() {
    const offsets = Object.values(layers).map((list) => list.length)
    return () =>
      Object.entries(layers).map(([name, list], i) => [
        name,
        list.slice(offsets[i]),
      ])
  }
  function splitParts(draw) {
    const starts = Object.values(layers).map((list) => list.length)
    draw()
    return Object.entries(layers).map(([key, list], i) => [
      key,
      list.splice(starts[i]),
    ])
  }
  const X = -0.81
  const cast = checkpoint()
  shadow(X + 0.08, 0.03, 0.45, 0.135)
  function sweep(points, r, c = paper, w = 0.011) {
    const path = new T.CatmullRomCurve3(points.map((p) => new V(...p)))
    add(new T.TubeGeometry(path, 16, r, 12), c, 0, 0, 0, w)
  }
  function turned(profile, x, y, z, depth = 1, angle = 0) {
    const g = new T.LatheGeometry(
      profile.map((p) => new T.Vector2(...p)),
      32,
    )
    add(g.scale(1, 1, depth), paper, x, y, z, 0.013, [0, 0, angle])
  }
  // Curved ink legs and low white shoes.
  for (const s of [-1, 1]) {
    const x = X + s * 0.135
    sweep(
      [
        [X + s * 0.094, 0.683, 0],
        [x - 0.04, 0.38, 0.022],
        [x, 0.082, 0],
      ],
      0.032,
      black,
      0,
    )
    ball(paper, x - 0.036, 0.058, 0.038, 0.112, 0.06, 0.125, 0.013, 0.17)
    shadow(x - 0.03, 0.042, 0.138, 0.12, 0xa7b6c2)
  }
  const coatStart = checkpoint()
  ball(black, X, 0.679, 0, 0.165, 0.054, 0.12, 0)
  turned(
    [
      [0, 0],
      [0.16, 0],
      [0.166, 0.019],
      [0.159, 0.166],
      [0.136, 0.358],
      [0.1, 0.445],
      [0, 0.47],
    ],
    X,
    0.685,
    0,
    0.78,
    0.06,
  )
  const coat = coatStart()
  // Keep the thumb tucked against one continuous mitten silhouette.
  function mitten(x, y, z, angle, side) {
    localParts(
      (g) => g.rotateZ(angle).translate(x, y, z),
      () => {
        turned(
          [
            [0, 0],
            [0.042, 0],
            [0.057, 0.055],
            [0.057, 0.096],
            [0.049, 0.119],
            [0.032, 0.136],
            [0, 0.142],
          ],
          0,
          0,
          0,
          0.82,
        )
        ball(
          paper,
          side * 0.055,
          0.065,
          0.016,
          0.025,
          0.042,
          0.029,
          0.009,
          -side * 0.55,
        )
        rod(black, [0, -0.012, 0], [0, 0.021, 0], 0.056)
      },
    )
  }
  sweep(
    [
      [X + 0.075, 1.084, 0],
      [X + 0.21, 0.921, 0.01],
      [X + 0.25, 0.698, 0.042],
    ],
    0.034,
  )
  mitten(X + 0.25, 0.698, 0.042, Math.PI + 0.13, 1)
  {
    sweep(
      [
        [X - 0.119, 1.068, 0.014],
        [X - 0.275, 0.891, 0.081],
        [X - 0.395, 1.084, 0.151],
      ],
      0.034,
    )
    mitten(X - 0.395, 1.084, 0.151, 1.21, 1)
  }
  const ammoStart = checkpoint()
  {
    ball(paper, X - 0.485, 1.257, 0.151, 0.112, 0.112, 0.112, 0.011)
    for (let j = 0; j < 3; j++)
      stroke(
        [
          [X - 0.545 + j * 0.021, 1.243, 0.246 + j * 0.006],
          [X - 0.532 + j * 0.021, 1.223, 0.247 + j * 0.006],
        ],
        0.0035,
      )
  }
  const ammo = ammoStart()
  const scarfStart = checkpoint()
  // Scarf with ink bands and loose tassels.
  box(
    paper,
    X + 0.19,
    1.044,
    -0.102,
    0.398,
    0.085,
    0.046,
    0.019,
    0.012,
    [0, 0, -0.25],
  )
  for (let j = 0; j < 5; j++) {
    const x = X + 0.11 + j * 0.062
    box(
      black,
      x,
      1.064 - 0.0156 * j,
      -0.102,
      0.016,
      0.089,
      0.05,
      0.006,
      0,
      [0, 0, -0.25],
    )
  }
  for (let j = 0; j < 4; j++)
    rod(
      black,
      [X + 0.369, 0.961 + 0.022 * j, -0.101],
      [X + 0.449, 0.92 + 0.026 * j, -0.105],
      0.007,
    )
  ball(paper, X - 0.044, 1.128, 0, 0.158, 0.062, 0.139, 0.014, 0.07)
  for (const y of [1.084, 1.172]) {
    stroke(
      Array.from({ length: 17 }, (_, j) => {
        const a = (j * Math.PI) / 8
        return [
          X - 0.044 + 0.118 * Math.cos(a),
          y + 0.009 * Math.cos(a),
          0.104 * Math.sin(a),
        ]
      }),
      0.007,
    )
  }
  for (let j = -2; j <= 2; j++) {
    const x = j * 0.048
    stroke(
      [
        [-0.056 + X + x, 1.16, 0.119 - 0.28 * Math.abs(x)],
        [X - 0.044 + x, 1.127, 0.142 - 3 * x * x],
        [X - 0.03 + x, 1.095, 0.12 - 0.3 * Math.abs(x)],
      ],
      0.007,
    )
  }

  const scarf = scarfStart()
  const headStart = checkpoint()
  // Model the head in its own frame, then turn all ink and solids together.
  localParts(
    (g) =>
      g
        .rotateY(-0.49)
        .rotateZ(0.054)
        .translate(X - 0.087, 1.369, 0.026),
    () => {
      ball(paper, 0, 0, 0, 0.222, 0.224, 0.21, 0.014)
      for (let s of [-1, 1]) {
        ball(paper, s * 0.226, -0.01, 0, 0.055, 0.059, 0.049, 0.012)
        ball(black, s * 0.088, 0.044, 0.19, 0.015, 0.019, 0.016, 0)
      }
      // Long button nose and a wry expression.
      ball(paper, -0.014, -0.031, 0.237, 0.058, 0.047, 0.089, 0.012)
      stroke(
        [
          [-0.075, -0.121, 0.163],
          [-0.015, -0.139, 0.168],
          [0.058, -0.131, 0.164],
          [0.098, -0.105, 0.16],
        ],
        0.009,
        black,
        false,
      )
      turned(
        [
          [0, 0],
          [0.226, 0],
          [0.222, 0.045],
          [0.194, 0.102],
          [0.148, 0.153],
          [0.084, 0.185],
          [0, 0.195],
        ],
        0.005,
        0.094,
        0,
        0.962,
        -0.115,
      )
      turned(
        [
          [0, 0],
          [0.221, 0],
          [0.233, 0.012],
          [0.227, 0.052],
          [0.218, 0.061],
          [0, 0.061],
        ],
        0,
        0.082,
        0,
        0.96,
        -0.115,
      )
      for (const [height, radius] of [
        [0.085, 0.226],
        [0.14, 0.227],
      ]) {
        const band = new T.TorusGeometry(radius, 0.006, 6, 48)
        band.rotateX(Math.PI / 2).scale(1, 1, 0.96)
        add(
          band,
          black,
          (height - 0.082) * 0.115,
          height,
          0,
          0,
          [0, 0, -0.115],
          'lines',
          false,
        )
      }
      for (let j = 0; j < 28; j++) {
        const a = (j * tau) / 28
        stroke(
          [
            [
              0.229 * Math.sin(a),
              0.094 - 0.026 * Math.sin(a),
              0.22 * Math.cos(a),
            ],
            [
              0.23 * Math.sin(a) + 0.004,
              0.132 - 0.026 * Math.sin(a),
              0.219 * Math.cos(a),
            ],
          ],
          0.006,
        )
      }
      ball(paper, 0.047, 0.323, 0, 0.059, 0.058, 0.059, 0.012)
    },
  )
  const actors = [
    {
      x: X,
      z: 0,
      height: 1,
      waist: 0.68,
      baseX: X,
      body: coat,
      scarf,
      face: headStart(),
    },
  ]
  // The two other kids share an ink skeleton, with different builds and poses.
  function friend(x, z, height, yaw, glasses) {
    const all = checkpoint()
    {
      shadow(0, 0, 0.405, 0.15)
      const waist = glasses ? 0.52 : 0.645,
        width = glasses ? 0.22 : 0.17
      for (const s of [-1, 1]) {
        sweep(
          [
            [s * 0.11, waist, 0],
            [s * 0.149, waist * 0.54, 0.04],
            [s * 0.165, 0.07, 0],
          ],
          0.031,
          black,
          0,
        )
        ball(
          paper,
          s * 0.183,
          0.057,
          0.04,
          0.113,
          0.059,
          0.127,
          0.012,
          s * -0.12,
        )
      }
      const jacket = checkpoint()
      const h = 1.115 - waist
      turned(
        [
          [0, 0],
          [width, 0],
          [width + 0.006, 0.028],
          [width, h * 0.5],
          [0.153, h - 0.055],
          [0.09, h],
          [0, h],
        ],
        0,
        waist,
        0,
        0.81,
      )
      for (let j = 0; j < 3; j++)
        ball(
          black,
          0,
          waist + 0.107 + j * 0.112,
          width * 0.79,
          0.016,
          0.016,
          0.016,
          0,
        )
      ball(glasses ? black : paper, 0, 1.09, 0, 0.179, 0.068, 0.155, 0.011)
      const body = jacket()
      if (glasses) {
        // Hands clasped around a snowball.
        ball(paper, 0, 0.896, 0.294, 0.121, 0.12, 0.12, 0.012)
        for (let j = 0; j < 3; j++)
          stroke(
            [
              [-0.076 + j * 0.021, 0.904, 0.39 + j * 0.006],
              [-0.063 + j * 0.021, 0.884, 0.392 + j * 0.006],
            ],
            0.004,
          )
        for (const s of [-1, 1]) {
          sweep(
            [
              [s * 0.112, 1.02, 0],
              [s * 0.274, 0.816, 0.088],
              [s * 0.198, 0.813, 0.286],
            ],
            0.038,
          )
          mitten(s * 0.198, 0.813, 0.286, s * 1.01, s)
        }
      } else {
        sweep(
          [
            [0.125, 1.025, 0],
            [0.342, 1.078, 0.02],
            [0.407, 1.342, 0.06],
          ],
          0.035,
        )
        mitten(0.407, 1.342, 0.06, -0.29, -1)
        sweep(
          [
            [-0.12, 1.021, 0],
            [-0.273, 0.924, 0.098],
            [-0.294, 0.952, 0.253],
          ],
          0.035,
        )
        mitten(-0.294, 0.952, 0.253, -1.37, -1)
      }
      const faceStart = checkpoint()
      localParts(
        (g) => g.rotateZ(glasses ? -0.08 : 0.11).translate(0, 1.351, 0),
        () => {
          ball(paper, 0, 0, 0, glasses ? 0.253 : 0.229, 0.235, 0.219, 0.014)
          for (const s of [-1, 1]) {
            ball(black, s * 0.091, 0.018, 0.205, 0.015, 0.019, 0.016, 0)
            if (glasses) {
              ball(paper, s * 0.254, -0.008, 0, 0.044, 0.056, 0.044, 0.009)
              add(
                new T.TorusGeometry(0.078, 0.0095, 7, 32),
                black,
                s * 0.092,
                0.015,
                0.222,
              )
              stroke(
                [
                  [s * 0.165, 0.025, 0.222],
                  [s * 0.258, 0.041, 0.012],
                ],
                0.009,
                black,
                false,
              )
            } else {
              // Pigtails below quilted earmuffs.
              sweep(
                [
                  [s * 0.176, 0.009, -0.093],
                  [s * 0.214, -0.206, -0.078],
                  [s * 0.29, -0.302, -0.021],
                ],
                0.041,
                black,
                0,
              )
              ball(
                black,
                s * 0.297,
                -0.319,
                -0.018,
                0.054,
                0.065,
                0.038,
                0,
                -s * 0.65,
              )
              ball(paper, s * 0.244, 0.001, 0, 0.07, 0.105, 0.098, 0.013)
              ball(black, s * 0.304, 0.001, 0, 0.023, 0.065, 0.066, 0)
            }
          }
          if (glasses) {
            rod(black, [-0.018, 0.023, 0.222], [0.018, 0.023, 0.222], 0.009)
            ball(paper, 0, -0.045, 0.231, 0.04, 0.03, 0.038, 0.009)
            ball(black, 0, 0.144, -0.076, 0.268, 0.179, 0.214, 0)
            for (let j = 0; j < 12; j++) {
              const a = (j * tau) / 12
              ball(
                black,
                0.211 * Math.sin(a),
                0.144 + 0.042 * Math.cos(a) + 0.022 * Math.sin(4 * a),
                0.151 * Math.cos(a),
                0.077,
                0.089,
                0.081,
                0,
              )
            }
            stroke(
              [
                [-0.096, -0.101, 0.184],
                [-0.028, -0.139, 0.183],
                [0.056, -0.128, 0.181],
                [0.109, -0.093, 0.177],
              ],
              0.01,
              black,
              false,
            )
          } else {
            ball(black, 0, 0.035, -0.071, 0.244, 0.233, 0.191, 0)
            for (let s of [-1, 1])
              ball(
                black,
                s * 0.109,
                0.151,
                0.105,
                0.136,
                0.062,
                0.082,
                0,
                -s * 0.51,
              )
            sweep(
              [
                [-0.239, 0.025, 0],
                [-0.199, 0.193, 0],
                [0, 0.28, 0],
                [0.199, 0.193, 0],
                [0.239, 0.025, 0],
              ],
              0.018,
              paper,
              0.01,
            )
            ball(paper, 0, -0.038, 0.223, 0.036, 0.029, 0.041, 0.009)
            ball(black, 0, -0.119, 0.185, 0.066, 0.046, 0.017, 0)
            for (const s of [-1, 1])
              for (let j = 0; j < 3; j++)
                ball(
                  black,
                  s * (0.114 + 0.022 * j),
                  -0.052 + 0.014 * (j % 2),
                  0.188 - 0.016 * j,
                  0.007,
                  0.007,
                  0.007,
                  0,
                )
          }
        },
      )
      const copyParts = (parts) =>
        parts.map(([name, shapes]) => [name, shapes.map((g) => g.clone())])
      actors.push({
        x,
        z,
        height,
        waist,
        baseX: 0,
        body: copyParts(body),
        face: copyParts(faceStart()),
      })
      // Save the unrotated mesh data before baking the still illustration.
      for (const [, parts] of all())
        for (const g of parts) {
          g.scale(height, height, height).rotateY(yaw).translate(x, 0, z)
        }
    }
  }
  friend(-2.045, -0.5, 0.89, 0.39, true)
  friend(0.81, -0.625, 1.035, -0.31, false)
  const stillParts = cast()
  for (const [name, parts] of stillParts)
    layers[name].splice(-parts.length, parts.length)
  // Extra flankers only join Hard matches. Share the coat patterns while
  // giving each a separate face, silhouette and animation rig.
  function flanker(x, z, height, cap) {
    const coat = actors[cap ? 1 : 2]
    const face = splitParts(() =>
      localParts(
        (g) => g.rotateZ(0.11).translate(0, 1.351, 0),
        () => {
          ball(paper, 0, 0, 0, 0.23, 0.235, 0.219, 0.014)
          for (const s of [-1, 1]) {
            ball(black, s * 0.086, 0.015, 0.207, 0.015, 0.02, 0.015, 0)
            ball(paper, s * 0.232, -0.015, 0, 0.043, 0.055, 0.039, 0.009)
          }
          ball(paper, 0, -0.04, 0.22, 0.042, 0.034, 0.045, 0.008)
          stroke(
            [
              [-0.085, -0.104, 0.184],
              [0, -0.137, 0.18],
              [0.086, -0.095, 0.186],
            ],
            0.009,
            black,
            false,
          )
          if (cap) {
            ball(paper, 0, 0.15, 0, 0.249, 0.15, 0.229, 0.012)
            ball(black, 0, 0.096, 0, 0.261, 0.043, 0.237, 0)
            ball(paper, 0.056, 0.106, 0.205, 0.235, 0.022, 0.135, 0.009)
            ball(black, 0, 0.303, 0, 0.034, 0.022, 0.034, 0)
          } else {
            ball(black, 0, 0.112, -0.066, 0.247, 0.181, 0.212, 0)
            for (const s of [-1, 1]) {
              ball(black, s * 0.198, 0.247, -0.05, 0.115, 0.114, 0.118, 0)
              ball(
                black,
                s * 0.106,
                0.145,
                0.137,
                0.135,
                0.055,
                0.067,
                0,
                -s * 0.55,
              )
            }
            box(paper, 0, 0.131, 0.004, 0.493, 0.072, 0.456, 0.035, 0.009)
          }
        },
      ),
    )
    actors.push({
      x,
      z,
      height,
      waist: coat.waist,
      baseX: 0,
      body: coat.body,
      face,
    })
  }
  flanker(2.86, -0.21, 0.96, true)
  flanker(-3.48, -0.25, 1.06, false)
  const glove = splitParts(() => mitten(0, 0, 0, 0, 1))
  const shoe = splitParts(() =>
    ball(paper, 0, 0, 0, 0.112, 0.06, 0.125, 0.013, 0.1),
  )
  // Packed snow wall and returns
  shadow(0.89, -0.31, 1.67, 0.79)
  const wall = []
  layers.wall = []
  layers.border = []
  layers.wallInk = []
  const bricks = []
  function block(x, y, z, yaw) {
    box(
      snow,
      x,
      y,
      z,
      0.606,
      0.347,
      0.46,
      0.114,
      0.008,
      [rand() * 0.07, yaw, rand() * 0.09 - 0.045],
      true,
    )
    layers.wall.push(layers.solid.pop())
    const shape = layers.wall.at(-1)
    shape.computeBoundingBox()
    const bounds = shape.boundingBox.clone().expandByScalar(0.09)
    wall.push(bounds)
    layers.border.push(layers.hull.pop())
    if (!yaw)
      for (let i = 0; i < 3; i++) {
        let u = x - 0.185 + 0.023 * i
        stroke(
          [
            [u, y - 0.068, z + 0.242],
            [u + 0.034, y - 0.032 + rand() * 0.039, z + 0.24],
          ],
          0.003,
          0x647181,
        )
      }
    const marks = yaw ? [] : layers.lines.splice(-3)
    layers.wallInk.push(...marks)
    bricks.push({
      bounds,
      shape,
      border: layers.border.at(-1),
      marks,
      column: Math.round(x / 0.562) + ':' + Math.round(z / 0.535),
      y,
    })
  }
  for (let row = 0; row < 3; row++) {
    let y = 0.144 + row * 0.303
    for (let j = 0; j < 4; j++)
      block(
        -0.023 + j * 0.562 + (row % 2) * 0.103,
        y,
        -0.063 + 0.07 * Math.sin(j),
        0,
      )
    for (let x of [0, 1.68])
      for (let j = 0; j < (row === 2 ? 1 : 2); j++)
        block(x, y, -0.54 - j * 0.535, 1.57)
  }
  for (let x of [0.02, 1.678]) block(x, 1.035, -0.08, 0)
  for (let i = 0; i < 30; i++) {
    let x = rand() * 2.42 - 0.36
    ball(
      snow,
      x,
      0.013,
      0.17 + rand() * 0.09,
      0.05 + rand() * 0.15,
      0.03 + rand() * 0.059,
      0.09,
      0.004,
    )
  }
  // The illustrated splat belongs to the intact wall only.
  const decoration = splitParts(() => {
    for (let i = 0; i < 10; i++) {
      let a = (i * tau) / 10
      ball(
        snow,
        0.854 + 0.103 * Math.cos(a),
        0.536 + 0.103 * Math.sin(a),
        0.244,
        0.043 + rand() * 0.049,
        0.042,
        0.031,
        0.005,
        a,
      )
      ball(
        snow,
        0.854 + 0.228 * Math.cos(a),
        0.536 + 0.228 * Math.sin(a),
        0.243,
        0.012 + rand() * 0.019,
        0.018,
        0.02,
        0.004,
      )
    }
    ball(snow, 0.854, 0.536, 0.25, 0.129, 0.128, 0.055, 0)
  })
  // Pennant with a curved fold
  rod(black, [1.54, 0, -0.14], [1.72, 1.96, -0.14], 0.016)
  ball(black, 1.72, 1.96, -0.14, 0.031, 0.031, 0.031, 0)
  const flag = new T.BufferGeometry(),
    verts = []
  function edge(t, k) {
    return [
      1.71 + 0.55 * t - 0.025 * k * (1 - t),
      1.895 - 0.297 * k * (1 - t) - t * 0.102 + 0.048 * Math.sin(t * 6),
      -0.14 + 0.07 * Math.sin(t * 7),
    ]
  }
  for (let i = 0; i < 16; i++) {
    let a = i / 16,
      b = (i + 1) / 16
    verts.push(
      ...edge(a, 0),
      ...edge(a, 1),
      ...edge(b, 0),
      ...edge(b, 0),
      ...edge(a, 1),
      ...edge(b, 1),
    )
  }
  flag.setAttribute('position', new T.Float32BufferAttribute(verts, 3))
  flag.computeVertexNormals()
  add(flag, red, 0, 0, 0)
  for (let k of [0, 1])
    stroke(
      Array.from({ length: 17 }, (_, i) => edge(i / 16, k)),
      0.009,
      black,
      false,
    )
  // Snowball stash
  for (let [x, y, z] of [
    [0.15, 0.105, 0.53],
    [0.4, 0.11, 0.52],
    [0.28, 0.11, 0.33],
    [0.284, 0.302, 0.448],
    [-0.13, 0.109, 0.63],
  ]) {
    shadow(x, z, 0.158, 0.123)
    ball(snow, x, y, z, 0.127, 0.125, 0.122, 0.007)
  }
  // Shovel
  shadow(-2.08, 0, 0.37, 0.18)
  box(red, -2.11, 0.164, 0.01, 0.35, 0.395, 0.08, 0.039, 0.009, [0, 0, 0.21])
  for (let j = -1; j <= 1; j++)
    stroke(
      [
        [-2.09 + 0.086 * j, 0.067, 0.06],
        [-2.14 + 0.086 * j, 0.29, 0.06],
      ],
      0.007,
      0x8a271c,
    )
  rod(0xd9b686, [-2.14, 0.32, 0], [-2.282, 1, 0], 0.024, 0.007)
  for (let s of [-1, 1])
    rod(
      red,
      [-2.27, 0.961, 0],
      [-2.31 + s * 0.091, 1.11 + s * 0.017, 0],
      0.021,
      0.007,
    )
  rod(red, [-2.41, 1.087, 0], [-2.21, 1.13, 0], 0.026, 0.006)
  ball(snow, -2.03, 0, 0.106, 0.29, 0.069, 0.124, 0.005)
  const meshes = {}
  for (const [key, parts] of Object.entries(layers)) {
    const material = new T.MeshBasicMaterial(
      key === 'hull' || key === 'border'
        ? { side: T.BackSide, color: black }
        : { vertexColors: true, side: T.DoubleSide },
    )
    meshes[key] = new T.Mesh(mergeGeometries(parts), material)
    scene.add(meshes[key])
  }
  silhouette(meshes.wall, meshes.border, 1)
  const still = new T.Group()
  scene.add(still)
  function attach(parts, parent, pivot) {
    for (const [name, list] of parts) {
      if (!list.length) continue
      const g = mergeGeometries(list)
      g.translate(-pivot.x, -pivot.y, -pivot.z)
      const child = new T.Mesh(g, meshes[name].material)
      child.name = name
      parent.add(child)
    }
  }
  const splatter = new T.Group()
  attach(decoration, splatter, new V())
  scene.add(splatter)
  // Keep the three wall batches, rebuilding only on damage or round reset.
  function rebuildWall() {
    const parts = { wall: [], border: [], wallInk: [] }
    const heights = new Map()
    for (const brick of bricks) {
      const { bounds, shape, column, y, border, marks } = brick
      if (!wall.includes(bounds)) continue
      const row = heights.get(column) ?? 0
      heights.set(column, row + 1)
      const dy = y - (row === 3 ? 1.035 : 0.144 + row * 0.303)
      bounds
        .copy(shape.boundingBox)
        .expandByScalar(0.09)
        .translate(new V(0, -dy, meshes.wall.position.z))
      const settle = (g) => (dy ? g.clone().translate(0, -dy, 0) : g)
      parts.wall.push(settle(shape))
      parts.border.push(settle(border))
      parts.wallInk.push(...marks.map(settle))
    }
    for (const [name, list] of Object.entries(parts)) {
      const mesh = meshes[name]
      mesh.geometry.dispose()
      mesh.geometry = list.length
        ? mergeGeometries(list)
        : new T.BufferGeometry()
      mesh.visible = list.length > 0
    }
    splatter.visible = wall.length === bricks.length
  }
  function breakWall(bounds) {
    const index = wall.indexOf(bounds)
    if (index < 0) return
    wall.splice(index, 1)
    rebuildWall()
  }
  function resetWall(z = 0) {
    const offset = new V(0, 0, z - meshes.wall.position.z)
    for (const mesh of Object.values(meshes)) mesh.position.z = z
    splatter.position.z = z
    for (const bounds of wall) bounds.translate(offset)
    if (wall.length === bricks.length) return
    wall.splice(0, wall.length, ...bricks.map((b) => b.bounds))
    rebuildWall()
  }
  attach(stillParts, still, new V())
  function part(parts, pivot = new V()) {
    const group = new T.Group()
    attach(parts, group, pivot)
    return group
  }
  for (const actor of actors) {
    const { baseX, waist } = actor
    const pivot = new V(baseX, waist, 0)
    actor.torso = part(actor.body, pivot)
    actor.head = part(actor.face, new V(baseX, 1.115, 0))
    if (actor.scarf) actor.torso.add(part(actor.scarf, pivot))
  }
  const props = {
    glove: part(glove, new V(0, 0.075, 0)),
    shoe: part(shoe),
    ammo: part(ammo, new V(X - 0.485, 1.257, 0.151)),
  }
  function outline(mode) {
    still.traverse((child) => {
      if (child.name === 'hull') child.visible = mode === 0
      if (child.name === 'lines') child.visible = mode !== 2
    })
    meshes.border.visible = mode === 0
    meshes.hull.visible = mode === 0
    meshes.lines.visible = meshes.wallInk.visible = mode !== 2
  }
  return { outline, still, actors, props, wall, breakWall, resetWall }
}
