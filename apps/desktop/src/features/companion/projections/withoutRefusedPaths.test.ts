// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { isRefusedPath } from './isRefusedPath';
import fixture from './refused-path.fixture.json';
import { withoutRefusedPaths } from './withoutRefusedPaths';

describe('withoutRefusedPaths', () => {
  it.each(fixture.refused)('%s is refused by the bridge and goes without its path', (text) => {
    const sent = withoutRefusedPaths({ value: text });

    expect(isRefusedPath({ text })).toBe(true);
    expect(isRefusedPath({ text: String(sent) })).toBe(false);
    expect(String(sent)).not.toMatch(/rowan[\\/]/i);
  });

  it.each(fixture.sent)('%s goes as it is', (text) => {
    expect(isRefusedPath({ text })).toBe(false);
    expect(withoutRefusedPaths({ value: text })).toBe(text);
  });

  it('cleans only the text that needs it, however deep it sits', () => {
    const value = {
      goal: 'Retry window',
      count: 2,
      isOpen: true,
      pr: null,
      activity: [{ id: 'a', text: 'Tester: wrote /Users/rowan/work/ledger-core/report.md' }],
    };

    expect(withoutRefusedPaths({ value })).toEqual({
      ...value,
      activity: [{ id: 'a', text: 'Tester: wrote report.md' }],
    });
  });
});
