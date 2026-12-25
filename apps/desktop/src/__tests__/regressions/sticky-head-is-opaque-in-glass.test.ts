// @vitest-environment node
import { readFileSync } from 'fs';
import { join } from 'path';
import { describe, expect, it } from 'vitest';
import { SHEET_CLASSES } from '@goodboy/ui';

const SRC = join(__dirname, '..', '..');
const UI = join(SRC, '..', '..', '..', 'packages', 'ui', 'src', 'components');

const styles = readFileSync(join(SRC, 'styles.css'), 'utf8');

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

describe('the page is a solid sheet, in glass and in solid', () => {
  it('has no see-through sheet fill left in the styles', () => {
    expect(styles).not.toMatch(/sheet-fill|sheet-solid|@utility bg-sheet/);
  });

  it.each(['AppShell.tsx', 'DrawerColumn.tsx', 'DrawerDetailGroup.tsx', 'StudioRailLayout.tsx'])(
    'paints the sheet of %s with the page background',
    (file) => {
      expect(readFileSync(join(UI, file), 'utf8')).toContain('bg-background');
    },
  );

  it('gives a sheet one edge line and no shadow', () => {
    Object.values(SHEET_CLASSES).forEach((classes) => {
      expect(classes).toContain('border-frame-edge');
      expect(classes).not.toMatch(/shadow|material/);
    });
  });

  it('paints the page head and the frosts from the same background', () => {
    expect(bodyOf({ selector: '@utility sticky-surface-head' })).toContain(
      'background-color: var(--color-background)',
    );
    expect(bodyOf({ selector: '@utility sticky-surface {' })).toContain(
      'color-mix(in oklab, var(--color-background) 80%, transparent)',
    );
    expect(bodyOf({ selector: '@utility panel-on-page' })).toContain(
      '--panel-surface: var(--color-background)',
    );
  });
});
