import { confirmVerbsOf } from './confirmVerbsOf';
import type { Plan } from './plan';
import { wordsOf } from './resolve/wordsOf';
import type { VoiceControl } from './voiceControl';

type Params = {
  readonly text: string;
  readonly plan: Plan | null;
};

export const verbConfirmOf = ({ text, plan }: Params): VoiceControl | null => {
  const pending = plan?.steps.find((step) => step.pending?.kind === 'confirm')?.pending;
  if (pending?.kind !== 'confirm') {
    return null;
  }
  const said = wordsOf({ text }).join(' ');
  return said !== '' && confirmVerbsOf({ verb: pending.verb }).includes(said)
    ? { kind: 'confirm', index: null }
    : null;
};
