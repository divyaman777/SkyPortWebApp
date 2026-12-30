/** What can be seen without a telescope. Smaller magnitudes are brighter. */

/** The faintest star that most people find, by the height of the Sun in degrees. By day only the Moon is left, unless it is a thin sickle. */
const FAINTEST: [sun: number, magnitude: number][] = [[-18, 5], [-12, 4], [-9, 2.5], [-6, 0.5], [-3, -2.5], [0, -4], [6, -8]];
const NEVER = 5; // the limit of an ordinary dark sky

function faintestSeen(sunElevation: number): number {
  if (sunElevation <= FAINTEST[0][0]) return FAINTEST[0][1];
  for (let k = 1; k < FAINTEST.length; k++) {
    const [[fromSun, from], [toSun, to]] = [FAINTEST[k - 1], FAINTEST[k]];
    if (sunElevation <= toSun) return from + ((to - from) * (sunElevation - fromSun)) / (toSun - fromSun);
  }
  return FAINTEST.at(-1)![1];
}

const BEHIND_HOUSES = 7; // degrees

export interface EyeNote { isVisible: boolean; text: string }

/** For planets and stars that are up. */
export function eyeNote(magnitude: number, sunElevation: number, elevation = 90): EyeNote {
  if (magnitude > NEVER) return { isVisible: false, text: 'Too faint for the eye. Binoculars show it' };
  if (magnitude > faintestSeen(sunElevation)) return { isVisible: false, text: 'It is there, but the sky is too light to see it now' };
  if (elevation < BEHIND_HOUSES) return { isVisible: true, text: 'Very low: you need a free view to the horizon' };
  if (magnitude > 3) return { isVisible: true, text: 'You can see it away from city lights' };
  return { isVisible: true, text: 'You can see it now if the sky is clear' };
}
