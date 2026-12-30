import * as React from 'react'
import { NativeSelect } from '@/components/ui/input'
import { PROFILE_SHAPE_LABELS, profileKey, profileLabel } from '../model/profiles'
import { PROFILE_SHAPES, type Profile } from '../model/types'
import type { ComponentPreset, PresetCategory } from '../types'
import { NumberInput, ParamRow } from './fields'

/** Section picker: a component preset of the category, or a custom section. */
export function ProfileField({ label, value, presets, category, onChange, disabled }: { label: string; value: Profile; presets: ComponentPreset[]; category: PresetCategory; onChange: (p: Profile) => void; disabled?: boolean }) {
  const list = presets.filter((p) => p.profile && (p.category === category || (category === 'column' && p.category === 'beam') || (category === 'beam' && p.category === 'column')) && p.status === 'active')
  const match = list.find((p) => profileKey(p.profile!) === profileKey(value))
  const [custom, setCustom] = React.useState(!match)
  React.useEffect(() => setCustom(!match), [match])
  return (
    <div className="grid gap-1.5">
      <ParamRow label={label}>
        <NativeSelect value={custom ? 'custom' : (match?.id ?? 'custom')} disabled={disabled} className="h-8 text-[12.5px]" onChange={(e) => (e.target.value === 'custom' ? setCustom(true) : onChange(list.find((p) => p.id === e.target.value)!.profile!))}>
          {list.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name.replace(/^(Column|Rafter|Purlin|Girt|Beam|Truss chord|Truss web|Rod bracing|Angle bracing)\s*/i, '') || profileLabel(p.profile!)}
            </option>
          ))}
          <option value="custom">Custom: {profileLabel(value)}</option>
        </NativeSelect>
      </ParamRow>
      {custom && <ProfileEditor value={value} onChange={onChange} disabled={disabled} />}
    </div>
  )
}

export function ProfileEditor({ value, onChange, disabled }: { value: Profile; onChange: (p: Profile) => void; disabled?: boolean }) {
  const f = (k: keyof Profile, label: string, min = 0.5) => (
    <label className="grid gap-0.5 text-[11px] font-medium text-muted-foreground">
      {label}
      <NumberInput size="sm" value={(value[k] as number | undefined) ?? 0} min={min} max={3000} onCommit={(v) => onChange({ ...value, [k]: v })} disabled={disabled} />
    </label>
  )
  return (
    <div className="grid gap-2 rounded-md border border-border bg-muted/40 p-2">
      <NativeSelect value={value.shape} onChange={(e) => onChange({ ...value, shape: e.target.value as Profile['shape'] })} disabled={disabled} className="h-8 text-[12.5px]" aria-label="Section shape">
        {PROFILE_SHAPES.map((s) => (
          <option key={s} value={s}>
            {PROFILE_SHAPE_LABELS[s]}
          </option>
        ))}
      </NativeSelect>
      <div className="grid grid-cols-2 gap-1.5">
        {f('d', value.shape === 'CHS' || value.shape === 'ROD' ? 'Diameter' : 'Depth')}
        {value.shape !== 'CHS' && value.shape !== 'ROD' && f('b', 'Width')}
        {value.shape !== 'ROD' && f('t', value.shape === 'RHS' || value.shape === 'CHS' ? 'Wall' : 'Thickness', 0.3)}
        {(value.shape === 'I' || value.shape === 'C' || value.shape === 'Z') && f('tf', 'Flange t', 0.3)}
        {value.shape === 'C' && f('lip', 'Lip', 0)}
      </div>
      <p className="text-[11px] leading-snug text-muted-foreground">Indicative section for drawings. Not a structural design.</p>
    </div>
  )
}
