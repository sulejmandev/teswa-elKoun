import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { framing, project, worldRig } from './engine/framing.js'
import { release, shotAt } from './engine/path.js'
import { ease, clamp } from './engine/paper-light.js'
import { makeTimeline, scrollAtPosition } from './engine/scroll.js'
import { createRenderer } from './engine/renderer.js'
import { makeSignature } from './engine/signature.js'

gsap.registerPlugin(ScrollTrigger)

export async function mountPlayer(root, signal) {
  const stage = root.querySelector('.stage')
  const canvas = root.querySelector('.world')
  const journey = root.querySelector('.journey')
  const cue = root.querySelector('.scroll-cue')
  const paragraphs = [...root.querySelectorAll('.verse')]
  const words = paragraphs.map(p => [...p.querySelectorAll('span')])
  const ctx = canvas.getContext('2d', { alpha: false })
  if (!ctx) throw new Error('Canvas 2D is unavailable')
  const touch = matchMedia('(pointer: coarse)').matches

  const clock = { position: 0 }
  let queued = 0
  let timeline
  let driver
  let view
  let stableHeight = 0
  let renderer
  let drawSignature
  let signatureStart
  let observer
  let lastIndex = -1

  function schedulePaint() {
    if (!queued && !signal.aborted) queued = requestAnimationFrame(paint)
  }

  function paint() {
    queued = 0
    if (!renderer || !view || signal.aborted) return
    const { scenes, draw } = renderer
    const signatureProgress = clamp(clock.position - scenes.length)
    const frame = shotAt(scenes, Math.min(clock.position, scenes.length))
    ctx.setTransform(canvas.width / view.width, 0, 0, canvas.height / view.height, 0, 0)
    const camera = draw(ctx, scenes, frame, view, signatureProgress === 0)
    if (signatureProgress > 0) {
      drawSignature ??= makeSignature(view, signatureStart)
      drawSignature(ctx, signatureProgress)
    }
    const { i, t, scene } = frame
    const cueOpacity = 1 - ease(.024, .09, clock.position)
    cue.hidden = cueOpacity === 0
    cue.style.opacity = String(cueOpacity)
    if (i !== lastIndex) {
      if (lastIndex >= 0) paragraphs[lastIndex].style.visibility = 'hidden'
      lastIndex = i
    }
    const progress = clamp(t / release)
    const exit = i === scenes.length - 1 ? 1 - ease(.045, .21, signatureProgress) : 1 - ease(release, .865, t)
    const p = paragraphs[i]
    p.style.visibility = progress > scene.beats[0] && exit > .001 ? 'visible' : 'hidden'
    let [x, y] = view.portrait ? scene.verseMobile : scene.verse
    x *= view.width
    y *= view.height
    let scale = 1
    if (frame.transit) {
      const home = worldRig(scene, framing(scene, scene.finish, view))
      const projected = project(camera, { x: (x - home.left) / home.k, y: (y - home.top) / home.k })
      x = projected.x
      y = projected.y
      scale = camera.k / home.k
    }
    p.style.left = `${x}px`
    p.style.top = `${y}px`
    p.style.setProperty('--distance', scale)
    words[i].forEach((span, n) => {
      const rise = ease(scene.beats[n], scene.beats[n] + .055, progress)
      span.style.opacity = (rise * exit).toFixed(3)
      span.style.transform = `translateY(${(1 - rise) * .42}em) rotate(${(1 - rise) * (n % 2 ? 4 : -5)}deg)`
    })
  }

  function measure() {
    if (signal.aborted) return
    const { width, height } = stage.getBoundingClientRect()
    if (!width || !height) return
    const dpr = Math.min(window.devicePixelRatio, touch ? 1.25 : 1.7)
    const stable = parseFloat(getComputedStyle(stage, '::before').height) || height
    if (view?.width === width && view.height === height && view.dpr === dpr && stable === stableHeight) return
    const chromeResize = touch && view?.width === width && stable === stableHeight && view.dpr === dpr
    const previous = timeline ? clock.position : null
    const previousScroll = window.scrollY
    stableHeight = stable
    view = { width, height, dpr, portrait: width / height < 1.1 }
    const bufferWidth = Math.round(width * dpr)
    const bufferHeight = Math.round((touch ? stable : height) * dpr)
    if (canvas.width !== bufferWidth) canvas.width = bufferWidth
    if (canvas.height !== bufferHeight) canvas.height = bufferHeight
    const { scenes } = renderer
    const opening = shotAt(scenes, 0)
    const tip = project(worldRig(opening.scene, framing(opening.scene, 0, view)), opening.point)
    const ending = shotAt(scenes, scenes.length)
    const lastCamera = worldRig(ending.scene, framing(ending.scene, ending.t, view))
    drawSignature = null
    signatureStart = project(lastCamera, ending.point)
    cue.style.setProperty('--opening-x', `${tip.x}px`)
    cue.style.setProperty('--opening-y', `${tip.y}px`)

    if (chromeResize) {
      // Safari's collapsing toolbar changes 100dvh during a native swipe.
      // The stable scroll budget is still valid; leave the user's momentum alone.
      schedulePaint()
      return
    }
    driver?.scrollTrigger?.kill()
    driver?.kill()
    timeline = makeTimeline(scenes, { ...view, height: stable }, stable)
    const distance = Math.ceil(timeline.total)
    journey.style.height = `calc(100dvh + ${distance}px)`
    clock.position = 0
    driver = gsap.timeline({ paused: true, defaults: { ease: 'none' }, onUpdate: schedulePaint })
    for (const leg of timeline.legs) {
      driver.to(clock, { position: leg.end, duration: leg.distance }, leg.at)
    }
    const scroll = ScrollTrigger.create({
      trigger: journey,
      start: 'top top',
      end: () => '+=' + distance,
      animation: driver,
      scrub: true,
    })
    scroll.refresh()
    const y = previous === null ? previousScroll : scrollAtPosition(timeline, previous)
    if (Math.abs(window.scrollY - y) > 1) window.scrollTo({ top: y, behavior: 'instant' })
    scroll.update()
    schedulePaint()
  }

  signal.addEventListener('abort', () => {
    cancelAnimationFrame(queued)
    observer?.disconnect()
    driver?.scrollTrigger?.kill()
    driver?.kill()
    renderer?.destroy()
    journey.style.removeProperty('height')
    cue.hidden = false
    cue.style.removeProperty('opacity')
    paragraphs.forEach(p => { p.style.visibility = 'hidden' })
  }, { once: true })

  renderer = await createRenderer(schedulePaint, signal, { materialScale: touch ? .55 : 1, streamScenes: touch })
  if (signal.aborted) {
    renderer?.destroy()
    return
  }
  root.dataset.mode = 'film'
  measure()
  observer = new ResizeObserver(measure)
  observer.observe(stage)
  window.addEventListener('resize', measure, { passive: true, signal })
  window.addEventListener('pageshow', schedulePaint, { signal })
  await renderer.ready
  schedulePaint()
}

