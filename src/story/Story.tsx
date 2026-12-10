import { Fragment, useRef, type CSSProperties } from 'react'
import { useGSAP } from '@gsap/react'
import { creditLines, verses, pigments, storyTitle } from './poem'
import { StoryMusic } from './StoryMusic'
import './story.css'

export function Story() {
  const root = useRef<HTMLElement>(null)
  useGSAP(() => {
    const page = root.current
    if (!page) return
    const abort = new AbortController()
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    let session: AbortController | undefined

    function updateMode() {
      session?.abort()
      if (!page || abort.signal.aborted) return
      if (motion.matches) {
        page.dataset.mode = 'stills'
        return
      }
      page.dataset.mode = 'loading'
      const controller = new AbortController()
      session = controller
      import('./player').then(({ mountPlayer }) => {
        if (!controller.signal.aborted) return mountPlayer(page, controller.signal)
      }).catch(error => {
        if (controller.signal.aborted) return
        controller.abort()
        page.dataset.mode = 'stills'
        console.error('Unable to initialize the illustrated story', error)
      })
    }

    updateMode()
    motion.addEventListener('change', updateMode, { signal: abort.signal })
    return () => {
      abort.abort()
      session?.abort()
    }
  }, { scope: root })

  return (
    <main ref={root} className="story" data-mode="loading" aria-label={storyTitle}>
      <StoryMusic />
      <div className="journey" aria-hidden="true">
        <div className="stage">
          <canvas className="world" />
          <div className="verses">
            {verses.map((line, index) => (
              <p className="verse" key={line} style={{
                '--ink': pigments[index][0], '--paper': pigments[index][1],
                '--angle': index % 2 ? '0.8deg' : '-1deg',
              } as CSSProperties}>
                {line.split(' ').map((word, n) => (
                  <Fragment key={n}>{n > 0 && ' '}<span>{word}</span></Fragment>
                ))}
              </p>
            ))}
          </div>
          <p className="scroll-cue">
            <span>اسحب لتحت و شوف الحكاية</span>
            <svg viewBox="0 0 24 26" width="22" height="24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
              <path d="M13 3C11 7 12 14 12 21M6 15.5L12 22l6-6.5" />
            </svg>
          </p>
        </div>
      </div>
      <section className="poem" aria-label={storyTitle}>
        {verses.map((line, index) => (
          <figure key={line}>
            <img src={`/stills/${index + 1}.webp`} alt="" width="800" height="440" loading="lazy" />
            <figcaption>{line}</figcaption>
          </figure>
        ))}
        <footer className="signature-credit" lang="en" dir="ltr">
          <span>{creditLines[0]}</span>
          <strong>{creditLines[1]}</strong>
        </footer>
      </section>
      <noscript><style>{'.story .journey,.story .music-toggle{display:none}.story[data-mode] .poem{position:static;width:auto;height:auto;margin:auto;clip-path:none;white-space:normal;overflow:visible}.story[data-mode] .poem img{display:block}'}</style></noscript>
    </main>
  )
}

