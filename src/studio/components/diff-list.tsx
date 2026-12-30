import type { ModelDiff } from '../model/diff'

/** Differences between two design models: parameters, elements, overrides, annotations, sheets. */
export function DiffList({ diff }: { diff: ModelDiff }) {
  if (diff.same) return <p className="text-[13px] text-muted-foreground">No differences.</p>
  return (
    <div className="grid gap-3 text-[12.5px]">
      {diff.params.length > 0 && (
        <table className="w-full">
          <thead>
            <tr className="text-left text-[11px] text-muted-foreground uppercase">
              <th className="py-1 font-semibold">Parameter</th>
              <th className="py-1 font-semibold">Before</th>
              <th className="py-1 font-semibold">After</th>
            </tr>
          </thead>
          <tbody>
            {diff.params.map((p) => (
              <tr key={p.path} className="border-t border-border">
                <td className="py-1.5 pr-2 font-medium">{p.label}</td>
                <td className="py-1.5 pr-2 text-danger tabular-nums line-through decoration-danger/40">{p.from}</td>
                <td className="py-1.5 font-semibold text-success tabular-nums">{p.to}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {diff.added.length > 0 && <p><span className="font-semibold text-success">Added:</span> {diff.added.map((e) => e.name).join(', ')}</p>}
      {diff.removed.length > 0 && <p><span className="font-semibold text-danger">Removed:</span> {diff.removed.map((e) => e.name).join(', ')}</p>}
      {diff.changed.length > 0 && <p><span className="font-semibold">Changed:</span> {diff.changed.map((e) => `${e.name} (${e.fields.slice(0, 3).join(', ')}${e.fields.length > 3 ? '…' : ''})`).join('; ')}</p>}
      {diff.overrides > 0 && <p>{diff.overrides} member override{diff.overrides === 1 ? '' : 's'} changed</p>}
      {diff.annotations[0] !== diff.annotations[1] && <p>Annotations: {diff.annotations[0]} → {diff.annotations[1]}</p>}
      {diff.sheets[0] !== diff.sheets[1] && <p>Sheets: {diff.sheets[0]} → {diff.sheets[1]}</p>}
    </div>
  )
}
