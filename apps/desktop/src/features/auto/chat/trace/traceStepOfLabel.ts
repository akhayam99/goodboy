import type { TraceStep } from './traceTypes';

const STEP_RE = /^(\d{1,3})([a-z]?)$/;

type Params = {
  readonly label: string;
};

export const traceStepOfLabel = ({ label }: Params): TraceStep | null => {
  const match = STEP_RE.exec(label.trim().toLowerCase());
  if (match === null) {
    return null;
  }
  const number = Number(match[1]);
  const suffix = match[2] ?? '';
  return { number, suffix, label: `${number}${suffix}` };
};
