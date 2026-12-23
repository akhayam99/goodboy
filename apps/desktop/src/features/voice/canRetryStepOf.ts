type Params = {
  readonly reason: string | null;
};

const SAY_MORE = 'Say ';

const MISSING_VALUE = /^A value for \S+ is missing\.$/u;

export const canRetryStepOf = ({ reason }: Params): boolean =>
  reason === null || !(reason.startsWith(SAY_MORE) || MISSING_VALUE.test(reason));
