import { createRootRoute, HeadContent, Outlet, Scripts } from '@tanstack/react-router'

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1, viewport-fit=cover' },
      { name: 'theme-color', content: '#100e14' },
      { title: 'خيط من نور' },
      { name: 'description', content: 'قصة حب عربية تُروى بخيط واحد من نور.' },
    ],
    links: [{ rel: 'preload', href: '/reem-kufi.woff', as: 'font', type: 'font/woff', crossOrigin: 'anonymous' }],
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
