import { cn } from '@goodboy/ui';
import type { SessionId } from '@goodboy/types';
import { HANGING_INDENT, LINE_FILL, SIGN_TEXT } from '../../../diff/lib/lineTone';
import { useOriginCommitDiff } from '../../hooks/useOriginCommitDiff';
import { inlineChangePlan } from '../../inlineChangePlan';
import type { ReviewEntry } from './useReviewEntries';

type Props = {
  readonly sessionId: SessionId;
  readonly entry: ReviewEntry;
};

const SIGN = { add: '+', del: '-', context: ' ' } as const;
const MINI_DIFF_LINES = 6;

export const ThreadGitMiniDiff = ({ sessionId, entry }: Props) => {
  const fix = entry.facts?.elsewhere ?? null;
  const { files, hasFailed } = useOriginCommitDiff({
    sessionId,
    sha: fix?.origin === 'commit' ? fix.sha : null,
    path: fix?.path ?? null,
    worktreePath: entry.row.attempt?.mountTarget?.worktreePath ?? null,
  });
  if (hasFailed) {
    return (
      <p role="status" className="text-meta text-muted-foreground">
        Couldn't read this commit
      </p>
    );
  }
  const lines = inlineChangePlan({ files }).files[0]?.hunks[0]?.lines.slice(0, MINI_DIFF_LINES);
  if (lines === undefined || lines.length === 0) {
    return null;
  }
  return (
    <div className="min-w-0 overflow-hidden rounded-md bg-background py-2 font-mono text-code">
      {lines.map((line, index) => (
        <p key={index} className={cn('flex min-w-0 gap-default px-3', LINE_FILL[line.kind])}>
          <span aria-hidden className={cn('w-2 shrink-0', SIGN_TEXT[line.kind])}>
            {SIGN[line.kind]}
          </span>
          <span
            style={HANGING_INDENT}
            className="min-w-0 whitespace-pre-wrap break-words text-foreground"
          >
            {line.text}
          </span>
        </p>
      ))}
    </div>
  );
};
