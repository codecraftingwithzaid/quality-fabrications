import * as THREE from 'three'
import { eulerToM3, round } from '../model/math'
import { profileHole, profileKey, profileOutline } from '../model/profiles'
import { insetPolygon, memberBasis } from '../model/shapes'
import type { Part, PartShape, V2, V3 } from '../model/types'
import type { StudioMaterial } from '../types'

/**
 * three.js geometry for generated parts. Model units are millimetres with Z up; the viewport wraps
 * everything in a group that converts to metres and Y up. Geometries are shared by key so identical
 * parts are drawn with one InstancedMesh.
 */
export function geometryKey(shape: PartShape): string {
  switch (shape.type) {
    case 'member': {
      const l = round(Math.hypot(shape.end[0] - shape.start[0], shape.end[1] - shape.start[1], shape.end[2] - shape.start[2]), 0.5)
      return `m|${profileKey(shape.profile)}|${l}`
    }
    case 'box':
      return `b|${shape.size.map((s) => round(s, 0.5)).join('x')}`
    case 'cylinder':
      return `c|${round(shape.radius, 0.1)}|${round(Math.hypot(shape.end[0] - shape.start[0], shape.end[1] - shape.start[1], shape.end[2] - shape.start[2]), 0.5)}`
    case 'prism':
      return `p|${shape.outline.map((p) => `${round(p[0], 0.5)},${round(p[1], 0.5)}`).join(';')}|${round(shape.height, 0.5)}`
    case 'loft': {
      const ring = (r: V2[]) => r.map((p) => `${round(p[0], 0.5)},${round(p[1], 0.5)}`).join(';')
      return `l|${ring(shape.bottom)}|${ring(shape.top)}|${round(shape.height, 0.5)}|${round(shape.wall ?? 0, 0.1)}|${shape.open ? 1 : 0}`
    }
  }
}

