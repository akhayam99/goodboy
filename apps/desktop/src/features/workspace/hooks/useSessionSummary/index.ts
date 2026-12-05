import { useMemo } from 'react';
import type {
  PullRequestStateKind,
  Session,
  SessionAttentionReason,
  SessionExternalTask,
  SessionId,
  SessionStage,
  SessionStageInfo,
} from '@goodboy/types';
import type { Tone } from '@goodboy/ui';
import {
  EMPTY_ARRAY,
  useAppStore,
  useNonResolverStandaloneAgents,
  useSessionCost,
  useSessionStageInfo,
} from '../../../../store';
import {
  attentionWordsOf,
  describeSessionStage,
  otherAttentionLinesOf,
  type AttentionLine,
} from '../../../session/session-stage';
import { distinctTasks } from '../../../../shared/utils/distinctTasks';
import { stateDescription } from '../../../../shared/utils/statePresentation';
import { formatAge } from '../../../../shared/utils/time/formatAge';
import { useNow } from '../../../../shared/hooks/useNow';

export type SessionSummary = {
  readonly stage: SessionStage;
  readonly attention: SessionAttentionReason | null;
  readonly info: SessionStageInfo;
  readonly words: string | null;
  readonly otherLines: ReadonlyArray<AttentionLine>;
  readonly isRunning: boolean;
  readonly tone: Tone;
  readonly reason: string;
  readonly addsFact: boolean;
  readonly description: string;
  readonly prState: PullRequestStateKind | null;
  readonly tasks: ReadonlyArray<SessionExternalTask>;
  readonly agentCount: number | null;
  readonly cost: number | null;
  readonly isCountsLoading: boolean;
  readonly age: string;
};

type Params = {
  readonly session: Session;
};

export const useSessionSummary = ({ session }: Params): SessionSummary => {
  const now = useNow(30_000);
  const id = session.id as SessionId;
  const stageInfo = useSessionStageInfo(session);
  const linkedTasks = useAppStore(
    (s) => s.sessionExternalTasks[id] ?? (EMPTY_ARRAY as ReadonlyArray<SessionExternalTask>),
  );
  const tasks = useMemo(
    () => distinctTasks({ tasks: linkedTasks }).map((entry) => entry.task),
    [linkedTasks],
  );
  const standaloneAgents = useNonResolverStandaloneAgents(id);
  const spent = useSessionCost(id);
  const isAgentsLoaded = useAppStore((s) => s.sessionPhaseRuns[id] !== undefined);
  const isCostLoaded = useAppStore((s) => s.sessionTelemetry[id] !== undefined);
  const isCostPending = useAppStore((s) => s.sessionLoading[id]?.telemetry === true);
  const agentCount = isAgentsLoaded ? standaloneAgents.length : null;
  const cost = isCostLoaded ? spent : null;
  const isCountsLoading = !isAgentsLoaded || (!isCostLoaded && isCostPending);

  const presentation = describeSessionStage(stageInfo);
  const words =
    stageInfo.attention === null
      ? null
      : attentionWordsOf({ reason: stageInfo.attention, counts: stageInfo });

  return {
    stage: stageInfo.stage,
    attention: stageInfo.attention,
    info: stageInfo,
    words,
    otherLines: otherAttentionLinesOf({ info: stageInfo }),
    isRunning: stageInfo.isRunning ?? false,
    tone: presentation.tone,
    reason: stageInfo.reason,
    addsFact: stageInfo.addsFact,
    description: stateDescription({
      presentation: words === null ? presentation : { ...presentation, reason: words },
    }),
    prState: stageInfo.prState,
    tasks,
    agentCount,
    cost,
    isCountsLoading,
    age: formatAge({ from: session.updatedAt, now }),
  };
};
