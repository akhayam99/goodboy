import type { Tone } from '@goodboy/ui';
import { countNoun } from '../../../../shared/utils/countNoun';
import { WORK_STATE_TONE } from '../../../../shared/utils/workStateTone';
import { NAMES } from '../../../../shared/utils/names';
import type { BranchEntry } from '../branches/branchStoryOf';
import type { BranchState } from '../branches/branchStateTone';
import type { BoardRow } from './boardTypes';

export type BranchRowRung = 'settled' | 'stopped' | 'blocked' | 'waiting' | 'ready' | 'your-move';

export type BranchRowWord = Readonly<{
  word: string;
  tone: Tone;
}>;

type BranchRowOverlap = Readonly<{
  fileCount: number;
  otherName: string;
}>;

export type BranchRow = Readonly<{
  rung: BranchRowRung;
  word: BranchRowWord;
  fact: BranchState | null;
  hoverFacts: ReadonlyArray<string>;
}>;

type Params = {
  readonly row: Pick<BoardRow, 'isSettled' | 'isClosed'>;
  readonly entry: BranchEntry;
  readonly isRebaseStopped: boolean;
  readonly failingChecks: ReadonlyArray<string>;
  readonly overlap: BranchRowOverlap | null;
};

const RUNG_OF_STATE: Readonly<Record<BranchState, Exclude<BranchRowRung, 'stopped'>>> = {
  unread: 'waiting',
  rebasing: 'waiting',
  gone: 'blocked',
  'nothing-committed': 'waiting',
  'not-pushed': 'your-move',
  'no-request': 'your-move',
  draft: 'your-move',
  open: 'waiting',
  'checks-running': 'waiting',
  'checks-failing': 'blocked',
  'in-review': 'waiting',
  'changes-requested': 'blocked',
  conflicts: 'blocked',
  approved: 'ready',
  ready: 'ready',
  queued: 'waiting',
  merged: 'settled',
  closed: 'settled',
};

type StateParams = {
  readonly state: BranchState | null;
};

export const isReadyState = ({ state }: StateParams): boolean =>
  state !== null && (RUNG_OF_STATE[state] === 'ready' || state === 'queued');

const NO_REQUEST_STATES: ReadonlySet<BranchState> = new Set<BranchState>([
  'no-request',
  'not-pushed',
  'nothing-committed',
]);

type EntryParams = {
  readonly entry: BranchEntry;
};

const behindOf = ({ entry }: EntryParams): number => entry.fact.behind ?? 0;

const behindTextOf = ({ entry }: EntryParams): string =>
  `${behindOf({ entry })} behind ${entry.fact.baseBranch}`;

type WordParams = Pick<Params, 'entry' | 'failingChecks'>;

const stateWordOf = ({ entry, failingChecks }: WordParams): BranchRowWord => {
  const { state, word, tone } = entry.story;
  if (state === 'checks-failing' && failingChecks.length > 0) {
    return {
      word: `${countNoun({ count: failingChecks.length, one: 'check' })} failed`,
      tone,
    };
  }
  if (state === 'open' && behindOf({ entry }) > 0) {
    return { word: behindTextOf({ entry }), tone: 'neutral' };
  }
  const ahead = entry.fact.status?.ahead ?? 0;
  if (NO_REQUEST_STATES.has(state) && ahead > 0) {
    return { word: `${countNoun({ count: ahead, one: 'commit' })} ahead`, tone };
  }
  return { word, tone };
};

const rungOf = ({ row, entry, isRebaseStopped }: Omit<Params, 'overlap'>): BranchRowRung => {
  if (row.isSettled) {
    return 'settled';
  }
  if (isRebaseStopped) {
    return 'stopped';
  }
  const { state } = entry.story;
  return state === 'open' && behindOf({ entry }) > 0 ? 'your-move' : RUNG_OF_STATE[state];
};

type HoverParams = Params & {
  readonly rung: BranchRowRung;
  readonly word: BranchRowWord;
};

const hoverFactsOf = ({
  entry,
  failingChecks,
  overlap,
  rung,
  word,
}: HoverParams): ReadonlyArray<string> => {
  if (rung === 'settled') {
    return [];
  }
  const behind = behindTextOf({ entry });
  return [
    ...(rung === 'blocked' ? failingChecks : []),
    ...(behindOf({ entry }) > 0 && word.word !== behind ? [behind] : []),
    ...(overlap !== null && rung === 'ready'
      ? [
          `${countNoun({ count: overlap.fileCount, one: 'shared file' })}. Merge ${overlap.otherName} first.`,
        ]
      : []),
  ];
};

export const branchRowOf = ({ ...params }: Params): BranchRow => {
  const { row, entry, failingChecks } = params;
  const rung = rungOf(params);
  if (rung === 'settled') {
    return {
      rung,
      word: row.isClosed
        ? { word: 'Closed', tone: WORK_STATE_TONE.closed }
        : { word: 'Merged', tone: WORK_STATE_TONE.merged },
      fact: null,
      hoverFacts: [],
    };
  }
  const word: BranchRowWord =
    rung === 'stopped'
      ? { word: NAMES.rebaseStopped, tone: 'warning' }
      : stateWordOf({ entry, failingChecks });
  const { state } = entry.story;
  const isDoor = rung === 'blocked' || state === 'checks-running';
  return {
    rung,
    word,
    fact: rung === 'stopped' ? 'rebasing' : isDoor ? state : null,
    hoverFacts: hoverFactsOf({ ...params, rung, word }),
  };
};
