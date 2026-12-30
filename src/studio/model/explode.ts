/**
 * Converting generated geometry into free elements: one part (Detach) or a whole assembly
 * (Explode). The free copies keep the geometry, material and layer, but no longer follow parameters.
 */
import { LAYER } from './constants'
import { applyM3, axisAngleM3, cross, dist, dot, eulerToM3, m3ToEuler, norm, sub } from './math'
import type { DesignModel, Element, Generated, Part, V3 } from './types'

/** A free element with the geometry of a generated part. */
export function elementFromPart(part: Part, id: string, name = part.label): Element {
  const common = { id, name, category: part.category, layerId: LAYER.custom, visible: !part.hidden, locked: false, metadata: { fromPart: part.id } as Record<string, string>, materialId: part.materialId, finishId: part.finishId, colour: part.colour }
  const sh = part.shape
  switch (sh.type) {
    case 'member':
      return { ...common, kind: 'member', start: sh.start, end: sh.end, profile: sh.profile, roll: sh.roll }
    case 'box':
      return { ...common, kind: 'box', position: sub(sh.center, applyM3(eulerToM3(sh.rotation), [0, 0, sh.size[2] / 2])), rotation: sh.rotation, size: sh.size }
    case 'cylinder': {
      const axis = norm(sub(sh.end, sh.start))
      const z: V3 = [0, 0, 1]
      const c = cross(z, axis)
      const rotation: V3 = Math.hypot(...c) < 1e-9 ? [dot(z, axis) < 0 ? 180 : 0, 0, 0] : m3ToEuler(axisAngleM3(norm(c), Math.acos(Math.max(-1, Math.min(1, dot(z, axis))))))
      return { ...common, kind: 'cylinder', position: sh.start, rotation, radius: sh.radius, height: dist(sh.start, sh.end) }
    }
    case 'prism':
      return { ...common, kind: 'prism', position: sh.origin, rotation: sh.rotation, outline: sh.outline, height: sh.height }
    case 'loft':
      return { ...common, kind: 'loft', position: sh.origin, rotation: sh.rotation, bottom: sh.bottom, top: sh.top, height: sh.height, wall: sh.wall, open: sh.open }
  }
}

/**
 * Replaces an assembly with free elements built from its generated parts, grouped under the
 * assembly name. Returns null when the element is not an assembly or generated nothing.
 */
export function explodeAssembly(model: DesignModel, gen: Generated, elementId: string, newId: (kind: 'element' | 'group') => string): { model: DesignModel; ids: string[]; groupId: string } | null {
  const el = model.elements.find((e) => e.id === elementId)
  if (!el || el.kind !== 'assembly') return null
  const parts = gen.parts.filter((p) => p.elementId === elementId)
  if (!parts.length) return null
  const groupId = newId('group')
  const free = parts.map((p): Element => {
    const e = elementFromPart(p, newId('element'), p.label)
    return { ...e, layerId: el.layerId, groupId, visible: el.visible && !p.hidden, locked: el.locked, metadata: { ...el.metadata, explodedFrom: `${el.family} v${el.familyVersion}`, fromPart: p.id } }
  })
  const at = model.elements.findIndex((e) => e.id === elementId)
  const elements = [...model.elements.slice(0, at), ...free, ...model.elements.slice(at + 1)]
  const groups = el.groupId ? model.groups : [...model.groups, { id: groupId, name: el.name }]
  // An assembly that was already in a group keeps its parts in that group.
  const regrouped = el.groupId ? elements.map((e) => (e.groupId === groupId ? { ...e, groupId: el.groupId } : e)) : elements
  return { model: { ...model, elements: regrouped, groups }, ids: free.map((e) => e.id), groupId: el.groupId ?? groupId }
}
