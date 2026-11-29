import test from 'node:test';
import assert from 'node:assert/strict';
import { apsPoints, calculateAps, validateEntries } from '../web/js/aps.js';

test('apsPoints follows the 7-point scale boundaries', () => {
  const cases = [[100, 7], [80, 7], [79, 6], [70, 6], [69, 5], [60, 5], [59, 4], [50, 4], [49, 3], [40, 3], [39, 2], [30, 2], [29, 1], [0, 1]];
  for (const [mark, pts] of cases) assert.equal(apsPoints(mark), pts, `mark ${mark}`);
});

test('calculateAps uses best 6 subjects and ignores Life Orientation', () => {
  const entries = [
    { subject: 'Life Orientation', mark: 95 },
    { subject: 'Mathematics', mark: 85 }, { subject: 'English', mark: 75 }, { subject: 'Physical Sciences', mark: 65 },
    { subject: 'Life Sciences', mark: 55 }, { subject: 'Geography', mark: 45 }, { subject: 'Afrikaans', mark: 35 }
  ];
  const { total, counted } = calculateAps(entries);
  assert.equal(counted.length, 6);
  assert.ok(!counted.some(s => s.subject === 'Life Orientation'));
  assert.equal(total, 7 + 6 + 5 + 4 + 3 + 2);
});

test('validateEntries flags duplicates, bad marks and too few subjects', () => {
  const { errors, warnings } = validateEntries([{ subject: 'English', mark: 60 }, { subject: 'English', mark: 70 }, { subject: 'History', mark: 120 }]);
  assert.equal(errors.length, 2);
  assert.equal(warnings.length, 1);
});
