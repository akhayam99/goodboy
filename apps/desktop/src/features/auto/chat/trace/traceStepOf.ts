import type { AutoDelegation } from '@goodboy/db';
import type { TraceStep } from './traceTypes';

const STEP_RE = /^(\d{1,3})([a-z]?)$/;

type Params = {
  readonly delegation: Pick<AutoDelegation, 'request'>;
};

export const traceStepOf = ({ delegation }: Params): TraceStep | null => {
  const raw: unknown = delegation.request['step'];
  const text = typeof raw === 'number' ? String(raw) : raw;
  if (typeof text !== 'string') {
    return null;
  }
  const match = STEP_RE.exec(text.trim().toLowerCase());
  if (match === null) {
    return null;
  }
  const number = Number(match[1]);
  const suffix = match[2] ?? '';
  return { number, suffix, label: `${number}${suffix}` };
};
