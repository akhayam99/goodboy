import { PROVIDER_LABEL } from '../../../../features/providers/providerLabel';
import type { ProviderId } from '@goodboy/types';

type Params = {
  readonly provider: ProviderId;
  readonly isFull: boolean;
  readonly isLost: boolean;
  readonly isLead: boolean;
};

export const newSessionNoteOf = ({ provider, isFull, isLost, isLead }: Params): string => {
  const name = PROVIDER_LABEL[provider];
  const next = isLead
    ? 'A new session goes on from the plan, the decisions and the work of its agents.'
    : 'A new session goes on from the saved turns.';
  if (isFull) {
    return `This chat no longer fits in ${name}. ${next}`;
  }
  if (isLost) {
    return `${name} no longer has this chat. ${next}`;
  }
  return `${name} could not open this chat again. ${next}`;
};
