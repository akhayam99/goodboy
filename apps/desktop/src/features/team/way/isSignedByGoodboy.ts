import { ATTRIBUTION_TEXT } from '../../../shared/utils/attribution';

type Params = {
  readonly text: string;
  readonly agentSignature: string;
};

type LineParams = {
  readonly line: string;
};

const plainLineOf = ({ line }: LineParams): string => line.replace(/[_*]/g, '').trim();

export const isSignedByGoodboy = ({ text, agentSignature }: Params): boolean => {
  const last = plainLineOf({ line: text.trimEnd().split('\n').at(-1) ?? '' });
  return (
    last !== '' && [ATTRIBUTION_TEXT, agentSignature].some((line) => plainLineOf({ line }) === last)
  );
};
