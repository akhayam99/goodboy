// @vitest-environment node
import { readFileSync, writeFileSync } from 'fs';
import { join } from 'path';
import { describe, expect, it } from 'vitest';
import { countsOf } from './countsOf';
import { failOnSlack } from './failOnSlack';
import { productSources } from './productSources';

const BASELINE_PATH = join(__dirname, 'pointer-lines.baseline.json');
const IS_UPDATING = process.env.GOODBOY_UPDATE_BASELINE === '1';

type Pointer = {
  readonly id: string;
  readonly pattern: RegExp;
  readonly fix: string;
};

const POINTER_IMPORTS: ReadonlyArray<Pointer> = [
  {
    id: 'see-also-line',
    pattern: /from '[^']*\/SeeAlsoLine'/g,
    fix: 'delete the line: a thing has one home, the other pages show nothing',
  },
  {
    id: 'also-sent-line',
    pattern: /from '[^']*\/AlsoSentLine'/g,
    fix: 'delete the line: Guidance does not say where else it is sent',
  },
  {
    id: 'settings-rail-link',
    pattern: /from '[^']*\/SettingsRailLink'/g,
    fix: 'delete the rail link: Workflows owns Run defaults, a redirect keeps old links',
  },
  {
    id: 'cost-guide-link',
    pattern: /from '[^']*\/CostGuideLink'/g,
    fix: 'delete the link: the help button of Impact opens the chapter',
  },
  {
    id: 'connections-pointer',
    pattern: /from '[^']*\/ConnectionsPointer'/g,
    fix: 'delete the pointer: Accounts has its own help button',
  },
];

const POINTER_STRINGS: ReadonlyArray<Pointer> = [
  {
    id: 'run-defaults-are-in',
    pattern: /Run defaults are in|RUN_DEFAULTS_LINK/g,
    fix: 'say nothing: Workflows owns Run defaults',
  },
  {
    id: 'live-in-accounts',
    pattern: /live in \$\{NAMES\.accounts\}|live in Accounts/g,
    fix: 'say nothing: Accounts has its own help button',
  },
  {
    id: 'model-each-role-uses',
    pattern: /Which model each role uses is in/g,
    fix: 'say nothing: Models owns it',
  },
  {
    id: 'use-the-browser-menu',
    pattern: /Use the browser's (?:⋯ )?menu/g,
    fix: 'say nothing: the action lives in the browser',
  },
  {
    id: 'review-in-storage',
    pattern: /Review in Storage/g,
    fix: 'use a status dot on the rail row',
  },
  {
    id: 'how-cost-is-counted',
    pattern: /How cost is counted, in the Guide/g,
    fix: 'open the chapter from the help button',
  },
  {
    id: 'also-sent-to',
    pattern: /Also sent to/g,
    fix: 'say nothing: one place owns the setting',
  },
  {
    id: 'tasks-stays-for',
    pattern: /Tasks stays for what your tools send/g,
    fix: 'say nothing: the name of the page says it',
  },
  {
    id: 'level-is-in-its-composer',
    pattern: /The level a run starts at is in its composer/g,
    fix: 'say nothing: the composer shows its own level',
  },
  {
    id: 'this-guide',
    pattern: /term: 'This Guide'/g,
    fix: 'delete the entry: a chapter does not describe itself',
  },
  {
    id: 'where-the-control-is',
    pattern: /Press the pen in the top bar|Actions like Export live in|What ⌘K finds/g,
    fix: 'use the tooltip of the control, or say nothing',
  },
];

const POINTERS: ReadonlyArray<Pointer> = [...POINTER_IMPORTS, ...POINTER_STRINGS];

type Counts = Record<string, Record<string, number>>;

const measure = (): Counts => {
  const sources = productSources();
  return Object.fromEntries(
    POINTERS.map(({ id, pattern }) => [id, countsOf({ sources, pattern })]),
  );
};

const readBaseline = (): Counts => JSON.parse(readFileSync(BASELINE_PATH, 'utf8'));

describe('no line tells the user where a thing is', () => {
  const measured = measure();

  if (IS_UPDATING) {
    writeFileSync(BASELINE_PATH, `${JSON.stringify(measured, null, 2)}\n`);
  }

  it('reads the import of every pointer component', () => {
    const sources = [
      { path: 'features/Harborline.tsx', text: "import { SeeAlsoLine } from '../SeeAlsoLine';" },
    ];

    const found = POINTER_IMPORTS.filter(
      ({ pattern }) => Object.keys(countsOf({ sources, pattern })).length > 0,
    );

    expect(found.map(({ id }) => id)).toEqual(['see-also-line']);
  });

  it.each([
    'Which model each role uses is in Settings, Models.',
    'Tasks stays for what your tools send.',
    "Use the browser's menu.",
  ])('reads the pointer sentence %s', (text) => {
    const sources = [{ path: 'features/Harborline.tsx', text }];
    const found = POINTER_STRINGS.filter(
      ({ pattern }) => Object.keys(countsOf({ sources, pattern })).length > 0,
    );

    expect(found.length).toBe(1);
  });

  it('adds no pointer line outside the baseline', () => {
    const baseline = readBaseline();
    failOnSlack({ current: measured, baseline });
    const grown = POINTERS.flatMap(({ id, fix }) =>
      Object.entries(measured[id] ?? {}).flatMap(([path, count]) => {
        const allowed = baseline[id]?.[path] ?? 0;
        return count > allowed ? [`  - ${id} ${path}: ${count} (baseline ${allowed}), ${fix}`] : [];
      }),
    );

    expect(grown, `a pointer line grew:\n${grown.join('\n')}`).toEqual([]);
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
