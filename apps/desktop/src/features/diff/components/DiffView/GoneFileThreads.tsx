import { CommentThread } from './CommentThread';
import type { DiffComments, DiffThread } from './types';

type Props = {
  readonly threads: ReadonlyArray<DiffThread>;
  readonly comments: DiffComments;
};

export const GONE_FILE_LABEL = 'No longer in this diff';

export const GoneFileThreads = ({ threads, comments }: Props) => (
  <section
    aria-label={GONE_FILE_LABEL}
    data-slot="diff-gone-threads"
    className="flex min-w-0 flex-col gap-tight rounded-md bg-subtle p-default"
  >
    <h3 className="text-meta text-muted-foreground">{GONE_FILE_LABEL}</h3>
    <ul className="flex min-w-0 flex-col gap-tight">
      {threads.map((thread) => (
        <li key={thread.id} className="flex min-w-0 list-none flex-col gap-1">
          <span className="min-w-0 truncate font-mono text-meta text-muted-foreground">
            {thread.filePath}
          </span>
          <CommentThread thread={thread} comments={comments} />
        </li>
      ))}
    </ul>
  </section>
);
