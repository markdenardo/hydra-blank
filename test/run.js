#!/usr/bin/env node
// test/run.js — Hydra sketch validator
// usage: node test/run.js [--dir <path>] [--verbose]
// checks syntax, dependencies, and known patterns across all sketch dirs

const fs   = require("fs")
const path = require("path")
const { execSync } = require("child_process")

const ROOT = path.join(__dirname, "..")

const SKETCH_DIRS = [
  "templates",
  "sketches",
]

const EXCLUDE = ["node_modules"]

// ── dependency fingerprints ──────────────────────────────────────────────────
const DEPS = {
  "hyper-hydra-text":     /loadScript[^)]*hydra-text/,
  "hyper-hydra-fractals": /loadScript[^)]*hydra-fractals/,
  "serve.js":             /localhost:3000/,
  "audio":                /a\.fft/,
  "screen-capture":       /initScreen/,
  "camera":               /initCam/,
  "p5":                   /new P5\b/,
  "threejs":              /new THREE\b|new three\b/,
}

// ── issue patterns ───────────────────────────────────────────────────────────
const CHECKS = [
  {
    id:   "text-no-loadscript",
    desc: "text() used without loadScript for hydra-text",
    test: src =>
      /\btext\(/.test(src) &&
      !/loadScript[^)]*hydra-text/.test(src),
  },
  {
    id:   "inversion-no-loadscript",
    desc: "inversion()/mirrorX2() used without loadScript for hydra-fractals",
    test: src =>
      /\b(inversion|mirrorX2|mirrorY2)\(/.test(src) &&
      !/loadScript[^)]*hydra-fractals/.test(src),
  },
  {
    id:   "localhost-no-comment",
    desc: "localhost:3000 URL present — requires serve.js running",
    warn: true,
    test: src => /localhost:3000/.test(src),
  },
  {
    id:   "div-by-time-at-zero",
    desc: "Division by time — may produce Infinity/NaN at t=0 (minor)",
    warn: true,
    test: src => /Math\.\w+\s*\/\s*time\b/.test(src),
  },
  {
    id:   "unused-fft-var",
    desc: "fft variable declared but not used in sketch body",
    warn: true,
    test: src => {
      const decls = [...src.matchAll(/const\s+(f\d?)\s*=/g)].map(m => m[1])
      return decls.some(v => {
        const uses = src.split(new RegExp(`\\b${v}\\b`, "g")).length - 1
        return uses === 1  // only the declaration
      })
    },
  },
  {
    id:   "render-missing",
    desc: "Multiple .out() buffers but no render() call",
    warn: true,
    test: src => {
      const outs = (src.match(/\.out\(o[1-9]\)/g) || []).length
      return outs > 0 && !/\brender\(/.test(src)
    },
  },
]

// ── syntax check ─────────────────────────────────────────────────────────────
function checkSyntax(file) {
  const src    = fs.readFileSync(file, "utf8")
  const tmpDir = require("os").tmpdir()
  const tmp    = path.join(tmpDir, "_hydra_check.mjs")
  fs.writeFileSync(tmp, `(async()=>{\n${src}\n})()`)
  try {
    execSync(`node --check "${tmp}"`, { stdio: "pipe" })
    fs.unlinkSync(tmp)
    return null
  } catch (e) {
    fs.unlinkSync(tmp)
    const msg = e.stderr.toString().split("\n")[0]
      .replace(tmp, path.basename(file))
    return msg
  }
}

// ── collect files ─────────────────────────────────────────────────────────────
function collectFiles() {
  const files = []
  for (const dir of SKETCH_DIRS) {
    const abs = path.join(ROOT, dir)
    if (!fs.existsSync(abs)) continue
    for (const f of fs.readdirSync(abs)) {
      if (!f.endsWith(".js"))           continue
      if (EXCLUDE.includes(f))          continue
      if (f.startsWith("node_modules")) continue
      files.push({ rel: `${dir}/${f}`, abs: path.join(abs, f) })
    }
  }
  return files
}

// ── run ───────────────────────────────────────────────────────────────────────
const verbose  = process.argv.includes("--verbose")
const filterDir = (() => {
  const i = process.argv.indexOf("--dir")
  return i !== -1 ? process.argv[i + 1] : null
})()

const files = collectFiles().filter(f =>
  !filterDir || f.rel.startsWith(filterDir)
)

let passed = 0, warned = 0, failed = 0

const RESET  = "\x1b[0m"
const GREEN  = "\x1b[32m"
const YELLOW = "\x1b[33m"
const RED    = "\x1b[31m"
const BOLD   = "\x1b[1m"
const DIM    = "\x1b[2m"

console.log(`\n${BOLD}Hydra Sketch Validator${RESET}  —  ${files.length} files\n`)
console.log(`${"─".repeat(60)}`)

for (const { rel, abs } of files) {
  const src      = fs.readFileSync(abs, "utf8")
  const issues   = []
  const warnings = []

  const syntaxErr = checkSyntax(abs)
  if (syntaxErr) issues.push(`SYNTAX: ${syntaxErr}`)

  for (const check of CHECKS) {
    if (check.test(src)) {
      if (check.warn) warnings.push(check.desc)
      else            issues.push(check.desc)
    }
  }

  const deps = Object.entries(DEPS)
    .filter(([, re]) => re.test(src))
    .map(([name]) => name)

  if (issues.length) {
    failed++
    console.log(`${RED}✗${RESET} ${rel}`)
    for (const i of issues)    console.log(`    ${RED}ERROR${RESET}   ${i}`)
    if (verbose && warnings.length)
      for (const w of warnings) console.log(`    ${YELLOW}WARN${RESET}    ${w}`)
    if (verbose && deps.length)
      console.log(`    ${DIM}deps: ${deps.join(", ")}${RESET}`)
  } else if (warnings.length) {
    warned++
    console.log(`${YELLOW}⚠${RESET} ${rel}`)
    if (verbose) {
      for (const w of warnings) console.log(`    ${YELLOW}WARN${RESET}    ${w}`)
      if (deps.length) console.log(`    ${DIM}deps: ${deps.join(", ")}${RESET}`)
    }
  } else {
    passed++
    console.log(`${GREEN}✓${RESET} ${rel}${verbose && deps.length ? `  ${DIM}[${deps.join(", ")}]${RESET}` : ""}`)
  }
}

console.log(`\n${"─".repeat(60)}`)
console.log(
  `${BOLD}Results:${RESET}  ` +
  `${GREEN}${passed} passed${RESET}  ` +
  `${YELLOW}${warned} warned${RESET}  ` +
  `${RED}${failed} failed${RESET}\n`
)

if (failed > 0) process.exit(1)
