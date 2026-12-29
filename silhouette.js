import * as T from 'three'

// Mark the entire visible fort before drawing any of its expanded shells.
// Only the portion outside that shared silhouette gets ink, in either eye.
export function silhouette(snow, outline, ref) {
  snow.renderOrder = 1
  outline.renderOrder = 2
  Object.assign(snow.material, {
    stencilWrite: true,
    stencilRef: ref,
    stencilZPass: T.ReplaceStencilOp,
  })
  Object.assign(outline.material, {
    side: T.FrontSide,
    stencilWrite: true,
    stencilRef: ref,
    stencilFunc: T.NotEqualStencilFunc,
  })
}
