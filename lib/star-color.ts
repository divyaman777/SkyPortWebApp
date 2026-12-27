/** Colour of a star from its B-V index: Ballesteros' temperature, then that of a black body. Channels 0 to 1 as a screen takes them. */
export function starColor(bv: number): [red: number, green: number, blue: number] {
  const kelvin = 4600 * (1 / (0.92 * bv + 1.7) + 1 / (0.92 * bv + 0.62));
  const t = kelvin / 100;
  const red = t <= 66 ? 255 : 329.7 * Math.pow(t - 60, -0.1332);
  const green = t <= 66 ? 99.47 * Math.log(t) - 161.12 : 288.12 * Math.pow(t - 60, -0.0755);
  const blue = t >= 66 ? 255 : t <= 19 ? 0 : 138.52 * Math.log(t - 10) - 305.04;
  const channel = (value: number) => Math.min(1, Math.max(0, value / 255));
  return [channel(red), channel(green), channel(blue)];
}
