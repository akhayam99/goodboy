import { useCallback, useState } from 'react';
import { brandId, type AgentId, type IsoDateTime, type SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { commitAfterConfirm } from '../../../../store/runtime/state-writes/commitAfterConfirm';
import {
  acquireWorktreeWriter,
  cancelWorktreeWriter,
  releaseWorktreeWriter,
} from '../../../worktree/worktree';
import { CommandError } from '../../../../shared/lib/invokeCommand';
import { worktreeLeadEditUndo } from '../../../worktree/worktreeLeadEditUndo';
import type { TranscriptItem } from '../../../chat/utils/transcript-items';

const FAILED_TITLE = "Couldn't undo the edit";

const BUSY_TEXT =
  'An agent is changing files in that folder right now. Wait for it to finish, then undo the edit.';

export type LeadEditView = Extract<TranscriptItem, { kind: 'lead_edit' }>;

type UndoParams = {
  readonly sessionId: SessionId;
  readonly agentId: AgentId;
  readonly edit: LeadEditView;
};

export type UndoLeadEditModel = Readonly<{
  isUndoing: boolean;
  isPushed: boolean;
  undo: (params: UndoParams) => Promise<void>;
}>;

export const useUndoLeadEdit = (): UndoLeadEditModel => {
  const [isUndoing, setIsUndoing] = useState(false);
  const [isPushed, setIsPushed] = useState(false);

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
              setIsPushed(true);
            }
            throw error;
          } finally {
            await releaseWorktreeWriter({ path: edit.worktreePath, holder });
          }
        },
        commit: () => {
          useAppStore.getState().appendTurnEvent(agentId, sessionId, {
            kind: 'lead_edit',
            runId: edit.runId,
            state: 'undone',
            sha: edit.sha,
            parentSha: edit.parentSha,
            mountId: edit.mountId,
            worktreePath: edit.worktreePath,
            branch: edit.branch,
            summary: edit.summary,
            files: edit.files,
            at: brandId<IsoDateTime>({ value: new Date().toISOString() }),
          });
        },
      });
    } finally {
      setIsUndoing(false);
    }
  }, []);

  return { isUndoing, isPushed, undo };
};
