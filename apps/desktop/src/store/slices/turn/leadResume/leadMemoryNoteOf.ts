import type { Agent, ProviderId, TurnEvent } from '@goodboy/types';
import { PROVIDER_LABEL } from '../../../../features/providers/providerLabel';
import type { AgentKind } from '../../../../features/session/agent-kind';
import type { SendTurnInput } from '../types';

type Params = {
  readonly input: Pick<SendTurnInput, 'origin' | 'retry'>;
  readonly kind: AgentKind;
  readonly agent: Pick<Agent, 'providerSessionProviderId'> | null;
  readonly provider: ProviderId;
  readonly isRenewed: boolean;
};

type Note = Pick<Extract<TurnEvent, { kind: 'decision_note' }>, 'message' | 'memory'>;

const NEXT = 'It goes on from the plan, the decisions and the work of its agents.';

export const leadMemoryNoteOf = ({
  input,
  kind,
  agent,
  provider,
  isRenewed,
}: Params): Note | null => {
  if (isRenewed) {
    return {
      message: `The chat got long, so the Lead started a fresh one. ${NEXT}`,
      memory: 'renewed',
    };
  }
  const before = agent?.providerSessionProviderId;
  const isMoved =
    kind === 'auto' &&
    input.origin === 'delegation' &&
    input.retry === undefined &&
    before !== undefined &&
    before !== provider;
  return isMoved
    ? { message: `Moved to ${PROVIDER_LABEL[provider]}. ${NEXT}`, memory: 'moved' }
    : null;
};
