import { mkdir, writeFile } from 'node:fs/promises'
import { chromium } from '@playwright/test'

// Rebuild the reduced-motion artwork from the film after editing its materials or routes.
// Takes the URL of the running Vite development server.
const origin = process.argv[2] || 'http://127.0.0.1:3000'
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] })
try {
  const page = await browser.newPage()
  const fixture = new URL('/stills-export', origin).href
  await page.route(fixture, route => route.fulfill({ contentType: 'text/html', body: '<html lang="ar"></html>' }))
  await page.goto(fixture)
  const images = await page.evaluate(async () => {
    const { createRenderer } = await import('/src/story/engine/renderer.js')
    const { shotAt } = await import('/src/story/engine/path.js')
    const renderer = await createRenderer(() => {})
    try {
      await renderer.ready
      const canvas = document.createElement('canvas')
      canvas.width = 800
      canvas.height = 440
      const view = { width: 800, height: 440, portrait: false, dpr: 1 }
      return renderer.scenes.map(scene => {
        const frame = shotAt(renderer.scenes, scene.index + scene.finish)
        renderer.draw(canvas.getContext('2d'), renderer.scenes, frame, view)
        return canvas.toDataURL('image/webp', .94).split(',')[1]
      })
    } finally {
      renderer.destroy()
    }
  })
  const out = new URL('../public/stills/', import.meta.url)
  await mkdir(out, { recursive: true })
  for (const [index, data] of images.entries()) {
    await writeFile(new URL(`${index + 1}.webp`, out), Buffer.from(data, 'base64'))
  }
  console.log(`Exported ${images.length} completed scenes`)
} finally {
  await browser.close()
}

