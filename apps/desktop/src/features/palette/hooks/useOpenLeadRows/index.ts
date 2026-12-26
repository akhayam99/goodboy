import { useMemo } from 'react';
import type { WorkspaceId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { usePoll } from '../../../../shared/lib/usePoll';
import { useEndedLeadIds } from '../../../../shared/hooks/useEndedLeadIds';
import { useRunTurns } from '../../../../store/hooks/useRunTurns';
import { useRunQuestions } from '../../../../store/hooks/useRunQuestions';
import { workRowsOf, type WorkRow } from '../../../work/workRowsOf';

const POLL_MS = 30_000;

const NONE: ReadonlyArray<WorkRow> = [];

type Params = {
  readonly workspaceId: WorkspaceId | null;
};

export const useOpenLeadRows = ({ workspaceId }: Params): ReadonlyArray<WorkRow> => {
  const leads = useAppStore((state) => state.workLeads);
  const loadedFor = useAppStore((state) => state.workWorkspaceId);
  const runTurns = useRunTurns({ leads });
  const questions = useRunQuestions({ leads });
  const endedAgentIds = useEndedLeadIds({ leads });
  const loadWorkLeads = useAppStore((state) => state.loadWorkLeads);
  const isOn = workspaceId !== null;

  usePoll({
    run: () => {
      if (workspaceId === null) {
        return;
      }
      void loadWorkLeads({ workspaceId });
    },
    everyMs: POLL_MS,
    isEnabled: isOn,
    restartKey: workspaceId ?? '',
  });

  return useMemo(
    () =>
      isOn && loadedFor === workspaceId
        ? workRowsOf({ leads, runTurns, questions, endedAgentIds, filter: 'open' }).rows
        : NONE,
    [isOn, loadedFor, workspaceId, leads, runTurns, questions, endedAgentIds],
  );
};
