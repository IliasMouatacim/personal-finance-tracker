import { describe, expect, it } from 'vitest';
import { axisMax } from './axis';
import { safeNext } from './paths';

describe('axisMax', () => {
  it('covers the amount with four whole-dollar steps', () => {
    for (const cents of [0, 1, 399, 401, 999, 1500, 2001, 9999, 10000, 10001, 526999, 1e10]) {
      const max = axisMax(cents);
      expect(max).toBeGreaterThanOrEqual(cents);
      expect((max / 4) % 100).toBe(0);
    }
    expect(axisMax(527000)).toBe(600000);
  });
});

describe('safeNext', () => {
  it('only ever leads to a page of this app', () => {
    expect(safeNext('/budgets')).toBe('/budgets');
    for (const next of [null, '', '//evil.example', 'https://evil.example', '/\\evil.example']) {
      expect(safeNext(next)).toBe('/dashboard');
    }
  });
});
