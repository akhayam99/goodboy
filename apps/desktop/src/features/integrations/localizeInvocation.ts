import { BASH_QUERY_INVOCATION } from './queryBridge';

type Params = {
  readonly text: string;
  readonly invocation: string;
};

export const localizeInvocation = ({ text, invocation }: Params): string => {
  if (invocation === BASH_QUERY_INVOCATION) {
    return text;
  }
  return text
    .split(BASH_QUERY_INVOCATION)
    .join(invocation)
    .split('$GOODBOY_BIN')
    .join('$env:GOODBOY_BIN');
};
