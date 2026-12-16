import { phrasesOf } from './fastLane/phrasesOf';
import { ordinalOf } from './resolve/ordinalOf';
import { wordsOf } from './resolve/wordsOf';
import type { VoiceControl } from './voiceControl';
import type { AnyVoiceCommand } from './voiceCommand';

type Params = {
  readonly text: string;
  readonly commands: ReadonlyArray<AnyVoiceCommand>;
};

type TextParams = {
  readonly text: string;
};

const plainSaidOf = ({ text }: TextParams): string => wordsOf({ text }).join(' ');

export const controlOf = ({ text, commands }: Params): VoiceControl | null => {
  const said = plainSaidOf({ text });
  if (said === '') {
    return null;
  }
  const controls = commands.filter((command) => command.control !== undefined);
  for (const command of controls) {
    const kind = command.control;
    if (kind === undefined || kind === 'pick') {
      continue;
    }
    const phrases = phrasesOf({ phrases: command.phrases });
    if (phrases.some((phrase) => plainSaidOf({ text: phrase }) === said)) {
      return { kind, index: null };
    }
  }
  const hasPick = controls.some((command) => command.control === 'pick');
  const index = hasPick ? ordinalOf({ spoken: text }) : null;
  return index === null ? null : { kind: 'pick', index };
};
