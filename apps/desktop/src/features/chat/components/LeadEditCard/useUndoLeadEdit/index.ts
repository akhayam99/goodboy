import { useCallback, useState } from 'react';
import { brandId, type AgentId, type IsoDateTime, type SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../../store';
import { commitAfterConfirm } from '../../../../../store/runtime/state-writes/commitAfterConfirm';
import {
  acquireWorktreeWriter,
  cancelWorktreeWriter,
  releaseWorktreeWriter,
} from '../../../../worktree/worktree';
import { CommandError } from '../../../../../shared/lib/invokeCommand';
import { worktreeLeadEditUndo } from '../../../../worktree/worktreeLeadEditUndo';
import type { TranscriptItem } from '../../../utils/transcript-items';

const FAILED_TITLE = "Couldn't undo the edit";

const BUSY_TEXT =
  'An agent is changing files in that folder right now. Wait for it to finish, then undo the edit.';

export type LeadEditView = Extract<TranscriptItem, { kind: 'lead_edit' }>;

type UndoParams = {
  readonly sessionId: SessionId;
  readonly agentId: AgentId;
  readonly edit: LeadEditView;
};

type NoteParams = UndoParams & {
  readonly state: 'undone' | 'pushed';
};

const noteEdit = ({ sessionId, agentId, edit, state }: NoteParams): void => {
  useAppStore.getState().appendTurnEvent(agentId, sessionId, {
    kind: 'lead_edit',
    runId: edit.runId,
    state,
    sha: edit.sha,
    parentSha: edit.parentSha,
    mountId: edit.mountId,
    worktreePath: edit.worktreePath,
    branch: edit.branch,
    summary: edit.summary,
    files: edit.files,
    at: brandId<IsoDateTime>({ value: new Date().toISOString() }),
  });
};

export type UndoLeadEditModel = Readonly<{
  isUndoing: boolean;
  undo: (params: UndoParams) => Promise<void>;
}>;

export const useUndoLeadEdit = (): UndoLeadEditModel => {
  const [isUndoing, setIsUndoing] = useState(false);

  const undo = useCallback(async ({ sessionId, agentId, edit }: UndoParams): Promise<void> => {
    if (edit.state !== 'applied') {
      return;
    }
    setIsUndoing(true);
    try {
      await commitAfterConfirm({
        get: useAppStore.getState,
        failureTitle: FAILED_TITLE,
        target: { sessionId },
        step: async () => {
          const holder = `lead-edit-undo:${edit.sha}`;
          const lease = await acquireWorktreeWriter({ path: edit.worktreePath, holder });
          if (!lease.isGranted) {
            await cancelWorktreeWriter({ path: edit.worktreePath, holder });
            throw new Error(BUSY_TEXT);
          }
          try {
            await worktreeLeadEditUndo({
              worktreePath: edit.worktreePath,
              expectedBranch: edit.branch,
              sha: edit.sha,
              parentSha: edit.parentSha,
            });
          } catch (error) {
            if (error instanceof CommandError && error.kind === 'pushed') {
              noteEdit({ sessionId, agentId, edit, state: 'pushed' });
            }
            throw error;
          } finally {
            await releaseWorktreeWriter({ path: edit.worktreePath, holder });
          }
        },
        commit: () => noteEdit({ sessionId, agentId, edit, state: 'undone' }),
      });
    } finally {
      setIsUndoing(false);
    }
  }, []);

  return { isUndoing, undo };
};
