import { describe, expect, it } from 'vitest'
import { newModel } from '../model/defaults'
import { FAMILY_LIST } from '../model/families'
import { generate } from '../model/generate'
import { stableStringify } from '../model/serialize'
import { shapeCorners } from '../model/shapes'
import type { AssemblyElement, DesignModel, FamilyParams } from '../model/types'

const model = (family: string, params: FamilyParams, at: [number, number, number] = [0, 0, 0], rot: [number, number, number] = [0, 0, 0]): DesignModel => {
  const el: AssemblyElement = { id: 'a1', name: 'Test', category: 'custom', layerId: 'ly-components', visible: true, locked: false, metadata: {}, kind: 'assembly', family, familyVersion: 1, position: at, rotation: rot, params }
  return { ...newModel(null), elements: [el] }
}

describe('family contract (every registered family)', () => {
  for (const fam of FAMILY_LIST) {
    describe(fam.id, () => {
      it('generates its defaults without errors, with unique stable ids', () => {
        const g1 = generate(model(fam.id, {}))
        const g2 = generate(model(fam.id, {}))
        expect(g1.issues.filter((i) => i.severity === 'error').map((i) => i.message)).toEqual([])
        expect(g1.parts.length).toBeGreaterThan(0)
        const ids = g1.parts.map((p) => p.id)
        expect(new Set(ids).size).toBe(ids.length)
        expect(ids.filter((id) => id.includes('#'))).toEqual([])
        expect(stableStringify(g1.parts)).toBe(stableStringify(g2.parts))
        for (const p of g1.parts) for (const c of shapeCorners(p.shape)) expect(c.every(Number.isFinite), `${p.id} has a non-finite corner`).toBe(true)
        expect(g1.assemblies?.a1?.family).toBe(fam.id)
      })
      it('moves every part exactly with the element', () => {
        const a = generate(model(fam.id, {}))
        const b = generate(model(fam.id, {}, [1000, 2000, 300]))
        a.parts.forEach((p, i) => {
          const ca = shapeCorners(p.shape)
          const cb = shapeCorners(b.parts[i]!.shape)
          ca.forEach((c, k) => {
            expect(cb[k]![0] - c[0]).toBeCloseTo(1000, 6)
            expect(cb[k]![1] - c[1]).toBeCloseTo(2000, 6)
            expect(cb[k]![2] - c[2]).toBeCloseTo(300, 6)
          })
        })
      })
      it('builds every option and both ends of every range without crashing', () => {
        for (const f of fam.schema) {
          const values: FamilyParams[keyof FamilyParams][] = f.type === 'choice' ? f.options.map((o) => o.value) : f.type === 'boolean' ? [true, false] : f.type === 'profile' || f.type === 'material' ? [] : [f.min, f.max]
          for (const v of values) {
            const g = generate(model(fam.id, { [f.key]: v as never }))
            const crash = g.issues.find((i) => i.message.includes('could not be generated'))
            expect(crash, `${fam.id}.${f.key} = ${String(v)}`).toBeUndefined()
          }
        }
      })
      it('rejects impossible input with a message', () => {
        const numeric = fam.schema.find((f) => f.type === 'length')
        if (!numeric) return
        const g = generate(model(fam.id, { [numeric.key]: -5 }))
        const errors = g.issues.filter((i) => i.severity === 'error')
        expect(errors.length + (g.parts.length ? 0 : 1)).toBeGreaterThan(0)
      })
      it('documents its limitations and never claims adequacy', () => {
        expect(fam.notes.length).toBeGreaterThan(0)
        const text = [fam.label, fam.description, ...fam.notes, ...fam.schema.map((f) => `${f.label} ${f.help ?? ''}`)].join(' ')
        expect(text).not.toMatch(/\b(safe|compliant|complies|certified|approved for|rated (for|to)|capacity of|designed to)\b/i)
      })
    })
  }
})
