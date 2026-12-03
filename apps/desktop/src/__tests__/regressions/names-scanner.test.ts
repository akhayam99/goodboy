// @vitest-environment node
import { createHash } from 'crypto';
import { readFileSync, readdirSync, statSync, writeFileSync } from 'fs';
import { join } from 'path';
import { describe, expect, it } from 'vitest';
import { NAMES, formerNamesOf } from '../../shared/utils/names';
import { RETIRED as OPEN_AND_CLOSE } from './retired/open';
import { RETIRED as SEND_TO_LEAD } from './retired/send-to-lead';
import { RETIRED_NAMES } from './retiredNames';

const SRC = join(__dirname, '..', '..');
const BASELINE_PATH = join(__dirname, 'former-names-guard.baseline.json');
const LOCK_PATH = join(__dirname, 'names-freeze.lock.json');
const isUpdating = process.env.GOODBOY_UPDATE_BASELINE === '1';

type NamesNode = string | { readonly [key: string]: NamesNode };

type Counts = Record<string, number>;

type Lock = {
  readonly names: string;
  readonly former: string;
  readonly retired: string;
};

type NodeParams = {
  readonly node: NamesNode;
};

type TextParams = {
  readonly text: string;
};

type FormerParams = {
  readonly former: string;
};

type DirectoryParams = {
  readonly directory: string;
};

type HashParams = {
  readonly value: unknown;
};

const labelsIn = ({ node }: NodeParams): ReadonlyArray<string> =>
  typeof node === 'string'
    ? [node]
    : Object.values(node).flatMap((child) => labelsIn({ node: child }));

const uniqueLabels = (): ReadonlyArray<string> => [...new Set(labelsIn({ node: NAMES }))];

const hashOf = ({ value }: HashParams): string =>
  createHash('sha256').update(JSON.stringify(value)).digest('hex');

const measuredLock = (): Lock => ({
  names: hashOf({ value: NAMES }),
  former: hashOf({
    value: uniqueLabels().map((label) => [label, formerNamesOf(label)]),
  }),
  retired: hashOf({
    value: RETIRED_NAMES.map(({ id, pattern, use, allowedPaths }) => [
      id,
      pattern.source,
      pattern.flags,
      use,
      allowedPaths?.source ?? '',
    ]),
  }),
});

const readLock = (): Lock => JSON.parse(readFileSync(LOCK_PATH, 'utf8'));

const FROZEN_MESSAGE =
  'names.ts and the retired names change only in an owner-approved rename PR. In that PR, run GOODBOY_UPDATE_BASELINE=1 on this file and commit names-freeze.lock.json.';

const idsIn = ({
  text,
  list,
}: TextParams & { readonly list: typeof RETIRED_NAMES }): ReadonlyArray<string> =>
  list.filter((retired) => retired.pattern.test(text)).map((retired) => retired.id);

const isGuarded = ({ former }: FormerParams): boolean =>
  RETIRED_NAMES.some((retired) => retired.pattern.test(former));

const unguarded = (): Counts =>
  Object.fromEntries(
    uniqueLabels()
      .flatMap((label) => formerNamesOf(label))
      .filter((former) => !isGuarded({ former }))
      .sort((a, b) => a.localeCompare(b))
      .map((former) => [former, 1]),
  );

const readBaseline = (): Counts => JSON.parse(readFileSync(BASELINE_PATH, 'utf8'));

const sourcesOf = ({ directory }: DirectoryParams): ReadonlyArray<string> =>
  readdirSync(directory).flatMap((name) => {
    const path = join(directory, name);
    if (statSync(path).isDirectory()) {
      return name === '__tests__' || name === 'MockScene' ? [] : sourcesOf({ directory: path });
    }
    return name.endsWith('.tsx') && !name.includes('.test.') ? [path] : [];
  });

const productTsx = (): ReadonlyArray<string> =>
  ['app', 'features', 'shared'].flatMap((folder) => sourcesOf({ directory: join(SRC, folder) }));

