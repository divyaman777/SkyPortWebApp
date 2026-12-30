/** How to find the space station with one's own eyes, and what the rest of the site has to offer for it. */

const LINKS: [name: string, note: string, picture: string, address: string][] = [
  ['Point your phone at the sky', 'The name of every star, planet and satellite', 'point', '/point'],
  ['See it live from space', 'Where the space station is right now, in 3D', 'tonight', '/?sat=iss'],
  ['A picture of your sky tonight', 'Made for your city, to share with friends', 'posters', '/tonight'],
];

export function MoreToSee({ city }: { city: string | null }) {
  return (
    <>
      <section aria-labelledby="how">
        <h2 id="how">How to spot it</h2>
        <ul className="city-how">
          <li><b>A steady light that glides.</b> It does not blink. If it blinks or has colours, it is a plane.</li>
          <li><b>No telescope needed.</b> It shines because the Sun lights it, while it is already dark {city ? `in ${city}` : 'down here'}.</li>
          <li><b>Give your eyes ten minutes.</b> Go where no lamp shines into them, and look a little before the time.</li>
          <li><b>It may vanish in the middle of the sky.</b> Then it has flown into the Earth’s shadow.</li>
        </ul>
      </section>
      <section aria-label="More from Skyport">
        <ul className="city-more">
          {LINKS.map(([name, note, picture, address]) => (
            <li key={address}>
              <a href={address}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/phone/${picture}.webp`} alt="" loading="lazy" decoding="async" width="540" height="459" />
                <span><b>{name}</b>{note}</span>
              </a>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
