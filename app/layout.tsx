import type { Metadata, Viewport } from 'next'
import { JetBrains_Mono, Jost, VT323, Share_Tech_Mono } from 'next/font/google'
import { GoogleAnalytics } from '@next/third-parties/google'
import { ARRIVAL_SCRIPT } from '@/lib/start/arrival'
import { START_MAPS } from '@/lib/start/maps'
import './globals.css'
import './phone.css'
import './ride.css'
import './starship.css'
import './studio.css'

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

const SITE_URL = 'https://skyport.space';
/** Taken from the start page itself; DEVELOPMENT.md says how. A new picture needs a new name, or sites keep showing the old one. */
const SHARE_IMAGE = '/share-earth.jpg';
const TITLE = 'Skyport — Real-Time 3D Satellite Tracker | ISS, Starlink, JWST Live';
const DESCRIPTION =
  'Free real-time 3D satellite tracker. See the ISS, Starlink and thousands of other satellites live, find what is above you, then fly to the Moon, Mars and beyond.';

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
  const webAppJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'WebApplication',
    name: 'Skyport',
    url: SITE_URL,
    description: DESCRIPTION,
    applicationCategory: 'EducationalApplication',
    operatingSystem: 'Any',
    browserRequirements: 'Requires WebGL',
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
    author: { '@type': 'Person', name: 'Divyaman', url: SITE_URL },
    creator: { '@type': 'Person', name: 'Divyaman' },
    keywords: 'satellite tracker, ISS tracker, Starlink, Artemis II, 3D, real-time, space',
    image: `${SITE_URL}${SHARE_IMAGE}`,
    screenshot: `${SITE_URL}${SHARE_IMAGE}`,
    featureList: [
      'Real-time satellite positions via SGP4 propagation',
      'Every active satellite, about 17,000, at its live position',
      'A 100-second ride from your own city to Saturn, a nebula and back',
      'What is above you now, and when the ISS passes next',
      'Pictures and videos of your sky tonight to share',
      'Every active Starlink satellite',
      'Replay of the Artemis II flight around the Moon on its recorded path',
      'The solar system, with landing places on the Moon and Mars',
      'GOES weather satellite imagery',
      'ISS live audio streams',
      'Deep Space Network status',
      'Amateur radio transponder frequencies',
    ],
    softwareVersion: '1.0.0',
    inLanguage: 'en',
  };

  const webSiteJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: 'Skyport',
    url: SITE_URL,
    description: DESCRIPTION,
    inLanguage: 'en',
    publisher: {
      '@type': 'Person',
      name: 'Divyaman',
      url: SITE_URL,
    },
  };

  const faqJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: [
      {
        '@type': 'Question',
        name: 'What is Skyport?',
        acceptedAnswer: {
          '@type': 'Answer',
          text: 'Skyport is a free, real-time 3D satellite tracker that runs entirely in your browser. It shows the live positions of about 17,000 active satellites, among them the ISS, Hubble, Starlink, Tiangong and the GOES weather satellites, from real orbital data published by CelesTrak.',
        },
      },
      {
        '@type': 'Question',
        name: 'How does Skyport track satellites in real time?',
        acceptedAnswer: {
          '@type': 'Answer',
          text: 'Skyport calculates each satellite\'s position with SGP4, the standard model for this kind of data, from orbital data published by CelesTrak. The full list is renewed twice a day.',
        },
      },
      {
        '@type': 'Question',
        name: 'Can I track the ISS live on Skyport?',
        acceptedAnswer: {
          '@type': 'Answer',
          text: 'Yes. Skyport shows the International Space Station\'s live position, altitude, velocity, orbital period, and inclination. You can click on the ISS to see detailed telemetry and listen to live ISS audio streams.',
        },
      },
      {
        '@type': 'Question',
        name: 'Does Skyport track Starlink satellites?',
        acceptedAnswer: {
          '@type': 'Answer',
          text: 'Yes. Skyport shows every active Starlink satellite at its live position and can draw the likely laser links between neighbours. Click any of them for its orbit and specifications.',
        },
      },
      {
        '@type': 'Question',
        name: 'Is Skyport free to use?',
        acceptedAnswer: {
          '@type': 'Answer',
          text: 'Yes, Skyport is completely free, with no login and no ads. It runs in your browser using WebGL and Three.js.',
        },
      },
    ],
  };

  return (
    // The script below adds an attribute that React does not know about
    <html lang="en" className="dark" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: ARRIVAL_SCRIPT }} />
        {/* The Earth of the start page: needed at once, but only found once the code runs */}
        <link rel="preload" as="image" href={START_MAPS.day} crossOrigin="anonymous" fetchPriority="high" />
        <link rel="preload" as="image" href={START_MAPS.masks} crossOrigin="anonymous" fetchPriority="high" />
        <link rel="preconnect" href="https://celestrak.org" />
        <link rel="preconnect" href="https://cdn.star.nesdis.noaa.gov" />
        <link rel="dns-prefetch" href="https://celestrak.org" />
        <link rel="dns-prefetch" href="https://cdn.star.nesdis.noaa.gov" />
      </head>
      <body className={`${jetbrainsMono.variable} ${vt323.variable} ${shareTechMono.variable} ${jost.variable} font-mono antialiased`}>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(webAppJsonLd) }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(webSiteJsonLd) }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }}
        />
        {children}
        <noscript>
          <style>{'.start-page { display: none }'}</style>
          <div style={{ padding: '2rem', maxWidth: '800px', margin: '0 auto', fontFamily: 'system-ui, sans-serif', color: '#e0e0e0', backgroundColor: '#0a0a0f' }}>
            <h1>Skyport — Real-Time 3D Satellite Tracker</h1>
            <p>Skyport is a free, browser-based 3D satellite tracker that shows the live positions of about 17,000 active satellites around the Earth, calculated from real orbital data published by CelesTrak.</p>
            <h2>Satellites We Track</h2>
            <ul>
              <li><strong>ISS (International Space Station)</strong> — NORAD 25544, LEO 408 km, live audio streams</li>
              <li><strong>Hubble Space Telescope</strong> — NORAD 20580, LEO 547 km</li>
              <li><strong>JWST (James Webb Space Telescope)</strong> — L2 Lagrange point, 1.5 million km from Earth</li>
              <li><strong>Starlink</strong> — every active satellite, with the likely laser links between neighbours</li>
              <li><strong>Tiangong Space Station</strong> — NORAD 48274, LEO 390 km</li>
              <li><strong>GOES-19 &amp; GOES-18</strong> — Geostationary weather satellites, live imagery</li>
              <li><strong>NOAA-19</strong> — Retired polar-orbiting weather satellite, still in orbit at 870 km</li>
              <li><strong>Landsat 9</strong> — Earth observation, LEO 705 km</li>
              <li><strong>AO-91 (RadFxSat)</strong> — Amateur radio CubeSat, LEO 450 km</li>
              <li><strong>Artemis II (Orion)</strong> — a replay of its April 2026 flight around the Moon, on the path recorded by NASA</li>
            </ul>
            <h2>Features</h2>
            <ul>
              <li><a href="/ride">Take me to space</a>: a 100-second ride from your own city to Saturn, a nebula and back</li>
              <li>What is above you now, and when the ISS passes next</li>
              <li><a href="/tonight">My sky tonight</a>: a picture or video of what flies over you, to share</li>
              <li>The solar system, with its spacecraft and landing places on the Moon and Mars</li>
              <li>Launch pads, observatories and antennas on real terrain</li>
              <li>GOES weather satellite imagery</li>
              <li>ISS live audio streams and Deep Space Network status</li>
              <li>Amateur radio transponder frequencies</li>
            </ul>
            <h2>Frequently Asked Questions</h2>
            <h3>What is Skyport?</h3>
            <p>Skyport is a free, real-time 3D satellite tracker that runs entirely in your browser. It shows the live positions of about 17,000 active satellites from real orbital data published by CelesTrak.</p>
            <h3>How does Skyport track satellites?</h3>
            <p>Skyport calculates each position with SGP4, the standard model for this kind of data. The full list of orbits is renewed twice a day.</p>
            <h3>Is Skyport free?</h3>
            <p>Yes, with no login and no ads. It runs in your browser using WebGL.</p>
            <p>Please enable JavaScript to use the interactive 3D satellite tracker.</p>
            <p><a href="https://skyport.space" style={{ color: '#00D4FF' }}>Visit Skyport</a></p>
          </div>
        </noscript>
        <GoogleAnalytics gaId="G-PBGTL2VJEW" />
      </body>
    </html>
  )
}
