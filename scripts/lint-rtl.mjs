#!/usr/bin/env node
// Fails when physical-direction Tailwind utilities appear in app/ (ml-, pr-, left-, text-right, …).
// Use logical utilities instead (ms-, pe-, start-, text-end, border-s, rounded-e, …).
// A line containing "rtl-lint-ignore" is skipped (use sparingly, with a reason).
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'

const ROOT = new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')
const SCAN_DIRS = ['app']
const EXTENSIONS = ['.vue', '.ts', '.tsx', '.js', '.css']

const PHYSICAL = [
  /^-?[mp][lr]-\S+$/, // ml-2, pr-4, -ml-1
  /^-?(left|right)-\S+$/, // left-0, right-2, -left-1
  /^border-[lr](-\S+)?$/, // border-l, border-r-2
  /^rounded-([lr]|tl|tr|bl|br)(-\S+)?$/, // rounded-l-md, rounded-tr
  /^(text|float|clear)-(left|right)$/,
  /^scroll-[mp][lr]-\S+$/,
  /^origin-((top|bottom)-)?(left|right)$/,
]

function* walk(dir) {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name)
    if (statSync(full).isDirectory()) yield* walk(full)
    else if (EXTENSIONS.some(ext => name.endsWith(ext))) yield full
  }
}

function utilityOf(token) {
  // strip variants ("md:", "data-[side=left]:", "rtl:") and the important modifier
  const base = token.slice(token.lastIndexOf(':') + 1).replace(/^!|!$/g, '')
  return base
}

const problems = []
for (const scanDir of SCAN_DIRS) {
  for (const file of walk(join(ROOT, scanDir))) {
    const lines = readFileSync(file, 'utf8').split(/\r?\n/)
    lines.forEach((line, i) => {
      if (line.includes('rtl-lint-ignore')) return
      for (const token of line.split(/[\s'"`,{}()<>[\]=]+/)) {
        const util = utilityOf(token)
        if (util && PHYSICAL.some(re => re.test(util))) {
          problems.push(`${relative(ROOT, file)}:${i + 1}  ${token}`)
        }
      }
    })
  }
}

if (problems.length) {
  console.error(`✖ ${problems.length} physical-direction class(es); use logical utilities (ms-/me-/ps-/pe-/start-/end-/text-start/border-s/rounded-s):\n`)
  console.error(problems.map(p => `  ${p}`).join('\n'))
  process.exit(1)
}
console.log('✔ lint:rtl: no physical-direction utilities in', SCAN_DIRS.join(', '))
