import { VOICE_SETTINGS } from './voiceSettings';
import type { VoiceSetting } from './voiceSetting';

type Params = {
  readonly key: string;
};

export const voiceSettingOf = ({ key }: Params): VoiceSetting | undefined =>
  VOICE_SETTINGS.find((candidate) => candidate.key === key);
