import { useEffect, useRef, useState } from 'react';
import type { WorkspaceId } from '@goodboy/types';
import { workspaceInstructionsOf } from '../../../../shared/utils/workspaceInstructionsOf';
import { useAppStore } from '../../../../store';
import { NOTHING_CHANGED } from '../../../../store/slices/notifications/errorRecovery';
import { saveWorkspaceInstructions } from '../../../session/startRun/saveWorkspaceInstructions';

type Params = {
  readonly workspaceId: WorkspaceId;
};

type TextParams = {
  readonly text: string;
};

type SaveParams = TextParams & {
  readonly base: string;
};

export type InstructionsDraft = {
  readonly draft: string;
  readonly isSaving: boolean;
  readonly isChangedElsewhere: boolean;
  readonly edit: (params: TextParams) => void;
  readonly save: (params: TextParams) => Promise<boolean>;
  readonly keepMine: () => Promise<boolean>;
  readonly takeOther: () => void;
};

export const useInstructionsDraft = ({ workspaceId }: Params): InstructionsDraft => {
  const saved = useAppStore((state) => workspaceInstructionsOf({ state, workspaceId }));
  const reportError = useAppStore((state) => state.reportError);
  const [draft, setDraft] = useState(saved);
  const [base, setBase] = useState(saved);
  const [isSaving, setIsSaving] = useState(false);
  const baseRef = useRef(saved);
  const lane = useRef<Promise<boolean>>(Promise.resolve(true));
  const isEdited = draft.trim() !== base;
  const isChangedElsewhere = !isSaving && saved !== base && isEdited && draft.trim() !== saved;

  const moveBase = ({ text }: TextParams): void => {
    baseRef.current = text;
    setBase(text);
  };

  useEffect(() => {
    if (isSaving || saved === base || isChangedElsewhere) {
      return;
    }
    moveBase({ text: saved });
    if (!isEdited) {
      setDraft(saved);
    }
  }, [base, isChangedElsewhere, isEdited, isSaving, saved]);

  const write = async ({ text, base: from }: SaveParams): Promise<boolean> => {
    if (text.trim() === from) {
      return true;
    }
    setIsSaving(true);
    try {
      const outcome = await saveWorkspaceInstructions({ workspaceId, text, base: from });
      if (outcome === 'saved') {
        moveBase({ text: text.trim() });
      }
      return outcome === 'saved';
    } catch (error) {
      void reportError({
        title: "Couldn't save the instructions",
        error,
        workspaceId,
        recovery: NOTHING_CHANGED,
        retry: () => write({ text, base: from }),
      });
      return false;
    } finally {
      setIsSaving(false);
    }
  };

  return {
    draft,
    isSaving,
    isChangedElsewhere,
    edit: ({ text }) => setDraft(text),
    save: ({ text }) => {
      if (isChangedElsewhere) {
        return Promise.resolve(false);
      }
      lane.current = lane.current.then(() => write({ text, base: baseRef.current }));
      return lane.current;
    },
    keepMine: () => write({ text: draft, base: saved }),
    takeOther: () => {
      setDraft(saved);
      moveBase({ text: saved });
    },
  };
};
