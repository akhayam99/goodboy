import { worktreeChangedFiles, worktreeDiffFile } from '../../../../worktree/worktree';
import { headReadOf } from './headReadOf';
import { notAvailableOf } from './notAvailableOf';
import { UNTRUSTED_CAPS } from './untrustedCaps';
import { untrustedCache } from './untrustedCache';
import type { UntrustedRead } from './untrustedRead';

type Params = {
  readonly key: string;
  readonly worktreePath: string;
  readonly baseBranch: string | null;
  readonly file: string | null;
  readonly now: number;
};

type ReadParams = Pick<Params, 'worktreePath' | 'baseBranch' | 'file'>;

type Count = {
  readonly path: string;
  readonly added: string;
  readonly removed: string;
};

type CountsParams = {
  readonly numstat: string;
};

type ValueParams = {
  readonly value: string;
};

type ListParams = {
  readonly counts: ReadonlyArray<Count>;
};

type MatchParams = {
  readonly paths: ReadonlyArray<string>;
  readonly file: string;
};

const SOURCE = 'diff';

const countsOf = ({ numstat }: CountsParams): ReadonlyArray<Count> =>
  numstat
    .split('\n')
    .map((line) => line.split('\t'))
    .filter((parts) => parts.length >= 3)
    .map((parts) => ({
      added: parts[0] ?? '0',
      removed: parts[1] ?? '0',
      path: parts.slice(2).join('\t'),
    }));

const lineCountOf = ({ value }: ValueParams): number => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

const fileListReadOf = ({ counts }: ListParams): UntrustedRead => {
  const shown = counts.slice(0, UNTRUSTED_CAPS.diffFiles);
  const added = counts.reduce((sum, count) => sum + lineCountOf({ value: count.added }), 0);
  const removed = counts.reduce((sum, count) => sum + lineCountOf({ value: count.removed }), 0);
  return {
    text: shown.map((count) => `${count.path} +${count.added} -${count.removed}`).join('\n'),
    source: SOURCE,
    isTruncated: counts.length > shown.length,
    concluded: `${counts.length} files changed, +${added} -${removed}`,
  };
};

const matchOf = ({ paths, file }: MatchParams): string | undefined => {
  const wanted = file.trim().toLowerCase();
  return (
    paths.find((path) => path.toLowerCase() === wanted) ??
    paths.find((path) => path.toLowerCase().endsWith(`/${wanted}`)) ??
    paths.find((path) => path.toLowerCase().includes(wanted))
  );
};

const readOf = async ({ worktreePath, baseBranch, file }: ReadParams): Promise<UntrustedRead> => {
  const summary = await worktreeChangedFiles({ worktreePath, baseBranch });
  const counts = countsOf({ numstat: summary.numstat });
  if (file === null) {
    return counts.length === 0
      ? notAvailableOf({ source: SOURCE, reason: 'That session has no changes.' })
      : fileListReadOf({ counts });
  }
  const path = matchOf({ paths: summary.paths, file });
  if (path === undefined) {
    return notAvailableOf({ source: SOURCE, reason: 'No changed file matches.' });
  }
  const body = await worktreeDiffFile({ worktreePath, baseBranch, path });
  const head = headReadOf({ text: body, maxChars: UNTRUSTED_CAPS.diffChars });
  const count = counts.find((candidate) => candidate.path === path);
  const change = count === undefined ? '' : `: +${count.added} -${count.removed}`;
  return {
    text: head.text,
    source: SOURCE,
    isTruncated: head.isTruncated,
    concluded: `Diff of ${path}${change}`,
  };
};

export const warmDiff = async ({
  key,
  worktreePath,
  baseBranch,
  file,
  now,
}: Params): Promise<void> => {
  const token = untrustedCache.begin({ key });
  try {
    const read = await readOf({ worktreePath, baseBranch, file });
    untrustedCache.finish({ key, token, stamp: worktreePath, read, now });
  } catch {
    untrustedCache.fail({ key, token });
  }
};
