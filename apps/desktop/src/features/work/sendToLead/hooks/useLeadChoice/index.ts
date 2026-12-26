import { useCallback, useMemo } from 'react';
import type { AgentId, SessionId, WorkspaceId } from '@goodboy/types';
import { useAppStore } from '../../../../../store';
import { useEndedLeadIds } from '../../../../../shared/hooks/useEndedLeadIds';
import { endedLeadIdsOf } from '../../../../../store/slices/work/endedLeadIdsOf';
import { useRunTurns } from '../../../../../store/hooks/useRunTurns';
import { useRunQuestions } from '../../../../../store/hooks/useRunQuestions';
import { usePoll } from '../../../../../shared/lib/usePoll';
import { sessionById } from '../../../../../store/slices/sessions/sessionIndex';
import type { WorkLead } from '../../../../../store/slices/work/state';
import { workRowsOf } from '../../../workRowsOf';
import { leadCandidatesOf, type LeadChoice, type LeadItem } from '../../leadCandidatesOf';

type Params = {
  readonly sessionId: SessionId;
  readonly item: LeadItem;
};

export type LeadChoiceHandle = Readonly<{
  choice: LeadChoice;
  reload: () => Promise<LeadChoice>;
}>;

const POLL_MS = 30_000;

const NONE: LeadChoice = { kind: 'none' };

type ChoiceParams = {
  readonly leads: ReadonlyArray<WorkLead>;
  readonly runTurns: ReturnType<typeof useRunTurns>;
  readonly questions: ReturnType<typeof useRunQuestions>;
  readonly endedAgentIds: ReadonlySet<AgentId>;
  readonly item: LeadItem;
  readonly isLoaded: boolean;
};

const leadChoiceOf = ({
  leads,
  runTurns,
  questions,
  endedAgentIds,
  item,
  isLoaded,
}: ChoiceParams): LeadChoice =>
  isLoaded
    ? leadCandidatesOf({
        rows: workRowsOf({ leads, runTurns, questions, endedAgentIds, filter: 'open' }).rows,
        item,
      })
    : NONE;

export const useLeadChoice = ({ sessionId, item }: Params): LeadChoiceHandle => {
  const workspaceId = useAppStore(
    (state): WorkspaceId | null => sessionById(state.sessions, sessionId)?.workspaceId ?? null,
  );
  const leads = useAppStore((state) => state.workLeads);
  const loadedFor = useAppStore((state) => state.workWorkspaceId);
  const runTurns = useRunTurns({ leads });
  const questions = useRunQuestions({ leads });
  const endedAgentIds = useEndedLeadIds({ leads });
  const isLoaded = workspaceId !== null && loadedFor === workspaceId;
  usePoll({
    run: () => {
      if (workspaceId !== null) {
        void useAppStore.getState().loadWorkLeads({ workspaceId });
      }
    },
    everyMs: POLL_MS,
    isEnabled: workspaceId !== null,
    restartKey: workspaceId ?? '',
  });
  const choice = useMemo(
    () => leadChoiceOf({ leads, runTurns, questions, endedAgentIds, item, isLoaded }),
    [leads, runTurns, questions, endedAgentIds, item, isLoaded],
  );
  const reload = useCallback(async (): Promise<LeadChoice> => {
    if (workspaceId === null) {
      return NONE;
    }
    await useAppStore.getState().loadWorkLeads({ workspaceId });
    const latest = useAppStore.getState();
    return leadChoiceOf({
      leads: latest.workLeads,
      runTurns,
      questions,
      endedAgentIds: new Set(endedLeadIdsOf({ state: latest, leads: latest.workLeads })),
      item,
      isLoaded: latest.workWorkspaceId === workspaceId,
    });
  }, [workspaceId, runTurns, questions, item]);
  return { choice, reload };
};
