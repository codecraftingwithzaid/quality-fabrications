/**
 * Backward-compatibility guard. The fixtures were written from the generator as it was before the
 * template library work started (`UPDATE_GOLDEN=1 npx vitest run golden` rewrites them, which
 * should only ever happen on purpose). Every later change must leave these outputs identical.
 */
import { describe, expect, it } from 'vitest'
import { autoDims } from '../model/dimensions'
import { generate } from '../model/generate'
import { parseModel, sha256, stableStringify } from '../model/serialize'
import type { DesignModel, ViewKey } from '../model/types'
import { projectView } from '../model/views'

const env = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env ?? {}
const UPDATE = env.UPDATE_GOLDEN === '1'
const fixtures = import.meta.glob('./fixtures/*.json', { eager: true, import: 'default' }) as Record<string, unknown>
const DIR = 'src/studio/__tests__/fixtures'
const VIEWS: ViewKey[] = ['floor', 'top', 'front', 'left', 'section']

/** Only the fields that existed when the fixtures were taken, so new optional outputs do not count. */
export async function goldenOf(model: DesignModel) {
  const g = generate(model)
  const out: { gen: string; parts: number; dims: Record<string, string>; prims: Record<string, string> } = { gen: await sha256(stableStringify({ parts: g.parts, grids: g.grids, key: g.key, bounds: g.bounds, issues: g.issues })), parts: g.parts.length, dims: {}, prims: {} }
  for (const v of VIEWS) {
    out.dims[v] = await sha256(stableStringify(autoDims(g, model, v)))
    out.prims[v] = await sha256(stableStringify(projectView(g, model, v)))
  }
  return out
}

async function write(name: string, data: unknown) {
  const fs = (await import(/* @vite-ignore */ ['node', 'fs'].join(':'))) as { writeFileSync(p: string, d: string): void; mkdirSync(p: string, o?: object): void }
  fs.mkdirSync(DIR, { recursive: true })
  fs.writeFileSync(`${DIR}/${name}`, JSON.stringify(data, null, 1) + '\n')
}

describe('golden outputs (generator unchanged for existing designs)', () => {
  it('reproduces every stored model exactly', async () => {
    if (UPDATE) {
      const { buildGoldenInputs } = await import('./fixtures/golden-inputs')
      const inputs = buildGoldenInputs()
      await write('golden-inputs.json', inputs)
      const hashes: Record<string, unknown> = {}
      for (const [name, model] of Object.entries(inputs.models)) hashes[name] = await goldenOf(model)
      await write('golden-hashes.json', hashes)
      await write('legacy-templates.json', inputs.templates)
      return
    }
    const inputs = fixtures['./fixtures/golden-inputs.json'] as { models: Record<string, unknown> } | undefined
    const hashes = fixtures['./fixtures/golden-hashes.json'] as Record<string, Awaited<ReturnType<typeof goldenOf>>> | undefined
    expect(inputs, 'golden-inputs.json is missing').toBeTruthy()
    expect(hashes, 'golden-hashes.json is missing').toBeTruthy()
    const names = Object.keys(inputs!.models)
    expect(names.length).toBeGreaterThanOrEqual(15)
    for (const name of names) {
      const parsed = parseModel(inputs!.models[name])
      expect(parsed.ok, `${name} no longer parses`).toBe(true)
      if (!parsed.ok) continue
      expect(await goldenOf(parsed.model), `${name} generates differently`).toEqual(hashes![name])
    }
  })
})