const relativeOf = ({ text }: TextParams): string => text.slice(SRC.length + 1);

describe('the names are frozen', () => {
  if (isUpdating) {
    writeFileSync(LOCK_PATH, `${JSON.stringify(measuredLock(), null, 2)}\n`);
  }

  it('keeps every label of NAMES as the lock holds it', () => {
    expect(measuredLock().names, FROZEN_MESSAGE).toBe(readLock().names);
  });

  it('keeps every former name as the lock holds it', () => {
    expect(measuredLock().former, FROZEN_MESSAGE).toBe(readLock().former);
  });

  it('keeps every retired name as the lock holds it', () => {
    expect(measuredLock().retired, FROZEN_MESSAGE).toBe(readLock().retired);
  });
});

describe('every retired name is in the retired names guard', () => {
  const measured = unguarded();

  if (isUpdating) {
    writeFileSync(BASELINE_PATH, `${JSON.stringify(measured, null, 2)}\n`);
  }

  it('guards each former name in names.ts, or lists it as a word that is still drawn elsewhere', () => {
    const baseline = readBaseline();
    const missing = Object.keys(measured).filter((former) => baseline[former] === undefined);

    expect(missing).toEqual([]);
  });

  it('guards the names this release retires', () => {
    [
      'Switch to dark mode',
      'Switch to light mode',
      'Unlink from this session',
      'Workflow rules',
      'Stop the answer',
      'Open a folder',
    ].forEach((former) => expect(isGuarded({ former })).toBe(true));
  });

  it.runIf(process.env.RATCHET_CLOSE === '1')('lists no word the guard now catches', () => {
    const stale = Object.keys(readBaseline()).filter((former) => measured[former] === undefined);

    expect(stale).toEqual([]);
  });
});

describe('the words that hand work to a Lead', () => {
  it.each([
    ['Send to Implementer', 'send-to-implementer'],
    ['Fix with the Implementer', 'fix-with-the-implementer'],
    ['Resolve with the Lead', 'resolve-with-the-lead'],
  ])('retires %s', (text, id) => {
    expect(idsIn({ text, list: SEND_TO_LEAD })).toContain(id);
  });

  it.each([
    'Send to Lead',
    'Send to Lead…',
    'Start new Lead',
    'Message the Implementer',
    'Message the Implementers',
    'Add to message',
  ])('keeps %s', (text) => {
    expect(idsIn({ text, list: SEND_TO_LEAD })).toEqual([]);
  });
});

describe('the open and close words', () => {
  it.each([
    ['Open page', 'open-page'],
    ['Close runs', 'close-runs'],
    ['Close the item', 'close-the-item'],
    ['Back to current', 'back-to-current'],
    ['Open runs', 'open-runs-lowercase'],
    ['Open decisions', 'open-decisions'],
    ['Open explanations', 'open-explanations'],
  ])('retires %s', (text, id) => {
    expect(idsIn({ text, list: OPEN_AND_CLOSE })).toEqual([id]);
  });

  it.each(['Open full page', 'Open in Runs', 'Open in Context', 'Close', 'Open pull request'])(
    'keeps %s',
    (text) => {
      expect(idsIn({ text, list: OPEN_AND_CLOSE })).toEqual([]);
    },
  );

  it('names what an icon-only dismiss button dismisses', () => {
    const bare = productTsx().filter((path) =>
      /\blabel="Dismiss"/.test(readFileSync(path, 'utf8')),
    );

    expect(bare.map((path) => relativeOf({ text: path }))).toEqual([]);
  });

  it('draws no close button under a name of its own on a drawer frame', () => {
    const named = productTsx().filter((path) =>
      /<DrawerFrame[^>]*\bcloseLabel=/s.test(readFileSync(path, 'utf8')),
    );

    expect(named.map((path) => relativeOf({ text: path }))).toEqual([]);
  });
});
