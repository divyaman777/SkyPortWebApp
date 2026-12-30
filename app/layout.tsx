import type { Metadata, Viewport } from 'next'
import { JetBrains_Mono, Jost, VT323, Share_Tech_Mono } from 'next/font/google'
import { GoogleAnalytics } from '@next/third-parties/google'
import { DESCRIPTION, SHARE_IMAGE, SITE_URL, TITLE } from '@/lib/site'
import { ARRIVAL_SCRIPT } from '@/lib/start/arrival'
import './globals.css'

const jetbrainsMono = JetBrains_Mono({ 
  subsets: ["latin"],
  variable: '--font-jetbrains',
})

const vt323 = VT323({ 
  weight: '400',
  subsets: ["latin"],
  variable: '--font-vt323',
})

const shareTechMono = Share_Tech_Mono({ 
  weight: '400',
  subsets: ["latin"],
  variable: '--font-share-tech',
})

/** The typeface of the posters. Only downloaded when somebody makes one. */
const jost = Jost({
  weight: ['300', '400', '500'],
  subsets: ["latin", "latin-ext"],
  variable: '--font-jost',
  preload: false,
})

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: TITLE,
  description: DESCRIPTION,
  keywords: [
    'satellite tracker',
    'ISS tracker',
    'live satellite map',
    'Starlink tracker',
    'Artemis II',
    'space station tracker',
    '3D satellite',
    'real-time satellite tracking',
    'orbital mechanics',
    'Hubble',
    'JWST',
    'GOES weather satellite',
    'amateur radio satellite',
    'TLE data',
    'CelesTrak',
  ],
  authors: [{ name: 'Divyaman', url: SITE_URL }],
  creator: 'Divyaman',
  publisher: 'Skyport',
  applicationName: 'Skyport',
  category: 'Science & Technology',
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
  alternates: {
    canonical: SITE_URL,
  },
  openGraph: {
    type: 'website',
    url: SITE_URL,
    title: TITLE,
    description: DESCRIPTION,
    siteName: 'Skyport',
    locale: 'en_US',
    images: [
      {
        url: SHARE_IMAGE,
        width: 1200,
        height: 630,
        alt: 'The Earth in Skyport, half in daylight, surrounded by the satellites in orbit',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: TITLE,
    description: DESCRIPTION,
    images: [SHARE_IMAGE],
    creator: '@divyaman',
  },
  icons: {
    icon: [
      { url: '/favicon.ico', sizes: '48x48' },
      {
        url: '/icon-light-32x32.png',
        media: '(prefers-color-scheme: light)',
      },
      {
        url: '/icon-dark-32x32.png',
        media: '(prefers-color-scheme: dark)',
      },
      {
        url: '/icon.svg',
        type: 'image/svg+xml',
      },
    ],
    apple: '/apple-icon.png',
  },
  manifest: '/manifest.json',
  other: {
    'google-site-verification': 'googleb898c58da5a91152',
  },
}

export const viewport: Viewport = {
  themeColor: '#0a0a0f',
  colorScheme: 'dark',
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    // The script below adds an attribute that React does not know about
    <html lang="en" className="dark" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: ARRIVAL_SCRIPT }} />
      </head>
      <body className={`${jetbrainsMono.variable} ${vt323.variable} ${shareTechMono.variable} ${jost.variable} font-mono antialiased`}>
        {children}
        <GoogleAnalytics gaId="G-PBGTL2VJEW" />
      </body>
    </html>
  )
}
