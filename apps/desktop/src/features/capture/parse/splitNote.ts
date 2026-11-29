import type { CaptureToken } from './captureParseTypes';
import { NOTE_PREFIXES } from './captureVocabulary';

type Params = {
  readonly tokens: ReadonlyArray<CaptureToken>;
};

type Split = {
  readonly isNote: boolean;
  readonly body: ReadonlyArray<CaptureToken>;
};

export const splitNote = ({ tokens }: Params): Split => {
  const first = tokens[0];
  const prefix = NOTE_PREFIXES.find((candidate) => first?.key.startsWith(candidate) === true);
  if (first === undefined || prefix === undefined) {
    return { isNote: false, body: tokens };
  }
  const glued = first.text.slice(prefix.length);
  const rest = tokens.slice(1);
  return {
    isNote: true,
    body: glued === '' ? rest : [{ text: glued, key: glued.toLowerCase() }, ...rest],
  };
};
