import { readFileSync } from 'fs';
import { join } from 'path';
import { describe, expect, it } from 'vitest';

const STYLES = readFileSync(join(__dirname, '..', '..', 'styles.css'), 'utf8');

const utilityBody = (name: string): string => {
  const start = STYLES.indexOf(`@utility ${name} {`);
  if (start < 0) {
    throw new Error(`utility ${name} missing`);
  }
  const end = STYLES.indexOf('\n}\n', start);
  return STYLES.slice(start, end);
};

describe('drop-chip', () => {
  const body = utilityBody('drop-chip');

  it('paints opaque floating, with no blur and no translucent fill', () => {
    expect(body).toContain('background-color: var(--color-floating);');
    expect(body).not.toContain('backdrop-filter');
    expect(body).not.toContain('transparent');
  });

  it('draws a hairline under forced colors', () => {
    expect(body).toContain('forced-colors: active');
    expect(body).toContain('CanvasText');
  });
});

describe('drop-zone', () => {
  const body = utilityBody('drop-zone');

  it('is a dashed hairline over a faint wash, with no blur', () => {
    expect(body).toContain('1px dashed');
    expect(body).toContain('var(--color-foreground) 3%');
    expect(body).not.toContain('backdrop-filter');
  });

  it('is a dashed CanvasText outline with no fill under forced colors', () => {
    expect(body).toMatch(
      /forced-colors: active\) \{\s*background-color: transparent;\s*border: 1px dashed CanvasText;/,
    );
  });

  it('fades only when motion is allowed', () => {
    expect(body).toMatch(/prefers-reduced-motion: no-preference\) \{\s*transition:/);
  });
});
