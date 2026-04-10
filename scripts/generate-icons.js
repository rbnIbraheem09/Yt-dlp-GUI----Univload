const sharp = require('sharp')
const path  = require('path')
const fs    = require('fs')
const { execSync } = require('child_process')

const SRC      = path.join(__dirname, '..', 'assets', 'source-icon.png')
const ASSETS   = path.join(__dirname, '..', 'assets')
const OUT_1024 = path.join(ASSETS, 'icon-1024.png')
const SIZE     = 1024
const R        = 225

async function squircle(inputBuf, size, radius) {
  const r = Math.round(radius * (size / SIZE))
  const mask = Buffer.from(
    `<svg width="${size}" height="${size}">
       <rect width="${size}" height="${size}" rx="${r}" ry="${r}" fill="white"/>
     </svg>`
  )
  return sharp(inputBuf)
    .resize(size, size, { fit: 'cover' })
    .composite([{ input: mask, blend: 'dest-in' }])
    .png()
    .toBuffer()
}

async function main() {
  const src = fs.readFileSync(SRC)

  // 1. icon-1024.png (squircle)
  const buf1024 = await squircle(src, 1024, R)
  fs.writeFileSync(OUT_1024, buf1024)
  console.log('✓ icon-1024.png')

  // 2. .icns via iconutil (macOS built-in)
  const iconsetDir = path.join(ASSETS, 'icon.iconset')
  if (!fs.existsSync(iconsetDir)) fs.mkdirSync(iconsetDir)

  const icnsSizes = [16, 32, 64, 128, 256, 512, 1024]
  for (const s of icnsSizes) {
    const buf = await squircle(src, s, R)
    fs.writeFileSync(path.join(iconsetDir, `icon_${s}x${s}.png`), buf)
    if (s <= 512) {
      const buf2x = await squircle(src, s * 2, R)
      fs.writeFileSync(path.join(iconsetDir, `icon_${s}x${s}@2x.png`), buf2x)
    }
  }
  execSync(`iconutil -c icns "${iconsetDir}" -o "${path.join(ASSETS, 'icon.icns')}"`)
  fs.rmSync(iconsetDir, { recursive: true })
  console.log('✓ icon.icns')

  // 3. icon.ico via sharp (multi-size ICO manually packed)
  // Write all sizes and use a simple ICO writer
  const icoSizes = [16, 32, 48, 64, 128, 256]
  const pngs = []
  for (const s of icoSizes) {
    // For ICO, use square (no squircle mask on small sizes below 48)
    const buf = s >= 48
      ? await squircle(src, s, R)
      : await sharp(src).resize(s, s, { fit: 'cover' }).png().toBuffer()
    pngs.push({ size: s, buf })
  }

  const ico = buildIco(pngs)
  fs.writeFileSync(path.join(ASSETS, 'icon.ico'), ico)
  console.log('✓ icon.ico')
}

function buildIco(images) {
  const HEADER_SIZE   = 6
  const ENTRY_SIZE    = 16
  const directory     = []
  const dataChunks    = []
  let offset          = HEADER_SIZE + images.length * ENTRY_SIZE

  for (const { size, buf } of images) {
    directory.push({ size, buf, offset })
    dataChunks.push(buf)
    offset += buf.length
  }

  const header = Buffer.alloc(HEADER_SIZE)
  header.writeUInt16LE(0, 0)      // reserved
  header.writeUInt16LE(1, 2)      // type: ICO
  header.writeUInt16LE(images.length, 4)

  const dirs = images.map(({ size, buf }, i) => {
    const entry = Buffer.alloc(ENTRY_SIZE)
    entry.writeUInt8(size === 256 ? 0 : size, 0)   // width (0 = 256)
    entry.writeUInt8(size === 256 ? 0 : size, 1)   // height
    entry.writeUInt8(0, 2)   // color count
    entry.writeUInt8(0, 3)   // reserved
    entry.writeUInt16LE(1, 4)   // planes
    entry.writeUInt16LE(32, 6)  // bpp
    entry.writeUInt32LE(buf.length, 8)
    entry.writeUInt32LE(directory[i].offset, 12)
    return entry
  })

  return Buffer.concat([header, ...dirs, ...dataChunks])
}

main().catch(err => { console.error(err); process.exit(1) })
