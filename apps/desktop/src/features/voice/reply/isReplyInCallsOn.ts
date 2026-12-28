import type { AppStore } from '../../../store/store';
import { SETTING_VOICE_REPLY_IN_CALLS } from '../../settings/settings';

type Params = {
  readonly state: Pick<AppStore, 'settings'>;
};

export const isReplyInCallsOn = ({ state }: Params): boolean =>
  state.settings[SETTING_VOICE_REPLY_IN_CALLS] === 'true';
