// @vitest-environment node
import { readFileSync } from 'fs';
import { join } from 'path';
import { describe, expect, it } from 'vitest';

const ROOT = join(__dirname, '..', '..', '..', '..', '..');

const SENTENCE = 'One goal in, a reviewed branch out.';

const PUSH_LINE = 'Goodboy pushes nothing until you say so.';

const SERVERS_LINE = 'The app has no servers of ours.';

const README = 'README.md';

const HERO = join('website', 'src', 'pages', 'home', 'sections', 'Hero.tsx');

const AGENTS_STEP = join(
  'apps',
  'desktop',
  'src',
  'features',
  'onboarding',
  'OnboardingWizard',
  'steps',
  'AgentsStep.tsx',
);

const GUIDE_OVERVIEW = join(
  'apps',
  'desktop',
  'src',
  'features',
  'settings',
  'components',
  'GuideStudio',
  'startChapters.ts',
);

const SENTENCE_PLACES: ReadonlyArray<readonly [string, string]> = [
  ['the README', README],
  ['the website hero', HERO],
  ['the Agents step', AGENTS_STEP],
  ['the Guide overview', GUIDE_OVERVIEW],
];

const PUSH_PLACES: ReadonlyArray<readonly [string, string]> = [
  ['the README', README],
  ['the website hero', HERO],
  ['the Agents step', AGENTS_STEP],
];

const SERVERS_PLACES: ReadonlyArray<readonly [string, string]> = [
  ['the README', README],
  ['the website hero', HERO],
];

const flat = (path: string): string => readFileSync(join(ROOT, path), 'utf8').replace(/\s+/g, ' ');

describe('Goodboy has one sentence', () => {
  it.each(SENTENCE_PLACES)('opens %s with the same sentence', (_name, path) => {
    expect(flat(path)).toContain(SENTENCE);
  });

  it.each(PUSH_PLACES)('says in %s what Goodboy pushes', (_name, path) => {
    expect(flat(path)).toContain(PUSH_LINE);
  });

  it.each(SERVERS_PLACES)('says in %s that the app has no servers of ours', (_name, path) => {
    expect(flat(path)).toContain(SERVERS_LINE);
  });

  it('links the README and the hero to the Your data section SECURITY.md keeps', () => {
    expect(flat(README)).toContain('(./SECURITY.md#your-data)');
    expect(flat(HERO)).toContain('`${SITE.security}#your-data`');
    expect(flat(join('website', 'src', 'lib', 'site.ts'))).toContain(
      'security: `${BLOB}/SECURITY.md`',
    );
    expect(readFileSync(join(ROOT, 'SECURITY.md'), 'utf8')).toMatch(/^## Your data$/m);
  });

  it('is one sentence of at most 20 words, with no unexplained acronym', () => {
    expect(SENTENCE.split(/\s+/).length).toBeLessThanOrEqual(20);
    expect(SENTENCE.split(/(?<=[.?!])\s+/)).toHaveLength(1);
    expect(SENTENCE).not.toMatch(/\bADE\b/);
  });
});
