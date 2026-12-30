import * as THREE from 'three'
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js'
import { STLExporter } from 'three/addons/exporters/STLExporter.js'
import type { Generated } from '../model/types'
import type { StudioMaterial } from '../types'
import { buildGeometry, partMatrix, visualFor } from './three-geometry'

/** Builds a plain scene (no instancing) from the generated parts. Units: mm, Z up. */
function buildScene(gen: Generated, materials: StudioMaterial[]) {
  const map = new Map(materials.map((m) => [m.id, m]))
  const scene = new THREE.Scene()
  const root = new THREE.Group()
  root.name = 'model'
  const mats = new Map<string, THREE.MeshStandardMaterial>()
  const geos = new Map<string, THREE.BufferGeometry>()
  for (const p of gen.parts) {
    if (p.hidden) continue
    const v = visualFor(p, map)
    let mat = mats.get(v.colour + v.opacity)
    if (!mat) {
      mat = new THREE.MeshStandardMaterial({ color: new THREE.Color(v.colour), roughness: v.roughness, metalness: v.metalness, transparent: v.opacity < 1, opacity: v.opacity })
      mat.name = map.get(p.materialId)?.name ?? p.materialId
      mats.set(v.colour + v.opacity, mat)
    }
    const g = buildGeometry(p.shape)
    geos.set(p.id, g)
    const mesh = new THREE.Mesh(g, mat)
    mesh.name = p.label
    mesh.userData = { id: p.id, category: p.category }
    mesh.applyMatrix4(partMatrix(p.shape))
    root.add(mesh)
  }
  scene.add(root)
  return { scene, root, dispose: () => [...geos.values()].forEach((g) => g.dispose()) }
}

export async function exportModel(kind: 'stl' | 'glb', gen: Generated, materials: StudioMaterial[]): Promise<Blob> {
  const { scene, root, dispose } = buildScene(gen, materials)
  try {
    if (kind === 'stl') {
      scene.updateMatrixWorld(true)
      const data = new STLExporter().parse(scene, { binary: true }) as unknown as DataView
      return new Blob([data.buffer as ArrayBuffer], { type: 'model/stl' })
    }
    // glTF is metres, Y up.
    root.scale.setScalar(0.001)
    root.rotation.x = -Math.PI / 2
    scene.updateMatrixWorld(true)
    const result = await new GLTFExporter().parseAsync(scene, { binary: true })
    return new Blob([result as ArrayBuffer], { type: 'model/gltf-binary' })
  } finally {
    dispose()
  }
}
