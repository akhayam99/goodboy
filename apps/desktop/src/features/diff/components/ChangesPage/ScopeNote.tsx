import { Button } from '@goodboy/ui';
import type { BranchCommit, DiffView } from '@goodboy/types';

type Props = {
  readonly view: DiffView;
  readonly commits: ReadonlyArray<BranchCommit>;
  readonly onChange: (view: DiffView) => void;
};

type TextParams = Pick<Props, 'view' | 'commits'>;

const scopeTextOf = ({ view, commits }: TextParams): string | null => {
  if (view.kind === 'branch') {
    return null;
  }
  if (view.kind === 'working') {
    return "Only what isn't committed";
  }
  const subject = commits.find((commit) => commit.sha === view.sha)?.subject ?? null;
  return subject === null ? 'Only one commit' : `Only this commit: ${subject}`;
};

export const ScopeNote = ({ view, commits, onChange }: Props) => {
  const text = scopeTextOf({ view, commits });
  return text === null ? null : (
    <div
      data-diff-scope-note=""
      className="flex min-h-7 min-w-0 items-center justify-between gap-default text-meta text-muted-foreground"
    >
      <span className="min-w-0 truncate">{text}</span>
      <Button size="xs" variant="ghost" onClick={() => onChange({ kind: 'branch' })}>
        Show everything
      </Button>
    </div>
  );
};
