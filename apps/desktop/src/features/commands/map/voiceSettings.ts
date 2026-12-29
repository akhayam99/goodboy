import { APP_VOICE_SETTINGS } from './appVoiceSettings';
import type { VoiceSetting } from './voiceSetting';
import { WORKSPACE_VOICE_SETTINGS } from './workspaceVoiceSettings';
import { offeredOnly } from '../../../shared/platform/offeredOnly';

export const VOICE_SETTINGS: ReadonlyArray<VoiceSetting> = offeredOnly({
  entries: [...APP_VOICE_SETTINGS, ...WORKSPACE_VOICE_SETTINGS],
});
