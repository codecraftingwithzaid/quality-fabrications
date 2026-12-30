/** Inputs for the parameters of a parametric family, generated from its schema. */
import { Checkbox, Switch } from '@/components/ui/controls'
import { NativeSelect } from '@/components/ui/input'
import type { FamilyDef } from '../model/families'
import type { ParamField } from '../model/families/types'
import type { DisplayUnit, FamilyParams, ParamValue, Profile } from '../model/types'
import { useStudio } from '../store/studio-store'
import type { PresetCategory } from '../types'
import { NumberInput, ParamRow } from './fields'
import { ProfileField } from './profile-field'

const presetCategoryFor = (key: string): PresetCategory => {
  const k = key.toLowerCase()
  if (/leg|post|column|upright|mast|stanchion/.test(k)) return 'column'
  if (/brace|bracing|tie|diag/.test(k)) return 'bracing'
  if (/purlin/.test(k)) return 'purlin'
  if (/rafter/.test(k)) return 'rafter'
  if (/chord|web|truss/.test(k)) return 'truss'
  if (/rail|handrail/.test(k)) return 'handrail'
  return 'beam'
}
const isProfile = (v: unknown): v is Profile => !!v && typeof v === 'object' && 'shape' in (v as object)

/**
 * Fields grouped as the family defines them; fields that depend on another value appear only when
 * it applies. In the template editor, `exposed` and `onExpose` choose which fields New Design asks for.
 */
export function FamilyFields({ family, params, onChange, disabled, lengthUnit = 'mm', exposed, onExpose }: { family: FamilyDef; params: FamilyParams; onChange: (key: string, value: ParamValue | Profile) => void; disabled?: boolean; lengthUnit?: DisplayUnit; exposed?: Set<string>; onExpose?: (field: ParamField, on: boolean) => void }) {
  const materials = useStudio((s) => s.materials)
  const presets = useStudio((s) => s.components)
  const values: FamilyParams = { ...family.defaults, ...params }
  const visible = family.schema.filter((f) => !f.when || f.when.is.includes(values[f.when.key] as ParamValue))
  const groups = [...new Set(visible.map((f) => f.group))]
  const control = (f: ParamField) => {
    const v = values[f.key]
    switch (f.type) {
      case 'length':
        return <NumberInput size="sm" unit={lengthUnit} value={Number(v ?? 0)} min={f.min} max={f.max} step={f.step} disabled={disabled} onCommit={(x) => onChange(f.key, x)} />
      case 'angle':
        return <NumberInput size="sm" unit="°" value={Number(v ?? 0)} min={f.min} max={f.max} step={f.step ?? 0.5} disabled={disabled} onCommit={(x) => onChange(f.key, x)} />
      case 'count':
        return <NumberInput size="sm" unit="" integer value={Number(v ?? 0)} min={f.min} max={f.max} step={1} disabled={disabled} onCommit={(x) => onChange(f.key, x)} />
      case 'number':
        return <NumberInput size="sm" unit="" value={Number(v ?? 0)} min={f.min} max={f.max} step={f.step} disabled={disabled} onCommit={(x) => onChange(f.key, x)} />
      case 'choice':
        return (
          <NativeSelect value={String(v ?? '')} onChange={(e) => onChange(f.key, e.target.value)} disabled={disabled} className="h-8 text-[12.5px]">
            {f.options.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </NativeSelect>
        )
      case 'material':
        return (
          <NativeSelect value={String(v ?? '')} onChange={(e) => onChange(f.key, e.target.value)} disabled={disabled} className="h-8 text-[12.5px]">
            <option value="">Default for this family</option>
            {materials.filter((m) => m.category !== 'coating' && (m.status === 'active' || m.id === v)).map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </NativeSelect>
        )
      default:
        return null
    }
  }
  const expose = (f: ParamField) =>
    onExpose && f.type !== 'profile' && f.type !== 'material' ? (
      <label className="flex items-center gap-1.5 text-[11.5px] font-medium text-muted-foreground">
        <Checkbox checked={exposed?.has(f.key) ?? false} onCheckedChange={(c) => onExpose(f, !!c)} disabled={disabled} aria-label={`Ask for ${f.label} in New Design`} /> Ask in New Design
      </label>
    ) : null
  return (
    <div className="grid gap-3">
      {groups.map((g) => (
        <div key={g} className="grid gap-2">
          {groups.length > 1 && <p className="text-[11px] font-semibold tracking-wide text-subtle-foreground uppercase">{g}</p>}
          {visible
            .filter((f) => f.group === g)
            .map((f) => {
              if (f.type === 'profile') {
                const v = values[f.key]
                return (
                  <div key={f.key} className="grid gap-1">
                    <ProfileField label={f.label} value={isProfile(v) ? v : { shape: 'RHS', d: 50, b: 50, t: 3 }} presets={presets} category={presetCategoryFor(f.key)} onChange={(p) => onChange(f.key, p)} disabled={disabled} />
                  </div>
                )
              }
              if (f.type === 'boolean')
                return (
                  <div key={f.key} className="grid gap-1">
                    <label className="flex items-center justify-between gap-2 text-[12.5px] font-medium text-muted-foreground" title={f.help}>
                      {f.label}
                      <Switch checked={!!values[f.key]} onCheckedChange={(x) => onChange(f.key, x)} disabled={disabled} />
                    </label>
                    {expose(f)}
                  </div>
                )
              return (
                <div key={f.key} className="grid gap-1">
                  <ParamRow label={f.label} hint={f.help}>
                    {control(f)}
                  </ParamRow>
                  {expose(f)}
                </div>
              )
            })}
        </div>
      ))}
    </div>
  )
}
