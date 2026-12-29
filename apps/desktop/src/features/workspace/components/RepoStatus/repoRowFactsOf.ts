import { countNoun } from '../../../../shared/utils/countNoun';
import type { BaseDivergence } from '@goodboy/types';
import type { RepoPull } from '../../../../store/slices/repo-divergence/state';
import { isRefusalOpen } from './isRefusalOpen';

export type RepoRowTone = 'info' | 'warning' | 'danger' | 'muted' | 'faint';

export type RepoRowGlyph = 'behind' | 'diverged' | 'ahead' | 'up-to-date' | 'failed' | 'none';

export type RepoRowFacts = {
  readonly word: string;
  readonly tone: RepoRowTone;
  readonly glyph: RepoRowGlyph;
  readonly tooltip: string;
  readonly isPullable: boolean;
  readonly isPulling: boolean;
  readonly isFailed: boolean;
  readonly isRefused: boolean;
  readonly hasTerminal: boolean;
  readonly note: string | null;
  readonly gitWords: string | null;
};

type Params = {
  readonly report: BaseDivergence | undefined;
  readonly pull: RepoPull | undefined;
};

type QuietParams = {
  readonly word: string;
  readonly tooltip: string;
  readonly tone: RepoRowTone;
};

const quiet = ({ word, tooltip, tone }: QuietParams): RepoRowFacts => ({
  word,
  tone,
  glyph: tone === 'danger' ? 'failed' : 'none',
  tooltip,
  isPullable: false,
  isPulling: false,
  isFailed: false,
  isRefused: false,
  hasTerminal: false,
  note: null,
  gitWords: null,
});

type BehindParams = {
  readonly report: BaseDivergence;
  readonly base: string;
  readonly upstream: string;
};

const behindFacts = ({ report, base, upstream }: BehindParams): RepoRowFacts => {
  const isOnBase = report.checkoutBranch === base;
  const isElsewhere = report.checkoutBranch !== null && !isOnBase;
  const kept =
    isOnBase && report.uncommitted > 0
      ? ` Your ${countNoun({ count: report.uncommitted, one: 'changed file' })} ${report.uncommitted === 1 ? 'stays as it is' : 'stay as they are'}.`
      : '';
  return {
    ...quiet({
      word: `${report.behind} behind`,
      tooltip: `New on ${upstream}: ${countNoun({ count: report.behind, one: 'commit' })}. Pull fast-forwards ${base}.${kept}`,
      tone: 'info',
    }),
    glyph: 'behind',
    isPullable: true,
    note: isElsewhere
      ? `Pull updates ${base} without switching: your checkout stays on ${report.checkoutBranch}.`
      : null,
  };
};

type ReportParams = {
  readonly report: BaseDivergence;
};

const reportFacts = ({ report }: ReportParams): RepoRowFacts => {
  const base = report.base ?? 'the base branch';
  const upstream = report.upstream ?? `origin/${base}`;
  switch (report.state) {
    case 'up-to-date':
      return {
        ...quiet({ word: 'Up to date', tooltip: `Same commit as ${upstream}.`, tone: 'faint' }),
        glyph: 'up-to-date',
      };
    case 'behind':
      return behindFacts({ report, base, upstream });
    case 'ahead':
      return {
        ...quiet({
          word: `${report.ahead} ahead`,
          tooltip: `Local ${base} has ${countNoun({ count: report.ahead, one: 'commit' })} that ${upstream} doesn't. Nothing to pull.`,
          tone: 'muted',
        }),
        glyph: 'ahead',
      };
    case 'diverged':
      return {
        ...quiet({
          word: `Diverged ↑${report.ahead} ↓${report.behind}`,
          tooltip: `Local ${base} has ${countNoun({ count: report.ahead, one: 'commit' })} of its own and ${upstream} has ${countNoun({ count: report.behind, one: 'new commit' })}. Pull only fast-forwards, so it leaves ${base} as it is.`,
          tone: 'warning',
        }),
        glyph: 'diverged',
        hasTerminal: true,
        note: `${base} and ${upstream} both have new commits. Merge or rebase ${base} in the terminal.`,
      };
    case 'no-upstream':
      return {
        ...quiet({
          word: 'No upstream',
          tooltip: `${base} isn't linked to a branch on a remote. Push it or link it in the terminal.`,
          tone: 'muted',
        }),
        hasTerminal: true,
      };
    case 'no-base':
      return quiet({
        word: 'No base branch',
        tooltip:
          report.base === null
            ? 'No base branch is set and origin names no default branch.'
            : `There is no local branch ${report.base}.`,
        tone: 'muted',
      });
    case 'fetch-failed':
      return {
        ...quiet({
          word: "Couldn't reach origin",
          tooltip: report.message ?? 'The fetch failed.',
          tone: 'muted',
        }),
        glyph: 'failed',
        isFailed: true,
        note: report.message ?? 'The fetch failed.',
      };
    case 'missing':
      return quiet({
        word: 'Folder missing',
        tooltip: 'Relink this folder in Projects.',
        tone: 'danger',
      });
    default: {
      const exhaustive: never = report.state;
      return exhaustive;
    }
  }
};

export const repoRowFactsOf = ({ report, pull }: Params): RepoRowFacts => {
  const facts =
    report === undefined
      ? quiet({
          word: '',
          tooltip: 'Fetching origin to compare the base branch.',
          tone: 'faint',
        })
      : reportFacts({ report });
  if (pull?.kind === 'pulling') {
    return { ...facts, isPullable: false, isPulling: true, note: null };
  }
  if (pull?.kind === 'refused' && isRefusalOpen({ report })) {
    return {
      ...facts,
      isRefused: true,
      hasTerminal: report?.state !== 'fetch-failed' && report?.state !== 'missing',
      note: pull.reason,
      gitWords: pull.gitWords,
    };
  }
  return facts;
};
