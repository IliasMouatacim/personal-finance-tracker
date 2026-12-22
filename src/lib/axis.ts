/**
 * Rounds an amount up to an axis maximum. Every quarter of it is a whole number
 * of dollars, so no tick label has to be rounded.
 */
export function axisMax(cents: number): number {
  const dollars = cents / 100;
  const small = [4, 8, 12, 20].find((max) => max >= dollars);
  if (small) return small * 100;

  const power = 10 ** Math.floor(Math.log10(dollars));
  const multiple = [1, 2, 4, 6, 8].find((m) => m * power >= dollars) ?? 10;
  return multiple * power * 100;
}
