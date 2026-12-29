import type { WorkspaceId } from '@goodboy/types';
import { formatError } from '@goodboy/ui';
import { invokeCommand } from '../../../shared/lib/invokeCommand';
import { useAppStore } from '../../../store';
import { mailChatKeyOf } from './mailChatKeyOf';

type Params = {
  readonly workspaceId: WorkspaceId;
  readonly rowHash: string;
};

export const stopMailQuestion = async ({
  workspaceId,
  rowHash,
}: Params): Promise<string | null> => {
  const { mailChats, dropMailTurn } = useAppStore.getState();
  const turn = mailChats[mailChatKeyOf({ workspaceId, rowHash })]?.find(
    ({ status }) => status === 'running',
  );
  if (turn === undefined) {
    return null;
  }
  dropMailTurn({ workspaceId, rowHash, turn });
  if (turn.runId !== null) {
    try {
      await invokeCommand('summarize_cancel', { runId: turn.runId });
    } catch (error) {
      console.warn(`mail question cancel failed: ${formatError(error)}`);
    }
  }
  return turn.question;
};
