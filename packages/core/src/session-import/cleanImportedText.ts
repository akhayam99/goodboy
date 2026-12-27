import { defuseMarkers } from './defuseMarkers';
import { redactSecrets, type RedactedText } from './redactSecrets';
import { shortenText } from './shortenText';

type Params = {
  readonly text: string;
  readonly maxChars: number;
};

const LINE_ENDS = /\r\n?/g;
const CONTROL_CHARS = /[^\P{Cc}\n\t]/gu;

export const cleanImportedText = ({ text, maxChars }: Params): RedactedText => {
  const plain = text.replace(LINE_ENDS, '\n').replace(CONTROL_CHARS, '').trim();
  const redacted = redactSecrets({ text: shortenText({ text: plain, maxChars }) });
  return { text: defuseMarkers({ text: redacted.text }), hidden: redacted.hidden };
};
