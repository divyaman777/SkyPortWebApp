/** Around the light pages for cities. They work without the app, and without any script. */

import { Jost } from 'next/font/google';
import './city.css';

/** The same letters as in the rest of the site, but needed at once here. */
const jost = Jost({ weight: ['300', '400', '500'], subsets: ['latin'], variable: '--font-city' });

export default function CityLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <div className={`city ${jost.variable}`}>
      <header className="city-top">
        <a href="/" className="city-logo">SKYPORT</a>
        <nav aria-label="Site">
          <a href="/iss">All cities</a>
          <a href="/">Live globe</a>
        </nav>
      </header>
      {children}
      <footer className="city-foot">
        <p>
          Orbits from <a href="https://celestrak.org">CelesTrak</a>, cities from <a href="https://www.geonames.org">GeoNames</a> (CC BY 4.0),{' '}
          clouds: <a href="https://open-meteo.com/">Weather data by Open-Meteo.com</a> (CC BY 4.0).
        </p>
        <p>Times can move by a minute or more when a station fires its engines. Skyport is free, without ads or a login, and not connected with any space agency.</p>
      </footer>
    </div>
  );
}
