import { invokeCommand } from '../../shared/lib/invokeCommand';

export type PresentText =
  | Readonly<{ kind: 'none' }>
  | Readonly<{ kind: 'text'; text: string }>
  | Readonly<{ kind: 'unread' }>;

export type ChangeFacts = Readonly<{
  isKept: boolean;
  isSaved: boolean;
  present: PresentText;
}>;

type Params = {
  readonly worktreePath: string;
  readonly path: string;
  readonly isReplaced: boolean;
};

export const NO_CHANGE_FACTS: ChangeFacts = {
  isKept: false,
  isSaved: false,
  present: { kind: 'unread' },
};

export const worktreeChangeFacts = async ({
  worktreePath,
  path,
  isReplaced,
}: Params): Promise<ChangeFacts> =>
  (await invokeCommand<ChangeFacts | null>('worktree_change_facts', {
    worktreePath,
    path,
    isReplaced,
  })) ?? NO_CHANGE_FACTS;
