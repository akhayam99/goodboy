import { DELIVERED_WITH_NOTE_REASON, storedEnvelopeOf } from '@goodboy/core/auto';
import type { AutoDelegation } from '@goodboy/db';
import { isConfinedWriterRole } from '../../store/slices/turn/isConfinedWriterRole';
import { recordField } from './chat/readJson';

type Params = {
  readonly delegation: Pick<AutoDelegation, 'role' | 'outcome' | 'reason' | 'result'>;
};

export const isStepOwedOf = ({ delegation }: Params): boolean => {
  const { role, outcome, reason, result } = delegation;
  if (outcome !== 'completed') {
    return false;
  }
  if (reason === DELIVERED_WITH_NOTE_REASON && isConfinedWriterRole({ role })) {
    return true;
  }
  const declared = recordField({ source: result, key: 'declared' });
  return storedEnvelopeOf({ value: declared?.['envelope'] })?.verdict === 'not_ok';
};
