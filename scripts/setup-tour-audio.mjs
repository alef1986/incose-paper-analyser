#!/usr/bin/env node
import fs from 'node:fs'
import path from 'node:path'

const argDir = process.argv[2] ? path.resolve(process.argv[2]) : null
const outDir = path.resolve(process.cwd(), 'public', 'tour')
fs.mkdirSync(outDir, { recursive: true })

const searchDirs = [
  argDir,
  path.resolve(process.cwd(), 'tour_audio'),
  outDir,
  process.cwd()
].filter(Boolean).filter(d => fs.existsSync(d) && fs.statSync(d).isDirectory())

let copied = 0

for (let i = 1; i <= 9; i++) {
  const dest = path.join(outDir, `chapter-0${i}.mp3`)
  const reOrig = new RegExp(`^INCOSE_B[a-z]+metric_Workbench_${i}\\.mp3$`, 'i')
  const reNorm = new RegExp(`^chapter-0?${i}\\.mp3$`, 'i')

  let srcPath = null
  for (const dir of searchDirs) {
    const files = fs.readdirSync(dir)
    const match = files.find(f => reOrig.test(f)) || files.find(f => reNorm.test(f))
    if (match) {
      srcPath = path.join(dir, match)
      break
    }
  }

  if (!srcPath) {
    console.warn(`[WARN] Missing audio for Chapter ${i}`)
    continue
  }

  if (path.resolve(srcPath) !== path.resolve(dest)) {
    fs.copyFileSync(srcPath, dest)
    console.log(`[OK] ${path.relative(process.cwd(), srcPath)} -> public/tour/chapter-0${i}.mp3`)
  } else {
    console.log(`[OK] public/tour/chapter-0${i}.mp3 (already in place)`)
  }
  copied++
}

console.log(`\nDone: ${copied}/9 audio chapters ready in public/tour/.`)
if (copied < 9) {
  console.log('Place the 9 MP3 files in the project root, in ./tour_audio/, or pass their folder path:')
  console.log('  npm run setup:tour-audio -- "C:\\path\\to\\mp3\\folder"')
}
