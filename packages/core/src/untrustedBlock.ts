import { UNTRUSTED_HEAD, UNTRUSTED_RULE } from './untrustedFrame';

const MIN_FENCE_LENGTH = 3;

type UntrustedBlockParams = {
  readonly source: string;
  readonly text: string;
};

export const untrustedBlock = ({ source, text }: UntrustedBlockParams): string => {
  const fence = '`'.repeat(
    Array.from(text.matchAll(/`+/g)).reduce(
      (length, match) => Math.max(length, match[0].length + 1),
      MIN_FENCE_LENGTH,
    ),
  );
  return [`${UNTRUSTED_HEAD}${source}${UNTRUSTED_RULE}`, `${fence}text`, text, fence].join('\n');
};
