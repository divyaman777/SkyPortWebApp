/** Around the app itself, not around the light pages for cities: its styles, what search engines should know, and words for browsers without scripts. */

import { DESCRIPTION, SHARE_IMAGE, SITE_URL } from '@/lib/site';
import { START_MAPS } from '@/lib/start/maps';
import './phone.css';
import './ride.css';
import './point.css';
import './starship.css';
import './studio.css';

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
    'Point your phone at the sky and see the names of stars, planets and satellites',
    'When and where to see the space station from more than 120 cities, ten days ahead',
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

export default function AppLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <>
      {/* The Earth of the start page: needed at once, but only found once the code runs */}
      <link rel="preload" as="image" href={START_MAPS.day} crossOrigin="anonymous" fetchPriority="high" />
      <link rel="preload" as="image" href={START_MAPS.masks} crossOrigin="anonymous" fetchPriority="high" />
      <link rel="preconnect" href="https://celestrak.org" />
      <link rel="preconnect" href="https://cdn.star.nesdis.noaa.gov" />
      <link rel="dns-prefetch" href="https://celestrak.org" />
      <link rel="dns-prefetch" href="https://cdn.star.nesdis.noaa.gov" />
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
            <li><a href="/iss">The space station over your city</a>: when and where to look, ten days ahead</li>
            <li><a href="/point">Point your phone at the sky</a>: the names of the stars, planets and satellites in front of you</li>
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
    </>
  );
}
