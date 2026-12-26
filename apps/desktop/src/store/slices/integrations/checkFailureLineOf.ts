import type { HostFailure } from '../../../shared/lib/hostFailure';

type Params = {
  readonly label: string;
  readonly failure: HostFailure | null;
  readonly hasAnswer: boolean;
};

export const checkFailureLineOf = ({ label, failure, hasAnswer }: Params): string => {
  if (failure?.kind === 'denied') {
    return `${label} knows this key, but the key lacks a right.`;
  }
  if (failure?.kind === 'not_found') {
    return `${label} takes the key, but can't find what this workspace is connected to.`;
  }
  return hasAnswer
    ? `${label} didn't answer. This is what it said last.`
    : `${label} didn't answer, so its key isn't checked yet.`;
};
