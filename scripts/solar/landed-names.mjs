/** Names short enough for a label. The full ones are in the panel. */

const SHORT = {
  'Lunar Roving Vehicle': 'rover', '(Saturn S-IVB)': '', '(descent stage)': '', '(ascent stage)': 'ascent stage', 'Lunar Module': '',
};

export function shortName(id, name) {
  const cut = Object.entries(SHORT).reduce((text, [long, short]) => text.replace(long, short), name);
  return cut.replace(/"([^"]+)"/g, '$1').replace(/'/g, '’').replace(/\s+/g, ' ').trim();
}
