import type { Metadata, Viewport } from 'next'
import { Inter, Plus_Jakarta_Sans } from 'next/font/google'
import './globals.css'
import { Providers } from './providers'

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
})

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  variable: '--font-plus-jakarta',
  display: 'swap',
})

export const metadata: Metadata = {
  title: 'TintaRoja — Tu banco de preguntas para oposiciones',
  description: 'Practica tests tipo test extraídos de PDFs de tu academia. Modo estudio, estadísticas y revisión.',
  keywords: ['oposiciones', 'tests', 'estudio', 'preguntas', 'CEAPRO', 'tipo test'],
  authors: [{ name: 'FranVi' }],
  openGraph: {
    title: 'TintaRoja — Tu banco de preguntas para oposiciones',
    description: 'Practica tests tipo test extraídos de PDFs de tu academia.',
    type: 'website',
  },
  // PWA metadata
  manifest: '/manifest.json',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'TintaRoja',
  },
  formatDetection: {
    telephone: false,
  },
  // Icons
  icons: {
    icon: [
      { url: '/icons/icon-72x72.png', sizes: '72x72', type: 'image/png' },
      { url: '/icons/icon-96x96.png', sizes: '96x96', type: 'image/png' },
      { url: '/icons/icon-128x128.png', sizes: '128x128', type: 'image/png' },
      { url: '/icons/icon-144x144.png', sizes: '144x144', type: 'image/png' },
      { url: '/icons/icon-152x152.png', sizes: '152x152', type: 'image/png' },
      { url: '/icons/icon-192x192.png', sizes: '192x192', type: 'image/png' },
      { url: '/icons/icon-384x384.png', sizes: '384x384', type: 'image/png' },
      { url: '/icons/icon-512x512.png', sizes: '512x512', type: 'image/png' },
    ],
    apple: [
      { url: '/icons/apple-touch-icon.png', sizes: '180x180', type: 'image/png' },
    ],
    shortcut: [
      { url: '/icons/icon-96x96.png', sizes: '96x96' },
    ],
    other: [
      { rel: 'apple-touch-icon', url: '/icons/apple-touch-icon.png', sizes: '180x180' },
      { rel: 'manifest', url: '/manifest.json' },
    ],
  },
}

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#F8F9FA' },
    { media: '(prefers-color-scheme: dark)', color: '#121316' },
  ],
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
  viewportFit: 'cover',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="es" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        {/* PWA specific meta tags for better iOS support */}
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="default" />
        <meta name="apple-mobile-web-app-title" content="TintaRoja" />
        <meta name="application-name" content="TintaRoja" />
        <meta name="theme-color" content="#D70F21" media="(prefers-color-scheme: light)" />
        <meta name="theme-color" content="#E11D2E" media="(prefers-color-scheme: dark)" />
      </head>
      <body className={`${inter.variable} ${plusJakarta.variable} font-sans antialiased bg-light-background dark:bg-dark-background text-light-text dark:text-dark-text safe-area-inset-bottom`}>
        <Providers>{children}</Providers>
      </body>
    </html>
  )
}