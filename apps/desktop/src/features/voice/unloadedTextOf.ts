import { VOICE_UNLOADED_LINE } from './voiceUnloadedLine';

type Params = {
  readonly said: string;
};

export const unloadedTextOf = ({ said }: Params): string =>
  said === '' ? VOICE_UNLOADED_LINE : `“${said}”: ${VOICE_UNLOADED_LINE}`;
