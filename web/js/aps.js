// Pure APS logic - no DOM access, so it can be unit-tested with `npm test`.
// NSC achievement levels (1-7). Per-university APS rules live in match.js (APS_RULES).

export const LIFE_ORIENTATION = 'Life Orientation';

export function apsPoints(mark) {
  if (mark >= 80) return 7;
  if (mark >= 70) return 6;
  if (mark >= 60) return 5;
  if (mark >= 50) return 4;
  if (mark >= 40) return 3;
  if (mark >= 30) return 2;
  return 1;
}

/** entries: [{subject, mark}] -> {errors:[], warnings:[]} */
export function validateEntries(entries) {
  const errors = [];
  const warnings = [];
  const seen = new Set();
  for (const { subject, mark } of entries) {
    if (!Number.isFinite(mark) || mark < 0 || mark > 100) {
      errors.push(`${subject}: enter a mark between 0 and 100.`);
    }
    if (seen.has(subject)) errors.push(`${subject} was selected more than once.`);
    seen.add(subject);
  }
  const counted = entries.filter(e => e.subject !== LIFE_ORIENTATION).length;
  if (entries.length === 0) errors.push('Add at least one subject and mark.');
  else if (counted < 6) warnings.push('Fewer than 6 subjects (excluding Life Orientation) - your APS may be understated.');
  return { errors, warnings };
}

/** Best 6 subjects, excluding Life Orientation. */
export function calculateAps(entries) {
  const scored = entries.map(e => ({ ...e, points: apsPoints(e.mark) }));
  const counted = scored
    .filter(e => e.subject !== LIFE_ORIENTATION)
    .sort((a, b) => b.points - a.points || b.mark - a.mark)
    .slice(0, 6);
  const total = counted.reduce((sum, s) => sum + s.points, 0);
  return { total, counted, scored };
}
