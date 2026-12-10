import { useEffect, useRef, useState } from 'react'

export function StoryMusic() {
  const audio = useRef<HTMLAudioElement>(null)
  const [playing, setPlaying] = useState(false)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    const track = audio.current
    const pauseWhenHidden = () => {
      if (document.hidden) track?.pause()
    }
    document.addEventListener('visibilitychange', pauseWhenHidden)
    return () => {
      document.removeEventListener('visibilitychange', pauseWhenHidden)
      track?.pause()
    }
  }, [])

  async function toggle() {
    const track = audio.current
    if (!track) return
    if (!track.paused) {
      track.pause()
      return
    }
    if (failed) track.load()
    setFailed(false)
    track.volume = .7
    try {
      await track.play()
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return
      setFailed(true)
    }
  }

  return (
    <>
      <audio ref={audio} src="/audio/teswa-elkoun.mp3" preload="none" loop
        onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)}
        onError={() => { setFailed(true); setPlaying(false) }} />
      <button className="music-toggle" type="button" onClick={toggle}
        aria-label="موسيقى الحكاية" aria-pressed={playing}
        title={playing ? 'إيقاف الموسيقى' : 'تشغيل الموسيقى'}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor"
          strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M3 9h4l5-4v14l-5-4H3z" />
          {playing ? <path d="M15 8a6 6 0 0 1 0 8m2.7-11a10 10 0 0 1 0 14" />
            : <path d="m16 9 5 6m0-6-5 6" />}
        </svg>
        <span aria-live="polite">{failed ? 'تعذّر التشغيل، حاول مجددًا' : 'الموسيقى'}</span>
      </button>
    </>
  )
}
