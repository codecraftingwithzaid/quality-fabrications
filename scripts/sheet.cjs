// Combine screenshots into one labelled review sheet: node scripts/sheet.cjs out.png cols tileWidth a.png b.png ...
const sharp = require(process.env.SHARP_PATH || 'sharp')
const [, , out, colsArg, tileArg, ...files] = process.argv
const cols = Number(colsArg)
const tileW = Number(tileArg)
;(async () => {
  const tiles = []
  for (const f of files) {
    const img = sharp(f)
    const meta = await img.metadata()
    const h = Math.round((meta.height / meta.width) * tileW)
    tiles.push({ buf: await img.resize(tileW, h).png().toBuffer(), h, name: f.split(/[\\/]/).pop() })
  }
  const rows = []
  for (let i = 0; i < tiles.length; i += cols) rows.push(tiles.slice(i, i + cols))
  const rowHeights = rows.map((r) => Math.max(...r.map((t) => t.h)) + 22)
  const height = rowHeights.reduce((a, b) => a + b, 0)
  const composites = []
  let y = 0
  rows.forEach((r, ri) => {
    r.forEach((t, ci) => {
      composites.push({ input: Buffer.from(`<svg width="${tileW}" height="22"><rect width="100%" height="100%" fill="#222"/><text x="6" y="15" font-size="12" font-family="Arial" fill="#ff9a5c">${t.name}</text></svg>`), left: ci * tileW, top: y })
      composites.push({ input: t.buf, left: ci * tileW, top: y + 22 })
    })
    y += rowHeights[ri]
  })
  await sharp({ create: { width: cols * tileW, height, channels: 3, background: '#111' } }).composite(composites).png().toFile(out)
  console.log(out, cols * tileW, height)
})()
