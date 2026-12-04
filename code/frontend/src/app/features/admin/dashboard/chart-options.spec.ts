import { shortMoney } from './chart-options';

describe('shortMoney', () => {
  it('follows the spec table', () => {
    const cases: [number, string][] = [
      [0, '0đ'], [500, '500đ'], [850_000, '850k'], [1_500, '2k'], [999_600, '1tr'],
      [8_410_000, '8tr4'], [8_000_000, '8tr'], [80_450_000, '80tr5'], [9_960_000, '10tr'],
      [125_000_000, '125tr'], [999_960_000, '1tỷ'], [1_230_000_000, '1tỷ2'], [12_345_000_000, '12tỷ3'],
    ];
    for (const [value, text] of cases) expect(shortMoney(value)).toBe(text);
  });
});
