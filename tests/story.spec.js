import { expect, test } from '@playwright/test'

async function openFilm(page) {
  await page.goto('/')
  await expect(page.locator('.story')).toHaveAttribute('data-mode', 'film')
  await page.waitForLoadState('networkidle')
  await page.evaluate(() => document.fonts.ready)
}

async function pose(page, offset) {
  return page.evaluate(async (y) => {
    scrollTo({ top: y, behavior: 'instant' })
    // Native scroll, the GSAP update and the coalesced theatre paint run in frame order.
    for (let i = 0; i < 4; i++) await new Promise(requestAnimationFrame)
    const thumb = document.createElement('canvas')
    thumb.width = 36
    thumb.height = 24
    const ctx = thumb.getContext('2d')
    ctx.drawImage(document.querySelector('.world'), 0, 0, 36, 24)
    const verse = [...document.querySelectorAll('.verse')].find(p => getComputedStyle(p).visibility === 'visible')
    return {
      picture: thumb.toDataURL(),
      words: verse ? [...verse.children].map(span => span.style.opacity) : [],
      line: verse?.textContent.trim() || '',
      cue: !document.querySelector('.scroll-cue').hidden,
    }
  }, offset)
}

async function stops(page) {
  return page.evaluate(async () => {
    const { scenes } = await import('/src/story/engine/world.js')
    const { prepareRoutes, release } = await import('/src/story/engine/path.js')
    const { makeTimeline, scrollAtPosition } = await import('/src/story/engine/scroll.js')
    const data = scenes.map((s, index) => ({ ...s, index }))
    prepareRoutes(data)
    const stage = document.querySelector('.stage')
    const { width, height } = stage.getBoundingClientRect()
    const stable = parseFloat(getComputedStyle(stage, '::before').height)
    const timeline = makeTimeline(data, { width, height: stable, portrait: width / height < 1.1 }, stable)
    const points = []
    const add = (position, tag, index) => points.push({
      y: Math.round(scrollAtPosition(timeline, position)), tag, index,
    })
    for (const s of data) {
      add(s.index, 'entry', s.index)
      add(s.index + .14, 'words', s.index)
      add(s.index + s.contact, 'contact', s.index)
      add(s.index + (s.contact + s.finish) / 2, 'drawing', s.index)
      add(s.index + (s.index === 8 ? 1 : release), 'complete', s.index)
      if (s.bridge) for (const u of [.01, .25, .50, .75, .99]) {
        add(s.index + release + (1 - release) * u, 'bridge', s.index)
      }
    }
    for (const u of [.16, .40, .68, .96, 1]) add(data.length + u, 'signature', data.length)
    return points
  })
}

