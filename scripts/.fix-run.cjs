// One-off: update useRun call sites to the { ok, value } result.
const fs = require('fs')
const edits = [
  ['src/studio/pages/components.tsx', [["'Component saved') !== undefined && onClose()", "'Component saved').ok && onClose()"]]],
  ['src/studio/pages/materials.tsx', [["'Material saved') !== undefined && onClose()", "'Material saved').ok && onClose()"]]],
  ['src/studio/pages/packages.tsx', [["'Package saved') !== undefined && onClose()", "'Package saved').ok && onClose()"]]],
  ['src/studio/pages/project-detail.tsx', [
    ["'Project deleted') !== undefined) navigate(", "'Project deleted').ok) navigate("],
    ["'Project updated') !== undefined) onOpenChange(false)", "'Project updated').ok) onOpenChange(false)"],
    ["'Changes requested') !== undefined) onClose()", "'Changes requested').ok) onClose()"],
    ['const q = run(() => createQuotationFromOrder(active.id, user.id));', 'const q = run(() => createQuotationFromOrder(active.id, user.id)).value;'],
    ['const inv = run(() => createInvoiceFromOrder(active.id, user.id));', 'const inv = run(() => createInvoiceFromOrder(active.id, user.id)).value;', 2],
    ['if (run(() => useStudio.getState().recordDownload(d.id, f.name, user.id)) === undefined) return', 'if (!run(() => useStudio.getState().recordDownload(d.id, f.name, user.id)).ok) return'],
    ['const ok = run(() => useStudio.getState().releaseDeliverable(', 'const released = run(() => useStudio.getState().releaseDeliverable('],
    ['    if (ok === undefined) return\n', '    if (!released.ok) return\n'],
  ]],
  ['src/studio/pages/projects.tsx', [
    ['    if (ok !== undefined) setSelected([])', '    if (ok.ok) setSelected([])'],
    ["if (run(() => archive(ids, user.id), 'Archived') !== undefined) setSelected([])", "if (run(() => archive(ids, user.id), 'Archived').ok) setSelected([])"],
  ]],
  ['src/studio/pages/template-editor.tsx', [
    ["'Template saved') !== undefined) setDirty(false)", "'Template saved').ok) setDirty(false)"],
    ["const nid = run(() => useStudio.getState().duplicateTemplate(t.id, user.id), 'Duplicated');", "const nid = run(() => useStudio.getState().duplicateTemplate(t.id, user.id), 'Duplicated').value;"],
  ]],
  ['src/studio/pages/templates.tsx', [
    ['    if (ok !== undefined) navigate(`/admin/studio/templates/${id}`)', '    if (ok.ok) navigate(`/admin/studio/templates/${id}`)'],
    ["const id = run(() => useStudio.getState().duplicateTemplate(t.id, user.id), 'Template duplicated');", "const id = run(() => useStudio.getState().duplicateTemplate(t.id, user.id), 'Template duplicated').value;"],
  ]],
]
let failed = false
for (const [file, list] of edits) {
  let src = fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n')
  for (const [from, to, expected = 1] of list) {
    const n = src.split(from).length - 1
    if (n !== expected) {
      console.log(`${file}: expected ${expected} match(es), found ${n}: ${from.slice(0, 70)}`)
      failed = true
      continue
    }
    src = src.split(from).join(to)
  }
  fs.writeFileSync(file, src)
}
console.log(failed ? 'some edits failed' : 'all edits applied')
