// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { namesIn } from '../../../__tests__/helpers/namesIn';
import { GUIDE_CHAPTERS } from './guideChapters';
import { GUIDE_CONTROLS } from '../../../__tests__/helpers/guideControls';

const PLAIN_WORDS: ReadonlySet<string> = new Set(
  [
    'Home Board Tasks Chat Mail Team Calendar Workspace Fido Workflows Impact Accounts Settings',
    'Help Guide Overview Runs Artifacts Context Changes Comments Checks Commits Branch Branches',
    'Projects Rules Models Agents Spend Sessions Monitoring Browser Terminal Ask Workflow Reference',
    'Lead Scout Debugger Plan Implement Debug Test Review Docs Resolve Generalist',
    'Goodboy Mac macOS PC Linux GitHub Slack Claude Code Codex Cursor CLI AI',
    'Ctrl Shift Alt Space Enter Esc F10 iPhone View',
  ].flatMap((line) => line.split(' ')),
);

const CAPITAL_WORD = /(?<![\w-])[A-Z][\w'-]*/g;
const KEY = /^[A-Z]$/;

type PointText = {
  readonly chapter: string;
  readonly term: string;
  readonly desc: string;
  readonly controls: Readonly<Record<string, string>>;
};

type PointParams = {
  readonly point: PointText;
};

type PlaceParams = {
  readonly path: string;
};

type GoneParams = PointParams & {
  readonly namesAt: (params: PlaceParams) => ReadonlySet<string>;
};

type DrawnParams = {
  readonly control: string;
  readonly names: ReadonlySet<string>;
};

const POINTS: ReadonlyArray<PointText> = GUIDE_CHAPTERS.flatMap((chapter) =>
  chapter.points.map(({ term, desc }) => ({
    chapter: chapter.id,
    term,
    desc,
    controls: GUIDE_CONTROLS[chapter.id]?.[term] ?? {},
  })),
);

const whereOf = ({ point }: PointParams): string => `${point.chapter}, ${point.term}`;

const isDrawnAs = ({ control, names }: DrawnParams): boolean =>
  names.has(control) || [...names].some((name) => name.startsWith(`${control} `));

const goneOf = ({ point, namesAt }: GoneParams): ReadonlyArray<string> =>
  Object.entries(point.controls)
    .filter(([control, path]) => !isDrawnAs({ control, names: namesAt({ path }) }))
    .map(([control, path]) => `${whereOf({ point })}: ${control} is not in ${path}`);

const unlistedOf = ({ point }: PointParams): ReadonlyArray<string> => {
  const { desc } = point;
  const covered = Object.keys(point.controls).flatMap((control) =>
    Array.from(desc.matchAll(new RegExp(control.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g'))).map(
      ({ index }) => ({ from: index, to: index + control.length }),
    ),
  );
  return Array.from(desc.matchAll(CAPITAL_WORD))
    .filter(({ index }) => index > 0 && !/[.:;!?]\s$/.test(desc.slice(0, index)))
    .filter(({ index }) => !covered.some(({ from, to }) => index >= from && index < to))
    .map(([word]) => word.replace(/'s$/, ''))
    .filter((word) => !PLAIN_WORDS.has(word) && !KEY.test(word))
    .map((word) => `${whereOf({ point })}: ${word}`);
};

describe('the controls the guide names', () => {
  it('are drawn where the guide says they are', () => {
    expect(POINTS.flatMap((point) => goneOf({ point, namesAt: namesIn }))).toEqual([]);
  });

  it('are in the text of their point', () => {
    const missing = POINTS.flatMap((point) =>
      Object.keys(point.controls).filter((control) => !point.desc.includes(control)),
    );
    expect(missing).toEqual([]);
  });

  it('are all listed, so a new one is checked too', () => {
    expect(POINTS.flatMap((point) => unlistedOf({ point }))).toEqual([]);
  });

  it('fail the check when they are drawn somewhere else, and when they are not listed', () => {
    const point = {
      chapter: 'settings',
      term: 'Menu',
      desc: 'The menu holds Restore defaults. Then press Renew.',
      controls: { 'Restore defaults': 'menu.ts' },
    };
    const drawn: Readonly<Record<string, ReadonlySet<string>>> = {
      'menu.ts': new Set(['Put every rule back to default']),
      'dialog.ts': new Set(['Restore defaults']),
    };
    const namesAt = ({ path }: PlaceParams): ReadonlySet<string> => drawn[path] ?? new Set();

    expect(goneOf({ point, namesAt })).toEqual([
      'settings, Menu: Restore defaults is not in menu.ts',
    ]);
    expect(unlistedOf({ point })).toEqual(['settings, Menu: Renew']);
  });
});
