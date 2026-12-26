// @vitest-environment node
import { readFileSync } from 'fs';
import { join } from 'path';
import { describe, expect, it } from 'vitest';

const ROOT = join(__dirname, '..', '..', '..', '..', '..');

const SENTENCE = 'One goal in, a reviewed branch out.';

const README_SENTENCE = 'Hand a task to your coding agents and get back a branch you can merge';

const LAUNCH_SENTENCE = 'You say what should get done. Agents do it in a branch of their own.';

const LAUNCH_PUSH_LINE = 'Nothing is pushed until you say so.';

const README_PUSH_LINE = 'the branch goes online if you say so, or if your level allows it.';

const SERVERS_LINE = 'Goodboy has no server, no account and no telemetry.';

const README = 'README.md';

const FIRST_LAUNCH = join(
  'apps',
  'desktop',
  'src',
  'features',
  'onboarding',
  'OnboardingWizard',
  'FirstLaunch.tsx',
);

const GUIDE_OVERVIEW = join(
  'apps',
  'desktop',
  'src',
  'features',
  'settings',
  'guide',
  'startChapters.ts',
);

const SENTENCE_PLACES: ReadonlyArray<readonly [string, string, string]> = [
  ['the README', README, README_SENTENCE],
  ['the first launch', FIRST_LAUNCH, LAUNCH_SENTENCE],
  ['the Guide overview', GUIDE_OVERVIEW, SENTENCE],
];

const PUSH_PLACES: ReadonlyArray<readonly [string, string, string]> = [
  ['the README', README, README_PUSH_LINE],
  ['the first launch', FIRST_LAUNCH, LAUNCH_PUSH_LINE],
];

const flat = (path: string): string =>
  readFileSync(join(ROOT, path), 'utf8').replaceAll('<br>', ' ').replace(/\s+/g, ' ');

describe('Goodboy says what it does in one sentence', () => {
  it.each(SENTENCE_PLACES)('opens %s with its sentence', (_name, path, sentence) => {
    expect(flat(path)).toContain(sentence);
  });

  it.each(PUSH_PLACES)('says in %s what Goodboy pushes', (_name, path, line) => {
    expect(flat(path)).toContain(line);
  });

  it('says in the README that Goodboy has no server', () => {
    expect(flat(README)).toContain(SERVERS_LINE);
  });

  it('links the README to the Your data section SECURITY.md keeps', () => {
    expect(flat(README)).toContain('(./SECURITY.md#your-data)');
    expect(readFileSync(join(ROOT, 'SECURITY.md'), 'utf8')).toMatch(/^## Your data$/m);
  });

  it.each([SENTENCE, README_SENTENCE])(
    'keeps "%s" to one sentence of at most 20 words, with no unexplained acronym',
    (sentence) => {
      expect(sentence.split(/\s+/).length).toBeLessThanOrEqual(20);
      expect(sentence.split(/(?<=[.?!])\s+/)).toHaveLength(1);
      expect(sentence).not.toMatch(/\bADE\b/);
    },
  );
});
