import type { AnyVoiceCommand } from '../commands/voiceCommand';

type Params = {
  readonly command: AnyVoiceCommand;
};

type WordParams = {
  readonly word: string;
};

const spacedWordsOf = ({ word }: WordParams): string =>
  word.replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase();

export const commandLabelOf = ({ command }: Params): string => {
  const [object = '', action = ''] = command.id.split('.');
  const verb = command.verb ?? spacedWordsOf({ word: action });
  const label = `${verb} ${spacedWordsOf({ word: object })}`.trim();
  return `${label.charAt(0).toUpperCase()}${label.slice(1)}`;
};
