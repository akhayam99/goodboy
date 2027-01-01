// @vitest-environment node
import { readFileSync } from 'fs';
import { join } from 'path';
import { describe, expect, it } from 'vitest';
import { PAGE_TITLE_CLASS, PANE_RHYTHM, TYPE_ROLES } from '@goodboy/ui';
import { productSources } from './scanControls';

const css = readFileSync(join(__dirname, '..', '..', 'styles.css'), 'utf8');

const GRID_SURFACE = /<ListGrid\b|from '\.\/listGridTemplate'/;

const OFF_LEVEL_ROLE = /(?<![\w-])text-(?:display|body|read)(?![\w-])/g;

const LEVELS = [
  { level: 1, role: 'page', size: 22, lineHeight: 28 },
  { level: 2, role: 'heading', size: 15, lineHeight: 24 },
  { level: 3, role: 'prose', size: 15, lineHeight: 24 },
  { level: 4, role: 'ui', size: 13, lineHeight: 20 },
  { level: 5, role: 'meta', size: 12, lineHeight: 16 },
] as const;

type TokenParams = {
  readonly token: string;
};

const tokenPx = ({ token }: TokenParams): number => {
  const match = new RegExp(`${token}:\\s*(\\d+)px;`).exec(css);
  if (match === null) {
    throw new Error(`styles.css must declare ${token} in px`);
  }
  return Number(match[1]);
};

type ProblemParams = {
  readonly text: string;
};

const offLevelRolesIn = ({ text }: ProblemParams): ReadonlyArray<string> => [
  ...new Set(text.match(OFF_LEVEL_ROLE) ?? []),
];

describe('the five text levels', () => {
  it.each(LEVELS)('level $level, $role, is $size on a $lineHeight line', (entry) => {
    expect(tokenPx({ token: `--text-${entry.role}` })).toBe(entry.size);
    expect(tokenPx({ token: `--text-${entry.role}--line-height` })).toBe(entry.lineHeight);
  });

  it('steps down from the page title to meta: 22, 15, 15, 13, 12', () => {
    const sizes = ['page', 'prose', 'heading', 'ui', 'meta'].map((role) =>
      tokenPx({ token: `--text-${role}` }),
    );
    expect(sizes).toEqual([22, 15, 15, 13, 12]);
  });

  it('keeps the title of a narrow pane at 18 on the same 28px line, so no head changes height', () => {
    expect(tokenPx({ token: '--text-title' })).toBe(18);
    expect(tokenPx({ token: '--text-title--line-height' })).toBe(28);
    expect(PAGE_TITLE_CLASS).toBe('text-title @min-page-title/title:text-page');
    expect(css).toMatch(/--container-page-title:\s*560px;/);
  });

  it('tightens both titles and weighs them 600', () => {
    expect(css).toContain('--text-page--letter-spacing: -0.018em;');
    expect(css).toContain('--text-page--font-weight: 600;');
    expect(css).toContain('--text-title--letter-spacing: -0.012em;');
    expect(css).toContain('--text-title--font-weight: 600;');
  });

  it('lets one place size the title of a page', () => {
    const owners = productSources()
      .filter(({ text }) => /(?<![\w-])text-page(?![\w-])/.test(text))
      .map(({ path }) => path);
    expect(owners).toEqual(['packages/ui/src/pageTitleClass.ts']);
  });

  it('keeps one reading level: text-read is merged into text-prose', () => {
    expect(TYPE_ROLES).not.toContain('read');
    expect(css).not.toMatch(/--text-read\b/);
    const offenders = productSources()
      .filter(({ text }) => /(?<![\w-])text-read(?![\w-])/.test(text))
      .map(({ path }) => path);
    expect(offenders).toEqual([]);
  });
});

describe('levels on ListGrid surfaces', () => {
  it('finds the ListGrid primitive itself, so the scan cannot go blind', () => {
    const paths = productSources()
      .filter(({ text }) => GRID_SURFACE.test(text))
      .map(({ path }) => path);
    expect(paths).toContain('packages/ui/src/components/ListGrid/ListGrid.tsx');
  });

  it('keeps every file that renders a ListGrid on the five levels, text-ui and text-code', () => {
    const offenders = productSources()
      .filter(({ text }) => GRID_SURFACE.test(text))
      .flatMap(({ path, text }) => offLevelRolesIn({ text }).map((role) => `${path}: ${role}`));
    expect(
      offenders,
      `A ListGrid surface reads in the five levels (packages/ui/DESIGN-SYSTEM.md#five-levels): title, heading, prose, ui, meta. text-display, text-body and text-read are off the ladder.\n${offenders.join('\n')}`,
    ).toEqual([]);
  });
});

const FEATURES = join(__dirname, '..', '..', 'features');

type SourceParams = {
  readonly path: string;
};

const featureSource = ({ path }: SourceParams): string =>
  readFileSync(join(FEATURES, path), 'utf8');

describe('levels on the overview and the runs pages', () => {
  it('spaces the page groups 32px apart, set by the parent gap', () => {
    expect(PANE_RHYTHM.stack).toContain('gap-section');
    for (const path of ['session/components/SessionOverviewPane/CentralColumn.tsx']) {
      expect(featureSource({ path }), path).toContain('PANE_RHYTHM.stack');
    }
  });
});