/** Ruled solid or shell between two polygons (local Z up). Round lofts get smooth side normals. */
function loftGeometry(shape: Extract<PartShape, { type: 'loft' }>): THREE.BufferGeometry {
  const n = shape.bottom.length
  const h = Math.max(0.5, shape.height)
  const smooth = n >= 12
  const pos: number[] = []
  const idx: number[] = []
  const v = (p: V2, z: number) => {
    pos.push(p[0], p[1], z)
    return pos.length / 3 - 1
  }
  const side = (a: V2[], b: V2[], flip: boolean) => {
    if (smooth) {
      const ia = a.map((p) => v(p, 0))
      const ib = b.map((p) => v(p, h))
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n
        if (flip) idx.push(ia[i]!, ib[j]!, ia[j]!, ia[i]!, ib[i]!, ib[j]!)
        else idx.push(ia[i]!, ia[j]!, ib[j]!, ia[i]!, ib[j]!, ib[i]!)
      }
      return
    }
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n
      const q = [v(a[i]!, 0), v(a[j]!, 0), v(b[j]!, h), v(b[i]!, h)]
      if (flip) idx.push(q[0]!, q[2]!, q[1]!, q[0]!, q[3]!, q[2]!)
      else idx.push(q[0]!, q[1]!, q[2]!, q[0]!, q[2]!, q[3]!)
    }
  }
  const cap = (ring: V2[], z: number, up: boolean) => {
    const c: V2 = [ring.reduce((t, p) => t + p[0], 0) / n, ring.reduce((t, p) => t + p[1], 0) / n]
    const ic = v(c, z)
    const ir = ring.map((p) => v(p, z))
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n
      if (up) idx.push(ic, ir[i]!, ir[j]!)
      else idx.push(ic, ir[j]!, ir[i]!)
    }
  }
  const rim = (o: V2[], inn: V2[], z: number, up: boolean) => {
    const io = o.map((p) => v(p, z))
    const ii = inn.map((p) => v(p, z))
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n
      if (up) idx.push(io[i]!, io[j]!, ii[j]!, io[i]!, ii[j]!, ii[i]!)
      else idx.push(io[i]!, ii[j]!, io[j]!, io[i]!, ii[i]!, ii[j]!)
    }
  }
  side(shape.bottom, shape.top, false)
  const wall = shape.wall ?? 0
  if (wall > 0) {
    const ib = insetPolygon(shape.bottom, wall)
    const it = insetPolygon(shape.top, wall)
    side(ib, it, true)
    rim(shape.bottom, ib, 0, false)
    rim(shape.top, it, h, true)
  } else if (!shape.open) {
    cap(shape.bottom, 0, false)
    cap(shape.top, h, true)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

function boxWithMmUv(sx: number, sy: number, sz: number) {
  const g = new THREE.BoxGeometry(sx, sy, sz)
  const uv = g.getAttribute('uv') as THREE.BufferAttribute
  const dims: [number, number][] = [[sz, sy], [sz, sy], [sx, sz], [sx, sz], [sx, sy], [sx, sy]]
  for (let face = 0; face < 6; face++)
    for (let v = 0; v < 4; v++) {
      const i = face * 4 + v
      uv.setXY(i, uv.getX(i) * dims[face]![0], uv.getY(i) * dims[face]![1])
    }
  uv.needsUpdate = true
  return g
}

/** Geometry in the part's local frame (see partMatrix). */
export function buildGeometry(shape: PartShape): THREE.BufferGeometry {
  switch (shape.type) {
    case 'member': {
      const l = Math.max(0.5, Math.hypot(shape.end[0] - shape.start[0], shape.end[1] - shape.start[1], shape.end[2] - shape.start[2]))
      const outline = profileOutline(shape.profile)
      const s = new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y)))
      const hole = profileHole(shape.profile)
      if (hole) s.holes.push(new THREE.Path(hole.map(([x, y]) => new THREE.Vector2(x, y))))
      const g = new THREE.ExtrudeGeometry(s, { depth: l, bevelEnabled: false, curveSegments: 8 })
      g.computeVertexNormals()
      return g
    }
    case 'box':
      return boxWithMmUv(Math.max(0.5, shape.size[0]), Math.max(0.5, shape.size[1]), Math.max(0.5, shape.size[2]))
    case 'cylinder': {
      const l = Math.max(0.5, Math.hypot(shape.end[0] - shape.start[0], shape.end[1] - shape.start[1], shape.end[2] - shape.start[2]))
      const g = new THREE.CylinderGeometry(shape.radius, shape.radius, l, shape.radius > 60 ? 28 : 14)
      g.rotateX(Math.PI / 2)
      g.translate(0, 0, l / 2)
      return g
    }
    case 'prism': {
      const s = new THREE.Shape(shape.outline.map(([x, y]) => new THREE.Vector2(x, y)))
      return new THREE.ExtrudeGeometry(s, { depth: Math.max(0.5, shape.height), bevelEnabled: false })
    }
    case 'loft':
      return loftGeometry(shape)
  }
}

/** Local → model transform for a part (millimetres). */
export function partMatrix(shape: PartShape, out = new THREE.Matrix4()): THREE.Matrix4 {
  switch (shape.type) {
    case 'member': {
      const { u, v, w } = memberBasis(shape.start, shape.end, shape.roll)
      return out.set(v[0], w[0], u[0], shape.start[0], v[1], w[1], u[1], shape.start[1], v[2], w[2], u[2], shape.start[2], 0, 0, 0, 1)
    }
    case 'cylinder': {
      const { u, v, w } = memberBasis(shape.start, shape.end, 0)
      return out.set(v[0], w[0], u[0], shape.start[0], v[1], w[1], u[1], shape.start[1], v[2], w[2], u[2], shape.start[2], 0, 0, 0, 1)
    }
    case 'box': {
      const m = eulerToM3(shape.rotation)
      return out.set(m[0], m[1], m[2], shape.center[0], m[3], m[4], m[5], shape.center[1], m[6], m[7], m[8], shape.center[2], 0, 0, 0, 1)
    }
    case 'prism':
    case 'loft': {
      const m = eulerToM3(shape.rotation)
      return out.set(m[0], m[1], m[2], shape.origin[0], m[3], m[4], m[5], shape.origin[1], m[6], m[7], m[8], shape.origin[2], 0, 0, 0, 1)
    }
  }
}

