import { normalizeRate, parseNumber } from '../../../src/modules/diagnosis/normalize';

test('比率 >1 时按百分数换算', () => {
  expect(normalizeRate('ctr', 6.62)).toBeCloseTo(0.0662);
});

test('比率已是 0-1 时保持', () => {
  expect(normalizeRate('ctr', 0.0662)).toBeCloseTo(0.0662);
});

test('非比率字段不换算', () => {
  expect(normalizeRate('cpi', 17.34)).toBe(17.34);
});

test('parseNumber 解析数字与空', () => {
  expect(parseNumber('12.5')).toBe(12.5);
  expect(parseNumber('')).toBeUndefined();
  expect(parseNumber(null)).toBeUndefined();
});
