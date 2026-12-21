import type { AutoDelegation } from '@goodboy/db';
import type { AgentId } from '@goodboy/types';
import { autoReplacementOf } from './autoReplacementOf';
import type { DelegationState } from './chat/settledStatusOf';

export type Handoff = Readonly<{
  sentence: string;
  replacementId: AgentId | null;
  replacementLabel: string | null;
}>;

type Params = {
  readonly state: DelegationState;
  readonly delegation: AutoDelegation;
  readonly delegations: ReadonlyArray<AutoDelegation>;
  readonly labels: ReadonlyMap<AgentId, string>;
  readonly subject: 'it' | 'this agent';
};

const LEAD_HANDLING_SENTENCE = 'The Lead is still working on this step.';

export const handoffOf = ({
  state,
  delegation,
  delegations,
  labels,
  subject,
}: Params): Handoff | null => {
  if (state === 'leadHandling') {
    return { sentence: LEAD_HANDLING_SENTENCE, replacementId: null, replacementLabel: null };
  }
  if (state !== 'retried') {
    return null;
  }
  const replacementId = autoReplacementOf({ delegation, delegations });
  if (replacementId === null) {
    return {
      sentence: `The Lead replaced ${subject}.`,
      replacementId: null,
      replacementLabel: null,
    };
  }
  if (replacementId === delegation.childAgentId) {
    return {
      sentence: `The Lead retried ${subject}.`,
      replacementId: null,
      replacementLabel: null,
    };
  }
  const label = labels.get(replacementId) ?? null;
  return {
    sentence:
      label === null
        ? `The Lead replaced ${subject}.`
        : `The Lead replaced ${subject} with ${label}.`,
    replacementId,
    replacementLabel: label,
  };
};
