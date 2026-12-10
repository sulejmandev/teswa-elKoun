import { createRootRoute, HeadContent, Outlet, Scripts } from '@tanstack/react-router'
import { storyTitle } from '../story/poem'

const siteUrl = 'https://teswa-elkoun.sulejman.dev/'
const description = 'تسوى الكون حكاية حبّ من تسعة مشاهد ورقية. اسحب لتحت واتبع الخيط الدهبي من أول نجمة لآخر كلمة عالشرفة.'
const coverUrl = new URL('teswa-elkoun-cover.jpg', siteUrl).href
const coverAlt = 'حبيبان على الشرفة عند الغروب، وفوقهما خيط دهبي يرسم علامة اللانهاية.'

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1, viewport-fit=cover' },
      { name: 'theme-color', content: '#100e14' },
      { title: storyTitle },
      { name: 'description', content: description },
      { property: 'og:type', content: 'website' },
      { property: 'og:locale', content: 'ar_JO' },
      { property: 'og:site_name', content: storyTitle },
      { property: 'og:title', content: storyTitle },
      { property: 'og:description', content: description },
      { property: 'og:url', content: siteUrl },
      { property: 'og:image', content: coverUrl },
      { property: 'og:image:type', content: 'image/jpeg' },
      { property: 'og:image:width', content: '1200' },
      { property: 'og:image:height', content: '630' },
      { property: 'og:image:alt', content: coverAlt },
      { name: 'twitter:card', content: 'summary_large_image' },
      { name: 'twitter:title', content: storyTitle },
      { name: 'twitter:description', content: description },
      { name: 'twitter:image', content: coverUrl },
      { name: 'twitter:image:alt', content: coverAlt },
    ],
    links: [
      { rel: 'canonical', href: siteUrl },
      { rel: 'preload', href: '/reem-kufi.woff', as: 'font', type: 'font/woff', crossOrigin: 'anonymous' },
    ],
  }),
  component: Root,
})

function Root() {
  return (
    <html lang="ar" dir="rtl">
      <head><HeadContent /></head>
      <body>
        <Outlet />
        <Scripts />
      </body>
    </html>
  )
}