/* ------------------------------------------------------------ Materials */
const textureCache = new Map<string, THREE.Texture>()
export function proceduralTexture(kind: StudioMaterial['visual']['texture']): THREE.Texture | null {
  if (kind === 'none' || typeof document === 'undefined') return null
  const hit = textureCache.get(kind)
  if (hit) return hit
  const c = document.createElement('canvas')
  c.width = c.height = 256
  const g = c.getContext('2d')!
  g.fillStyle = '#ffffff'
  g.fillRect(0, 0, 256, 256)
  const rand = mulberry(kind.length * 977)
  if (kind === 'trapezoidal' || kind === 'corrugated') {
    const ribs = kind === 'trapezoidal' ? 5 : 12
    for (let i = 0; i < 256; i++) {
      const t = (i / 256) * ribs
      const f = t - Math.floor(t)
      const shade = kind === 'trapezoidal' ? (f < 0.18 ? 0.72 : f < 0.26 ? 0.86 : f > 0.92 ? 0.9 : 1) : 0.82 + 0.18 * Math.cos(f * Math.PI * 2)
      g.fillStyle = `rgb(${Math.round(shade * 255)},${Math.round(shade * 255)},${Math.round(shade * 255)})`
      g.fillRect(0, 255 - i, 256, 1)
    }
  } else if (kind === 'brushed') {
    for (let i = 0; i < 1400; i++) {
      const y = rand() * 256
      const s = 210 + rand() * 45
      g.strokeStyle = `rgba(${s},${s},${s},0.6)`
      g.beginPath()
      g.moveTo(0, y)
      g.lineTo(256, y + rand() * 2 - 1)
      g.stroke()
    }
  } else if (kind === 'spangle') {
    for (let i = 0; i < 90; i++) {
      const s = 205 + rand() * 50
      g.fillStyle = `rgb(${s},${s},${s})`
      g.beginPath()
      const x = rand() * 256
      const y = rand() * 256
      for (let k = 0; k < 6; k++) g.lineTo(x + Math.cos((k / 6) * Math.PI * 2 + rand()) * (12 + rand() * 18), y + Math.sin((k / 6) * Math.PI * 2 + rand()) * (12 + rand() * 18))
      g.fill()
    }
  } else if (kind === 'checker') {
    g.fillStyle = '#d4d4d4'
    for (let x = 0; x < 256; x += 32) for (let y = 0; y < 256; y += 32) {
      g.save()
      g.translate(x + ((y / 32) % 2) * 16 + 8, y + 16)
      g.rotate(Math.PI / 4)
      g.fillRect(-10, -2.5, 20, 5)
      g.restore()
    }
  } else if (kind === 'concrete') {
    for (let i = 0; i < 4000; i++) {
      const s = 200 + rand() * 55
      g.fillStyle = `rgb(${s},${s},${s})`
      g.fillRect(rand() * 256, rand() * 256, 1 + rand() * 2, 1 + rand() * 2)
    }
  }
  const tex = new THREE.CanvasTexture(c)
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  tex.repeat.set(1 / 1000, 1 / 1000)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  textureCache.set(kind, tex)
  return tex
}
function mulberry(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const FALLBACK: StudioMaterial['visual'] = { colour: '#8a8f96', finish: 'matte', texture: 'none', roughness: 0.6, metalness: 0.3, opacity: 1 }
export function visualFor(part: Pick<Part, 'materialId' | 'finishId' | 'colour'>, materials: Map<string, StudioMaterial>) {
  const base = materials.get(part.materialId)?.visual ?? FALLBACK
  const finish = part.finishId ? materials.get(part.finishId)?.visual : undefined
  const v = finish ? { ...base, colour: finish.colour, roughness: finish.roughness, metalness: finish.metalness, texture: finish.texture === 'none' ? base.texture : finish.texture } : base
  return part.colour ? { ...v, colour: part.colour } : v
}
export const visualKey = (v: StudioMaterial['visual']) => `${v.colour}|${v.roughness}|${v.metalness}|${v.opacity}|${v.texture}`

export function makeMaterial(v: StudioMaterial['visual']): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ color: new THREE.Color(v.colour), roughness: v.roughness, metalness: v.metalness, transparent: v.opacity < 1, opacity: v.opacity, side: v.opacity < 1 ? THREE.DoubleSide : THREE.FrontSide, map: proceduralTexture(v.texture) })
  m.userData.baseOpacity = v.opacity
  return m
}

export const toWorld = (p: V3): [number, number, number] => [p[0] / 1000, p[2] / 1000, -p[1] / 1000]
export const toModel = (p: { x: number; y: number; z: number }): V3 => [p.x * 1000, -p.z * 1000, p.y * 1000]
