import type { AppStore } from '../../../store/store';
import { SETTING_VOICE_REPLY } from '../../settings/settings';

type Params = {
  readonly state: Pick<AppStore, 'settings'>;
};

export const isReplyVoiceOn = ({ state }: Params): boolean =>
  state.settings[SETTING_VOICE_REPLY] === 'true';
