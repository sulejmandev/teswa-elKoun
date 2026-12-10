import { ease, clamp } from './paper-light.js'
import { sample, onPath, visibleStroke } from './path.js'
import { silk, tipKnot } from './theatre.js'
import { creditLines } from '../poem'

// Centreline lettering, in pen order. Multiple strokes are joined with a fine
// travelling stitch so the knot can move between letters without teleporting.
const letters = {
  P: [33, 'M3 42 V2 H17 C35 2 35 24 17 24 H3'],
  o: [25, 'M20 23 C14 11 2 19 2 30 C2 47 22 46 22 29 Q22 25 20 23'],
  w: [37, 'M1 18 L9 42 L18 23 L26 42 L35 18'],
  e: [25, 'M2 30 H22 C22 12 2 13 2 30 C2 44 14 46 23 38'],
  r: [18, 'M2 42 V18 L2 28 Q6 16 16 18'],
  d: [27, 'M23 25 C18 12 2 17 2 31 C2 47 18 46 23 35 L23 2 V42'],
  b: [26, 'M3 2 V42 L3 28 C7 13 23 15 23 30 C23 45 8 46 3 37'],
  y: [25, 'M1 18 L12 42 M23 18 L10 48 Q7 58 1 54'],
  S: [34, 'M30 7 C18 -4 2 3 3 14 C4 25 30 21 30 33 C30 45 12 47 2 37'],
  U: [36, 'M3 2 V28 C3 48 32 48 32 28 V2'],
  L: [29, 'M3 2 V42 H27'],
  E: [31, 'M28 2 H3 V42 H29 M3 21 H24'],
  J: [28, 'M24 2 V29 C24 46 4 48 2 33'],
  M: [43, 'M3 42 V2 L21 29 L39 2 V42'],
  A: [37, 'M1 42 L18 2 L35 42 M8 28 H28'],
  N: [38, 'M3 42 V2 L34 42 V2'],
  '.': [8, 'M3 40 C1 38 0 42 3 42 C5 42 5 39 3 40'],
  v: [25, 'M1 18 L12 42 L24 18'],
}
const tracking = 4
const advance = char => (letters[char]?.[0] ?? 13) + tracking
const widthOf = text => [...text].reduce((width, char) => width + advance(char), -tracking)

export function makeSignature(view, start) {
  const { width, height } = view
  const ink = [255, 224, 182]
  const nameScale = Math.min(width * .84 / widthOf(creditLines[1]), height / 220, 1.8)
  const sizes = [Math.max(nameScale * .47, Math.min(.52, nameScale)), nameScale]
  const middle = height * .5
  const top = [middle - sizes[0] * 54 - nameScale * 13, middle + nameScale * 7]
  const segments = []
  let cursor = start
  let length = 0

  function append(path, weight, opacity) {
    segments.push({ path, weight, opacity, at: length, whole: visibleStroke(path, 1, null, 1) })
    cursor = path.last
    length += path.length
  }

  creditLines.forEach((line, row) => {
    const size = sizes[row]
    let x = (width - widthOf(line) * size) / 2
    let first = true
    for (const char of line) {
      const letter = letters[char]
      if (letter) for (const stroke of letter[1].match(/M[^M]+/g)) {
        const local = sample(stroke)
        const points = local.points.map(p => ({ x: x + p.x * size, y: top[row] + p.y * size }))
        const next = points[0]
        let transfer
        if (first && row === 0) {
          const bend = Math.min(75, width * .075)
          transfer = `C ${cursor.x + bend} ${cursor.y + bend} ${next.x - bend} ${next.y + bend * .2} ${next.x} ${next.y}`
        } else if (first) {
          // Let the thread turn back in the space between the two lines.
          const y = top[1] - nameScale * 6
          transfer = `C ${cursor.x + 16 * size} ${y} ${next.x - 30 * size} ${y} ${next.x} ${next.y}`
        } else {
          transfer = `L ${next.x} ${next.y}`
        }
        append(sample(`M ${cursor.x} ${cursor.y} ${transfer}`),
          first ? Math.min(1, .7 * nameScale) : size * .38, first ? .54 : .09)
        append({ ...local, length: local.length * size, points, first: next, last: points.at(-1) },
          size * (row ? 1.05 : 1.3), 1)
        first = false
      }
      x += advance(char) * size
    }
  })

  return function drawSignature(ctx, progress) {
    const distance = length * clamp((progress - .045) / .915)
    const shade = ease(.035, .32, progress)
    ctx.fillStyle = `rgba(17, 12, 24, ${shade * .91})`
    ctx.fillRect(0, 0, width, height)
    let tip = start
    for (const segment of segments) {
      if (distance <= segment.at) break
      const fraction = clamp((distance - segment.at) / segment.path.length)
      const stroke = fraction === 1 ? segment.whole : visibleStroke(segment.path, fraction, null, 1)
      silk(ctx, stroke, ink, segment.opacity, segment.weight)
      tip = onPath(segment.path, fraction)
    }
    ctx.save()
    ctx.translate(tip.x, tip.y)
    const knotSize = 1 - ease(.045, .25, progress) * (1 - Math.min(1, nameScale * .75))
    ctx.scale(knotSize, knotSize)
    tipKnot(ctx, { x: 0, y: 0 }, 1, ink)
    ctx.restore()
  }
}
