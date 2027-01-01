// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { uiNames } from '../../../__tests__/helpers/uiNames';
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
  readonly controls: ReadonlyArray<string>;
};

type PointParams = {
  readonly point: PointText;
};

type NamesParams = PointParams & {
  readonly names: ReadonlySet<string>;
};

const POINTS: ReadonlyArray<PointText> = GUIDE_CHAPTERS.flatMap((chapter) =>
  chapter.points.map(({ term, desc }) => ({
    chapter: chapter.id,
    term,
    desc,
    controls: GUIDE_CONTROLS[chapter.id]?.[term] ?? [],
  })),
);

const whereOf = ({ point }: PointParams): string => `${point.chapter}, ${point.term}`;

const goneOf = ({ point, names }: NamesParams): ReadonlyArray<string> =>
  point.controls
    .filter((control) => !names.has(control))
    .map((control) => `${whereOf({ point })}: ${control}`);

const unlistedOf = ({ point }: PointParams): ReadonlyArray<string> => {
  const { desc, controls } = point;
  const covered = controls.flatMap((control) =>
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
  it('are all in the app', () => {
    const names = uiNames();
    expect(POINTS.flatMap((point) => goneOf({ point, names }))).toEqual([]);
  });

  it('are in the text of their point', () => {
    const missing = POINTS.flatMap((point) =>
      point.controls.filter((control) => !point.desc.includes(control)),
    );
    expect(missing).toEqual([]);
  });

  it('are all listed, so a new one is checked too', () => {
    expect(POINTS.flatMap((point) => unlistedOf({ point }))).toEqual([]);
  });

  it('fail the check when the app has no such control, and when they are not listed', () => {
    const point = {
      chapter: 'tasks',
      term: 'Keys',
      desc: 'A missing key gets Paste a new key. Then press Renew.',
      controls: ['Paste a new key'],
    };
    expect(goneOf({ point, names: new Set(['Paste', 'Renew']) })).toEqual([
      'tasks, Keys: Paste a new key',
    ]);
    expect(unlistedOf({ point })).toEqual(['tasks, Keys: Renew']);
  });
});
