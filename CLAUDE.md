# Hydra Blank

Blank-slate Hydra livecoding workspace.
Sketches by MDN (markdenardo) — instagram: @markdenardo

---

## Project layout

```
templates/
  sketch_template.js     — THE starting template for all new sketches (isolated)

sketches/                — working sketches (add files here as you build)

test/
  run.js                 — sketch validator: syntax + dependency + pattern checks
```

---

## Template

`templates/sketch_template.js` is the single source template for this project.
Copy it into `sketches/` and rename when starting a new sketch. Do not modify the template itself.

```js
// TITLE — one-line description
// category: oscillators | noise | shapes | voronoi | audio | screen | video | fractals | kaleid | multi-buffer | text
// MDN / @markdenardo

// ── fft shorthands (remove if not audio-reactive) ───────────────────────────
// const f  = () => a.fft[0]
// const f1 = () => a.fft[1]
// const f2 = () => a.fft[2]
// const f3 = () => a.fft[3]

// ── sketch ───────────────────────────────────────────────────────────────────
osc(10, 0.1, 1.5).out(o0)
```

---

## Starting a livecoding session

```bash
# 1. open hydra in a debug Chrome window (one-time per session)
/Applications/Google\ Chrome.app/Contents/MacOS/Google\ Chrome \
  --remote-debugging-port=9222 \
  --user-data-dir=/tmp/hydra-chrome-profile \
  "https://hydra.ojack.xyz" &

# 2. watch a sketch file — saves auto-push to the canvas
node hydra-cli/hydra-watch.js sketches/mysketch.js

# 3. or send a one-liner
node hydra-cli/hydra-send.js "osc(10, 0.1, 1.5).out()"

# 4. or pipe from stdin
echo "noise().modulate(o0,0.5).out()" | node hydra-cli/hydra-send.js

# 5. send a file directly
node hydra-cli/hydra-send.js < sketches/mysketch.js
```

Chrome must be running on port `9222`. Override with `HYDRA_PORT=XXXX` env var.
hydra-cli lives in `hydra-repl/hydra-cli/` — symlink or copy as needed.

---

## Running tests

```bash
# validate all sketches (templates/ + sketches/)
node test/run.js

# verbose — shows deps and warnings for every file
node test/run.js --verbose

# scope to one directory
node test/run.js --dir sketches --verbose
```

**What it checks:**
- Syntax validity (wraps in async IIFE, runs `node --check`)
- `text()` called without `loadScript` for hydra-text
- `inversion()`/`mirrorX2()` called without `loadScript` for hydra-fractals
- `localhost:3000` URLs — warns that serve.js must be running
- Division by `time` — potential Infinity/NaN at t=0
- FFT variables declared but never used
- Multiple `.out()` buffers with no `render()` call

Exit code `1` if any file fails (warnings do not fail).

---

## Key Hydra patterns

```js
// shorthand constants (paste at top of any sketch)
const t  = () => time
const f  = () => a.fft[0]
const f1 = () => a.fft[1]
const f2 = () => a.fft[2]
const f3 = () => a.fft[3]
const pi = () => Math.random(Math.PI)

// toggle XOR buffer swap — flip with: toggle ^= 1
toggle = 0
src(o0).blend(o1, () => toggle = toggle ^ 1).out(o1)
render(o1)

// array sequencing + easing
const arm = [1,2,3,4].map(e => e * Math.random(Math.PI))
shape(arm.ease('sin')).out(o0)

// diff feedback loop
src(o0).diff(src(o0).scale(0.97)).out(o0)

// hydra-text overlay
await loadScript("https://cdn.jsdelivr.net/gh/geikha/hyper-hydra@latest/hydra-text.js")
hydraText.font = "monospace"; hydraText.fontSize = "35%"; hydraText.fillStyle = "purple"
solid(0).layer(text("your text")).out(o0)

// hyper-hydra fractals
await loadScript("https://cdn.jsdelivr.net/gh/geikha/hyper-hydra@latest/hydra-fractals.js")
src(o0).scale(.075).add(osc(2,1,10),.4).inversion().mirrorX2().blend(o0,.3).out(o0)

// local video via serve.js
s0.initVideo("http://localhost:3000/poop.mov")  // node reforesters-lab/serve.js
```

---

## hydra-cli notes

- Depends on `ws` npm package
- No external CLI tools needed — only Node.js + Chrome
- `hydra-watch.js` uses `fs.watch` with an 80ms debounce
- Both tools pick up the first tab whose URL or title contains "hydra"
