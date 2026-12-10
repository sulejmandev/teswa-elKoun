import { spawnSync } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

// Original 24-bar instrumental in D minor, in 6/8 time.
// Run with Node and an FFmpeg executable containing libmp3lame.
const rate = 44100
const eighth = 60 / 54 / 3
const bar = 6 * eighth
const tau = 2 * Math.PI
const chords = {
  Dm: [38, 50, 57, 65, 69], Bb: [34, 46, 53, 62, 65],
  F: [41, 53, 57, 60, 65], C: [36, 48, 55, 64, 67],
  Gm: [43, 50, 55, 58, 65], A: [33, 45, 52, 61, 67],
}
const harmony = [
  'Dm', 'Bb', 'F', 'C', 'Gm', 'Dm', 'A', 'Dm',
  'Bb', 'F', 'Gm', 'A', 'Dm', 'Bb', 'A', 'Dm',
  'Dm', 'Bb', 'F', 'C', 'Gm', 'Dm', 'A', 'Dm',
]
// [eighth-note offset, MIDI note]. Leave room between phrases for the plucks to ring.
const melody = [
  [[1, 69], [3, 72], [5, 74]], [[0, 77], [3.5, 74]],
  [[.5, 72], [2, 69], [4, 65]], [[.5, 67], [3, 64]],
  [[1, 67], [2.5, 70], [4, 74]], [[0, 72], [2, 69], [4.5, 65]],
  [[.5, 64], [2.5, 67], [4.6, 61]], [[0, 62]],
  [[.5, 70], [2, 74], [4.5, 77]], [[0, 79], [2.5, 77], [4.5, 72]],
  [[.5, 74], [3.5, 70]], [[0, 69], [2, 67], [4, 73]],
  [[0, 74], [3, 77], [5, 76]], [[0, 74], [3, 70]],
  [[1, 69], [3, 67], [4.7, 61]], [[0, 62], [3.5, 65]],
  [[1, 69], [3, 72], [5, 74]], [[0, 77], [3.5, 74]],
  [[.5, 72], [3, 69]], [[1, 67], [4, 64]],
  [[.5, 65], [2.5, 67], [4.5, 70]], [[0, 69], [3, 65]],
  [[1, 64], [3.75, 61]], [[0, 62]],
]
const length = Math.round(harmony.length * bar * rate)
const left = new Float32Array(length)
const right = new Float32Array(length)
const frequency = note => 440 * 2 ** ((note - 69) / 12)

function renderNote(start, duration, gain, pan, sample) {
  const offset = Math.round(start * rate)
  const count = Math.round(duration * rate)
  const l = gain * Math.cos((pan + 1) * Math.PI / 4)
  const r = gain * Math.sin((pan + 1) * Math.PI / 4)
  for (let i = 0; i < count; i++) {
    const t = i / rate
    const release = Math.min(1, (count - i) / (rate * .08))
    const value = sample(t) * release
    const index = (offset + i) % length
    left[index] += value * l
    right[index] += value * r
  }
}

function pluck(note, start, gain, pan, duration) {
  const hz = frequency(note)
  renderNote(start, duration, gain, pan, t => {
    const phase = tau * hz * t
    // Paired strings drift very slightly and the higher partials die away first.
    const pair = Math.sin(phase) + .40 * Math.sin(phase * 1.0013)
    const wood = .45 * Math.sin(2 * phase) + .23 * Math.sin(3.002 * phase)
    const pick = .16 * Math.sin(4.004 * phase) + .1 * Math.sin(6.006 * phase)
    return -Math.expm1(-t * 240) * Math.exp(-2.4 * t) *
      (pair + wood * Math.exp(-3 * t) + pick * Math.exp(-13 * t))
  })
}

const pickingBeats = [0, 2, 3, 4.5]
harmony.forEach((name, index) => {
  const [bass, ...voicing] = chords[name]
  const start = index * bar
  const intensity = index >= 8 && index < 16 ? 1 : .84
  const bassHz = frequency(bass)
  renderNote(start, bar * 1.08, .14 * intensity, -.08, t => {
    const phase = tau * bassHz * t + .065 * Math.sin(tau * 4.6 * t)
    const bow = -Math.expm1(-t * 4) * Math.min(1, (bar * 1.08 - t) / .56)
    return bow * (Math.sin(phase) + .29 * Math.sin(2 * phase) + .09 * Math.sin(3 * phase))
  })
  const pickingOrder = [0, 1, 2, index % 2 ? 1 : 3]
  pickingBeats.forEach((beat, i) => {
    const pitch = voicing[pickingOrder[i]]
    pluck(pitch, start + beat * eighth + .015 * i, (.20 - i * .018) * intensity, -.35, 1.7)
  })
  melody[index].forEach(([beat, pitch], i) => {
    const next = melody[index][i + 1]?.[0] ?? 7
    const time = start + beat * eighth + .025
    if ((index === 1 || index === 13) && i === 0) pluck(pitch - 2, time - .09, .18, .2, .17)
    pluck(pitch, time, .56 * intensity * (i === 0 ? 1 : .88), .16, Math.min(2.1, (next - beat) * eighth + .16))
  })
})

// Cross-channel room reflections wrap around the loop together with the string tails.
const dryL = left.slice()
const dryR = right.slice()
for (const [seconds, gain] of [[.037, .15], [.073, .11], [.127, .08], [.191, .055], [.283, .039], [.409, .024]]) {
  const l = Math.round(seconds * rate)
  const r = l + Math.round(.013 * rate)
  for (let i = 0; i < length; i++) {
    left[(i + l) % length] += dryR[i] * gain
    right[(i + r) % length] += dryL[i] * gain
  }
}
let peak = 0
for (let i = 0; i < length; i++) peak = Math.max(peak, Math.abs(left[i]), Math.abs(right[i]))
const pcm = Buffer.alloc(length * 4)
for (let i = 0; i < length; i++) {
  pcm.writeInt16LE(Math.round(left[i] * 22400 / peak), i * 4)
  pcm.writeInt16LE(Math.round(right[i] * 22400 / peak), i * 4 + 2)
}
const out = new URL('../public/audio/', import.meta.url)
mkdirSync(out, { recursive: true })
const result = spawnSync(process.argv[2] || 'ffmpeg', [
  '-hide_banner', '-loglevel', 'error', '-y', '-f', 's16le', '-ar', String(rate),
  '-ac', '2', '-i', 'pipe:0', '-c:a', 'libmp3lame', '-q:a', '3',
  '-metadata', 'title=Teswa ElKoun', fileURLToPath(new URL('teswa-elkoun.mp3', out)),
], { input: pcm, stdio: ['pipe', 'inherit', 'inherit'] })
if (result.error) throw result.error
process.exitCode = result.status ?? 1
