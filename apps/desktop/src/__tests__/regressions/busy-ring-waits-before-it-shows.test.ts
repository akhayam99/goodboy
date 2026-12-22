// @vitest-environment node
import { readFileSync } from 'fs';
import { join } from 'path';
import { describe, expect, it } from 'vitest';

const CSS = readFileSync(join(__dirname, '..', '..', 'styles.css'), 'utf8');

const ruleOf = ({ selector }: { selector: string }): string => {
  const start = CSS.indexOf(`${selector} {`);
  expect(start).toBeGreaterThanOrEqual(0);
  const end = CSS.indexOf('\n}\n', start);
  return CSS.slice(start, end);
};

describe('the busy ring of a local control', () => {
  it('starts hidden and shows after 150 ms, in the one rule every busy control shares', () => {
    const rule = ruleOf({ selector: '.spin-border-control::before' });
    expect(rule).toContain('transition: opacity 0ms linear var(--hold-busy-ring)');
    expect(CSS).toContain('--hold-busy-ring: 150ms;');
    expect(rule).toMatch(/@starting-style\s*\{\s*opacity: 0;/);
  });

  it('shows at once on a control whose busy look already waited in usePendingMark', () => {
    const rule = ruleOf({ selector: '.spin-border-control.spin-border-marked::before' });
    expect(rule).toContain('transition: none');
  });

  it('is not delayed on the running marks that use the plain spin-border', () => {
    expect(ruleOf({ selector: '.spin-border::before' })).not.toContain('transition');
  });
});
