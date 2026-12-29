import { useEffect, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import type { AgentId, SessionId, TurnEvent } from '@goodboy/types';
import { askReader } from '../../../../shared/platform/askReader';
import { EMPTY_ARRAY, useAppStore } from '../../../../store';
import { onceLimitsOf } from '../../../../store/slices/permissions/onceLimitsOf';
import { DecisionCommand, DecisionLine } from '../../../decisions/decisionSurfaces';
import type { OpenPermissionAsk } from '../../../permissions/openPermissionAsksOf';
import { permissionSubjectOf } from '../../../permissions/permissionSubjectOf';

type Props = {
  readonly sessionId: SessionId;
  readonly agentId: AgentId;
  readonly item: OpenPermissionAsk;
};

type Decision = Extract<TurnEvent, { kind: 'permission_decision' }>;

type FindParams = {
  readonly events: ReadonlyArray<TurnEvent>;
  readonly toolUseId: string;
};

type WordParams = {
  readonly decision: Decision;
  readonly isOneCall: boolean;
};

const RULES: ReadonlySet<string> = new Set(['session', 'workspace', 'project', 'global']);

const decisionIn = ({ events, toolUseId }: FindParams): Decision | null => {
  for (let index = events.length - 1; index >= 0; index -= 1) {
    const event = events[index];
    if (event?.kind === 'permission_decision' && event.toolUseId === toolUseId) {
      return event;
    }
    if (event?.kind === 'permission_request' && event.toolUseId === toolUseId) {
      return null;
    }
  }
  return null;
};

const answerWordOf = ({ decision, isOneCall }: WordParams): string => {
  if (decision.decision === 'deny') {
    return 'You denied';
  }
  if (decision.scope !== undefined && RULES.has(decision.scope)) {
    return 'You always allow';
  }
  return isOneCall ? 'You allowed once' : 'You allowed';
};

export const AnsweredPermission = ({ sessionId, agentId, item }: Props) => {
  const { toolUseId, toolName, input } = item;
  const [known, setKnown] = useState<Decision | null>(null);
  const decision = useAppStore(
    (state) =>
      known ?? decisionIn({ events: state.transcripts[agentId] ?? EMPTY_ARRAY, toolUseId }),
  );
  useEffect(() => setKnown(decision), [decision]);
  const limits = useAppStore(
    useShallow((state) => onceLimitsOf({ state, sessionId, agentId, runId: item.runId })),
  );
  if (decision === null || decision.decidedBy !== 'user') {
    return null;
  }
  const isOneCall = askReader().onceReachOf({ toolName, input, limits }) === 'call';
  const subject = permissionSubjectOf({ toolName, input }) ?? toolName;
  return (
    <DecisionLine
      id={`permission:${toolUseId}`}
      kind={decision.decision === 'allow' ? 'done' : 'declined'}
      text={answerWordOf({ decision, isOneCall })}
      note={subject}
      look="row"
      body={<DecisionCommand command={subject} />}
    />
  );
};
