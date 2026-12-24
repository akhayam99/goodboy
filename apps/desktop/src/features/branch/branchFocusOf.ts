import type { BranchCommit, DiffView, FileDiff } from '@goodboy/types';
import type { DiffFocus } from '../../store';

type Params = {
  readonly focus: DiffFocus | null;
  readonly diff: {
    readonly view: DiffView;
    readonly isLoading: boolean;
    readonly error: string | null;
    readonly files: ReadonlyArray<FileDiff>;
    readonly commits: ReadonlyArray<BranchCommit>;
  };
};

type BranchFocus = {
  readonly kind: 'file' | 'commit';
  readonly title: string;
  readonly line: string | null;
};

type LineParams = {
  readonly files: ReadonlyArray<FileDiff>;
};

const SHORT_SHA_LENGTH = 7;

const changedLinesOf = ({ files }: LineParams): string | null => {
  if (files.length === 0) {
    return null;
  }
  const added = files.reduce((sum, file) => sum + file.additions, 0);
  const removed = files.reduce((sum, file) => sum + file.deletions, 0);
  return `+${added} -${removed}`;
};

export const branchFocusOf = ({ focus, diff }: Params): BranchFocus | null => {
  if (focus === null) {
    return null;
  }
  const isRead = !diff.isLoading && diff.error === null && diff.view.kind === focus.kind;
  if (focus.path !== null) {
    const files = isRead ? diff.files.filter((file) => file.path === focus.path) : [];
    return { kind: 'file', title: focus.path, line: changedLinesOf({ files }) };
  }
  if (focus.kind !== 'commit') {
    return null;
  }
  const isSameCommit = diff.view.kind === 'commit' && diff.view.sha === focus.sha;
  if (!isSameCommit) {
    return null;
  }
  const commit = diff.commits.find((candidate) => candidate.sha === focus.sha);
  return {
    kind: 'commit',
    title: commit?.subject ?? focus.sha.slice(0, SHORT_SHA_LENGTH),
    line: changedLinesOf({ files: isRead ? diff.files : [] }),
  };
};
