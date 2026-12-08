// @vitest-environment node
import { readFileSync, writeFileSync } from 'fs';
import { join } from 'path';
import { describe, expect, it } from 'vitest';
import { KEY_STORAGE_NOTE } from '../../shared/copy/storageNotes';
import { countsOf } from './countsOf';
import { failOnSlack } from './failOnSlack';
import { productSources } from './productSources';

const BASELINE_PATH = join(__dirname, 'one-sentence-one-place.baseline.json');
const IS_UPDATING = process.env.GOODBOY_UPDATE_BASELINE === '1';

type Repeat = {
  readonly id: string;
  readonly pattern: RegExp;
  readonly fix: string;
};

const SAID_ONCE: ReadonlyArray<Repeat> = [
  {
    id: 'keychain',
    pattern: /\bkeychain\b/gi,
    fix: 'show KEY_STORAGE_NOTE once, in the foot of the connect form; the Guide explains the rest',
  },
  {
    id: 'own-servers',
    pattern: /\bnever touches Goodboy's own servers|\bno servers of ours\b/gi,
    fix: 'say it once in the Guide chapter of Accounts',
  },
];

type TwoNames = {
  readonly number: string;
  readonly one: string;
  readonly drift: string;
  readonly drifts: RegExp;
};

const TWO_NAMES: ReadonlyArray<TwoNames> = [
  {
    number: 'median time of a session',
    one: 'Median session',
    drift: 'Median wall-clock',
    drifts: /Median wall-clock/g,
  },
  {
    number: 'sessions blocked on an answer',
    one: 'Blocked on a question',
    drift: 'Waiting on open questions',
    drifts: /Waiting on open questions/g,
  },
];

const RULES: ReadonlyArray<Repeat> = [
  ...SAID_ONCE,
  ...TWO_NAMES.map(({ number, one, drift, drifts }): Repeat => ({
    id: `name-${drift.toLowerCase().replace(/[^a-z]+/g, '-')}`,
    pattern: drifts,
    fix: `a number has one function and one name: "${one}" for the ${number}, not "${drift}"`,
  })),
];

type Counts = Record<string, Record<string, number>>;

const measure = (): Counts => {
  const sources = productSources();
  return Object.fromEntries(RULES.map(({ id, pattern }) => [id, countsOf({ sources, pattern })]));
};

const readBaseline = (): Counts => JSON.parse(readFileSync(BASELINE_PATH, 'utf8'));

describe('one sentence, one place', () => {
  const measured = measure();

  if (IS_UPDATING) {
    writeFileSync(BASELINE_PATH, `${JSON.stringify(measured, null, 2)}\n`);
  }

  it('keeps the key storage note as one short sentence', () => {
    expect(KEY_STORAGE_NOTE).toBe('Stored in your keychain.');
  });

  it.each([
    ['keychain', "Stored in your Mac's keychain."],
    ['keychain', 'Kept in the Keychain.'],
    ['own-servers', "It never touches Goodboy's own servers."],
    ['own-servers', 'The app has no servers of ours.'],
    ['name-median-wall-clock', 'Median wall-clock'],
    ['name-waiting-on-open-questions', 'Waiting on open questions'],
  ])('finds the repeat %s in "%s"', (id, text) => {
    const rule = RULES.find((candidate) => candidate.id === id);
    const sources = [{ path: 'features/Harborline.tsx', text }];

    expect(countsOf({ sources, pattern: rule?.pattern ?? /(?!)/ })).toEqual({
      'features/Harborline.tsx': 1,
    });
  });

  it('adds no repeat outside the baseline', () => {
    const baseline = readBaseline();
    failOnSlack({ current: measured, baseline });
    const grown = RULES.flatMap(({ id, fix }) =>
      Object.entries(measured[id] ?? {}).flatMap(([path, count]) => {
        const allowed = baseline[id]?.[path] ?? 0;
        return count > allowed ? [`  - ${id} ${path}: ${count} (baseline ${allowed}), ${fix}`] : [];
      }),
    );

    expect(grown, `a repeated sentence or name grew:\n${grown.join('\n')}`).toEqual([]);
  });

  it.runIf(process.env.RATCHET_CLOSE === '1')(
    'has no baseline count above what is measured',
    () => {
      const stale = Object.entries(readBaseline()).flatMap(([id, byPath]) =>
        Object.entries(byPath).flatMap(([path, allowed]) => {
          const count = measured[id]?.[path] ?? 0;
          return count < allowed ? [`${id} ${path}: baseline ${allowed}, now ${count}`] : [];
        }),
      );

      expect(stale).toEqual([]);
    },
  );
});
