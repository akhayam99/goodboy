import type { CaptureToken } from './captureParseTypes';
import { NOTE_PREFIXES } from './captureVocabulary';
import { tokenizeCapture } from './tokenizeCapture';

type Params = {
  readonly text: string;
};

type Split = {
  readonly isNote: boolean;
  readonly start: number;
  readonly tokens: ReadonlyArray<CaptureToken>;
};

export const splitNote = ({ text }: Params): Split => {
  const tokens = tokenizeCapture({ text });
  const first = tokens[0];
  const opening = first?.text.toLowerCase() ?? '';
  const prefix = NOTE_PREFIXES.find((candidate) => opening.startsWith(candidate));
  if (first === undefined || prefix === undefined) {
    return { isNote: false, start: 0, tokens };
  }
  return { isNote: true, start: first.start + prefix.length, tokens: tokens.slice(1) };
};
