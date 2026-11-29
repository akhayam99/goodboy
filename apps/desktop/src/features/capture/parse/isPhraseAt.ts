import type { CaptureToken } from './captureParseTypes';

type Params = {
  readonly tokens: ReadonlyArray<CaptureToken>;
  readonly index: number;
  readonly words: ReadonlyArray<string>;
};

export const isPhraseAt = ({ tokens, index, words }: Params): boolean => {
  for (let offset = 0; offset < words.length; offset += 1) {
    if (tokens[index + offset]?.key !== words[offset]) {
      return false;
    }
  }
  return true;
};