for (const viewport of [{ width: 320, height: 650 }, { width: 390, height: 752 }, { width: 1440, height: 900 }]) {
  test(`reversible nine-scene journey at ${viewport.width}px`, async ({ page }) => {
    await page.setViewportSize(viewport)
    const errors = []
    page.on('pageerror', e => errors.push(e.message))
    await openFilm(page)
    const points = await stops(page)
    const lines = await page.locator('.poem figcaption').allTextContents()
    const forward = []
    for (const point of points) {
      const frame = await pose(page, point.y)
      forward.push(frame)
      if (point.tag === 'complete') {
        expect(frame.line).toBe(lines[point.index])
        expect(frame.words.every(value => Number(value) > .99)).toBe(true)
      }
    }
    expect(forward[0].cue).toBe(true)
    expect(forward.at(-1).cue).toBe(false)
    const closing = forward.slice(-5)
    expect(closing.at(-1).line).toBe('')
    expect(closing.at(-1).picture).toBe(closing.at(-2).picture)
    expect(new Set(closing.map(frame => frame.picture)).size).toBe(4)
    expect(new Set(forward.map(f => f.picture)).size).toBeGreaterThan(70)
    for (let i = points.length - 1; i >= 0; i--) {
      const back = await pose(page, points[i].y)
      expect(back, `scene ${points[i].index + 1} ${points[i].tag} at ${points[i].y}px`).toEqual(forward[i])
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    expect(errors).toEqual([])
  })
}

test.describe('touch viewport', () => {
  test.use({ isMobile: true, hasTouch: true, deviceScaleFactor: 3, viewport: { width: 390, height: 752 } })

  test('streams the artwork and keeps the scroll position during a toolbar resize', async ({ page }) => {
    const plates = new Set()
    page.on('request', request => {
      const match = new URL(request.url()).pathname.match(/^\/paper\/(\d+)\.webp$/)
      if (match) plates.add(Number(match[1]))
    })
    await openFilm(page)
    expect([...plates]).toEqual([1])
    const points = await stops(page)
    const wings = points.find(p => p.index === 5 && p.tag === 'drawing')
    await pose(page, wings.y)
    await page.waitForLoadState('networkidle')
    expect(plates.has(6)).toBe(true)
    expect(plates.has(9)).toBe(false)
    const before = await page.locator('.world').evaluate(canvas => [canvas.height, scrollY])
    // Change only the dynamic stage height, as Safari does while its address bar retracts.
    await page.locator('.stage').evaluate(stage => { stage.style.height = 'calc(100dvh - 58px)' })
    await expect.poll(() => page.locator('.stage').evaluate(stage => stage.clientHeight)).toBe(694)
    expect(await page.locator('.world').evaluate(canvas => [canvas.height, scrollY])).toEqual(before)
    await page.locator('.stage').evaluate(stage => stage.style.removeProperty('height'))
    const frame = await pose(page, wings.y)
    await pose(page, points.at(-1).y)
    await page.waitForLoadState('networkidle')
    expect(plates.has(9)).toBe(true)
    expect(await pose(page, wings.y)).toEqual(frame)
  })
})

test('holds a paused frame and keeps the verse across rotation', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 752 })
  await openFilm(page)
  const wing = (await stops(page)).find(p => p.index === 5 && p.tag === 'drawing')
  const first = await pose(page, wing.y)
  await page.waitForTimeout(250)
  expect(await pose(page, wing.y)).toEqual(first)
  await page.setViewportSize({ width: 752, height: 390 })
  await expect(page.locator('.verse:visible')).toHaveText(first.line)
  await expect.poll(async () => page.locator('.verse:visible span').evaluateAll(spans => spans.map(s => s.style.opacity))).toEqual(first.words)
})

test('all nine completed scenes are readable with reduced motion and on a live preference change', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await expect(page.locator('.story')).toHaveAttribute('data-mode', 'stills')
  await expect(page.locator('.journey')).toBeHidden()
  await expect(page.locator('.signature-credit strong')).toHaveText('SULEJMAN.dev')
  await expect(page.locator('.signature-credit span')).toHaveText('Powered by')
  const images = page.locator('.poem img')
  await expect(images).toHaveCount(9)
  for (const image of await images.all()) {
    await image.scrollIntoViewIfNeeded()
    await expect.poll(() => image.evaluate(el => el.naturalWidth)).toBe(800)
  }
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await expect(page.locator('.story')).toHaveAttribute('data-mode', 'film')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await expect(page.locator('.poem figure').last()).toBeVisible()
})

test('music loads on request and can pause and resume in place', async ({ page }) => {
  const requests = []
  page.on('request', request => {
    if (request.url().endsWith('.mp3')) requests.push(request.url())
  })
  await openFilm(page)
  const control = page.getByRole('button', { name: 'موسيقى الحكاية' })
  const track = page.locator('audio')
  await expect(control).toHaveAttribute('aria-pressed', 'false')
  expect(requests).toHaveLength(0)
  await control.click()
  await expect(control).toHaveAttribute('aria-pressed', 'true')
  await expect.poll(() => track.evaluate(a => a.currentTime)).toBeGreaterThan(.1)
  expect(await track.evaluate(a => a.loop && a.duration > 50)).toBe(true)
  await control.click()
  await expect(control).toHaveAttribute('aria-pressed', 'false')
  const paused = await track.evaluate(a => a.currentTime)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await expect(page.locator('.story')).toHaveAttribute('data-mode', 'stills')
  expect(await track.evaluate(a => a.currentTime)).toBe(paused)
  await control.focus()
  await page.keyboard.press('Space')
  await expect.poll(() => track.evaluate(a => a.currentTime)).toBeGreaterThan(paused + .1)
})

test('complete illustrated poem with JavaScript disabled', async ({ browser, baseURL }) => {
  const page = await browser.newPage({ javaScriptEnabled: false })
  try {
    await page.goto(baseURL)
    await expect(page.locator('.journey')).toBeHidden()
    await expect(page.locator('figcaption')).toHaveCount(9)
    await expect(page.locator('.signature-credit')).toBeVisible()
    const size = await page.locator('.poem').boundingBox()
    expect(size.width).toBeGreaterThan(300)
    expect(size.height).toBeGreaterThan(1000)
  } finally {
    await page.close()
  }
})

