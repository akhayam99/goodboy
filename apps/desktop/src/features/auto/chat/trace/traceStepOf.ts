import type { AutoDelegation } from '@goodboy/db';
import { traceStepOfLabel } from './traceStepOfLabel';
import type { TraceStep } from './traceTypes';

type Params = {
  readonly delegation: Pick<AutoDelegation, 'request'>;
};

export const traceStepOf = ({ delegation }: Params): TraceStep | null => {
  const raw: unknown = delegation.request['step'];
  const text = typeof raw === 'number' ? String(raw) : raw;
  return typeof text === 'string' ? traceStepOfLabel({ label: text }) : null;
};
