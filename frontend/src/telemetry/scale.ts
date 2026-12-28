/** The top of a chart: a round number that is at least as high as the highest value. */
export function roundTop(highest: number) {
  if (highest <= 10) return 10
  const power = 10 ** Math.floor(Math.log10(highest))
  const step = [1, 2, 4, 6, 8, 10].find((step) => step * power >= highest)!
  return step * power
}
