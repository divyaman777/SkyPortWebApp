/** The panels speak like a terminal: ORBITAL_PARAMETERS. On phones the same words are easier to read: "Orbital parameters". */

const KEEP = new Set(['NORAD', 'ID', 'TLE', 'JPL', 'GPS', 'GNSS', 'ISS', 'NASA', 'SSTV', 'APRS', 'FCC', 'ISL', '3D']);

export function plainWords(text: string): string {
  const words = text.replace(/_/g, ' ').split(' ').map(word => (KEEP.has(word) ? word : word.toLowerCase()));
  const sentence = words.join(' ');
  return sentence.charAt(0).toUpperCase() + sentence.slice(1);
}
