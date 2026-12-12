import { describe, expect, it } from 'vitest';

import { changed, display } from './importDiff';

describe('import diff helpers', () => {
  it('flags a changed cell regardless of case and spacing', () => {
    expect(changed('  rAHUL sharma ', 'Rahul Sharma')).toBe(true);
    expect(changed('30 days', '30')).toBe(true);
  });

  it('leaves equal values unflagged', () => {
    expect(changed('python', 'python')).toBe(false);
    expect(changed('', null)).toBe(false);
  });

  it('renders empty values as a dash and arrays as a list', () => {
    expect(display(null)).toBe('—');
    expect(display(['python', 'sql'])).toBe('python, sql');
  });
});
