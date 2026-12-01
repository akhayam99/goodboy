import type { ResolveQueueRow } from './buildResolveQueueRows';
import { threadFixSha } from './threadFixSha';

type Params = {
  readonly row: ResolveQueueRow;
  readonly isInWorkingTree?: boolean;
};

export const conversationSha = ({ row, isInWorkingTree = false }: Params): string | null =>
  row.thread.originKind === 'diff_comment' || isInWorkingTree
    ? null
    : threadFixSha({ commitShas: row.thread.commitShas, integratedSha: row.item.integratedSha });
