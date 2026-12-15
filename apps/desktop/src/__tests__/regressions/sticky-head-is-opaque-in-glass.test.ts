// @vitest-environment node
import { readFileSync } from 'fs';
import { join } from 'path';
import { describe, expect, it } from 'vitest';

const styles = readFileSync(join(__dirname, '..', '..', 'styles.css'), 'utf8');

type BodyParams = {
  readonly selector: string;
};

const bodyOf = ({ selector }: BodyParams): string => {
  const start = styles.indexOf(selector);
  if (start < 0) {
    return '';
  }
  const open = styles.indexOf('{', start);
  const close = styles.indexOf('\n}', open);
  return styles.slice(open, close);
};

describe('a pinned head reads over what scrolls under it, in glass and in solid', () => {
  it('finds the body of a rule and nothing for a missing one', () => {
    expect(bodyOf({ selector: '@utility sticky-surface-head' })).toContain('background-color');
    expect(bodyOf({ selector: '@utility not-a-real-utility' })).toBe('');
  });

  it('keeps the solid sheet colour on the root, out of reach of the glass sheet fill', () => {
    expect(bodyOf({ selector: '\n:root {\n  --sheet-solid' })).toContain(
      '--sheet-solid: var(--color-background)',
    );
    expect(bodyOf({ selector: '@utility bg-sheet' })).toContain(
      '--color-background: var(--material-sheet-fill)',
    );
  });

  it('paints the page head with the solid sheet colour, never the translucent sheet fill', () => {
    const head = bodyOf({ selector: '@utility sticky-surface-head' });

    expect(head).toContain('background-color: var(--sheet-solid)');
    expect(head).not.toContain('--color-background');
  });

  it('frosts the other sticky surfaces from the solid colour too', () => {
    expect(bodyOf({ selector: '@utility sticky-surface {' })).toContain(
      'color-mix(in oklab, var(--sheet-solid) 80%, transparent)',
    );
    expect(bodyOf({ selector: '@utility panel-on-page' })).toContain(
      '--panel-surface: var(--sheet-solid)',
    );
  });
});
