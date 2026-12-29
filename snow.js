import { silhouette } from './silhouette.js'
import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { columns, LEVELS, RISE, STEP } from './fort.js'

const ink = 0x20212b
function shaded(geometry) {
  const { normal: n } = geometry.attributes
  const colors = []
  for (let i = 0; i < n.count; i++) {
    const light = n.getY(i) * 0.82 - n.getX(i) * 0.48 + n.getZ(i) * 0.23
    const shade =
      light < -0.38 ? 1 : light < 0.01 ? 0.56 : light < 0.18 ? 0.22 : 0
    colors.push(1 - shade * 0.42, 0.99 - shade * 0.29, 0.95 - shade * 0.19)
  }
  geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  return new T.MeshBasicMaterial({ vertexColors: true })
}

export function snowPieces(scene) {
  const group = new T.Group()
  scene.add(group)
  const held = new T.Group()
  const cube = new RoundedBoxGeometry(0.186, 0.186, 0.186, 2, 0.014)
  const shell = new T.MeshBasicMaterial({ color: ink, side: T.BackSide })
  const edge = new T.Mesh(cube, shell)
  edge.scale.setScalar(1.046)
  held.add(new T.Mesh(cube, shaded(cube)), edge)
  const ghost = new T.Group()
  const shape = new T.BoxGeometry(STEP - 0.01, RISE - 0.008, STEP - 0.01)
  const fill = new T.MeshBasicMaterial({
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
  })
  const wire = new T.LineBasicMaterial()
  ghost.add(
    new T.Mesh(shape, fill),
    new T.LineSegments(new T.EdgesGeometry(shape), wire),
  )
  const marks = new T.Group()
  group.add(held, ghost, marks)
  const path = new T.Path()
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2
    path.absarc(
      i === 0 || i === 3 ? 0.12 : -0.12,
      i < 2 ? 0.12 : -0.12,
      0.044,
      a,
      a + Math.PI / 2,
    )
  }
  path.closePath()
  const footprint = new T.BufferGeometry().setFromPoints(path.getPoints(8))
  footprint.rotateX(-Math.PI / 2)
  for (const { x, z } of columns) {
    const line = new T.Line(
      footprint,
      new T.LineDashedMaterial({
        color: 0x416379,
        dashSize: 0.05,
        gapSize: 0.024,
      }),
    )
    line.computeLineDistances()
    line.position.set(x, 0.009, z)
    marks.add(line)
  }

  // Small overlapping shoulders, varying profiles and a common base hide the grid seams.
  const lump = new RoundedBoxGeometry(
    STEP + 0.043,
    RISE + 0.048,
    STEP + 0.041,
    4,
    0.13,
  )
  const p = lump.attributes.position
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i)
    p.setXYZ(
      i,
      x + 0.013 * Math.sin(y * 29 + z * 14),
      y + 0.016 * Math.sin(x * 18 + z * 13),
      z + 0.008 * Math.sin(y * 25 - x * 12),
    )
  }
  const capacity = columns.length * LEVELS
  const snow = new T.InstancedMesh(lump, shaded(lump), capacity)
  const outline = new T.InstancedMesh(lump, shell.clone(), capacity)
  silhouette(snow, outline, 2)
  let selected = -1
  function highlight(index, color = 0xff9766) {
    if (selected === index) return
    if (selected >= 0) snow.setColorAt(selected, new T.Color(0xffffff))
    selected = index
    if (index >= 0) snow.setColorAt(index, new T.Color(color))
    snow.instanceColor.needsUpdate = true
  }
  function pick(raycaster) {
    return raycaster.intersectObject(snow, false)[0]?.instanceId ?? -1
  }
  const patch = new T.CircleGeometry(0.22, 24).rotateX(-Math.PI / 2)
  const shadows = new T.InstancedMesh(
    patch,
    new T.MeshBasicMaterial({ color: 0xc3d4df }),
    columns.length,
  )
  const hatch = []
  for (let i = 0; i < 3; i++) {
    const x = -0.105 + i * 0.024
    hatch.push(x, -0.052, 0.211, x + 0.032, -0.008 - i * 0.004, 0.211)
  }
  const lines = new T.BufferGeometry()
  lines.setAttribute('position', new T.Float32BufferAttribute(hatch, 3))
  const inkMarks = new T.LineSegments(
    new T.BufferGeometry(),
    new T.LineBasicMaterial({ color: 0x77889a }),
  )
  const strokes = new T.BufferAttribute(
    new Float32Array(hatch.length * capacity),
    3,
  )
  inkMarks.geometry.setAttribute('position', strokes)
  group.add(snow, outline, shadows, inkMarks)
  const pose = new T.Object3D()
  function instance(mesh) {
    pose.updateMatrix()
    mesh.setMatrixAt(mesh.count++, pose.matrix)
    mesh.instanceMatrix.needsUpdate = true
    mesh.boundingSphere = null
  }
  function clear() {
    highlight(-1)
    snow.count = outline.count = shadows.count = 0
    inkMarks.geometry.setDrawRange(0, 0)
    for (const mark of marks.children) mark.visible = true
  }
  function place({ center, key, column, level }) {
    if (level === 0) {
      marks.children[column].visible = false
      pose.position.set(center.x + 0.036, 0.005, center.z + 0.023)
      pose.rotation.set(0, 0, 0)
      pose.scale.set(1.13, 1, 0.98)
      instance(shadows)
    }
    pose.position.copy(center)
    pose.position.x += 0.011 * Math.sin(key * 2)
    pose.rotation.set(
      0.047 * Math.sin(key),
      0.074 * Math.cos(key),
      0.053 * Math.sin(key * 3.4),
    )
    pose.scale.set(1, 1 + 0.027 * Math.sin(key * 1.8), 1)
    instance(snow)
    const v = new T.Vector3()
    for (let i = 0; i < hatch.length / 3; i++) {
      v.fromBufferAttribute(lines.attributes.position, i).applyMatrix4(
        pose.matrix,
      )
      strokes.setXYZ((snow.count - 1) * 6 + i, v.x, v.y, v.z)
    }
    strokes.needsUpdate = true
    inkMarks.geometry.setDrawRange(0, snow.count * 6)
    inkMarks.geometry.boundingSphere = null
    pose.scale.multiplyScalar(1.038)
    instance(outline)
  }
  clear()
  held.visible = ghost.visible = group.visible = false
  function preview(target, valid) {
    ghost.visible = !!target
    if (!target) return
    ghost.position.copy(target.center)
    fill.color.setHex(valid ? 0x3fc6e9 : 0xff6842)
    wire.color.setHex(valid ? 0x075b78 : 0xa63120)
  }
  return { group, marks, held, preview, place, clear, pick, highlight }
}
