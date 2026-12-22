import { APP_VOICE_SETTINGS } from './appVoiceSettings';
import type { VoiceSetting } from './voiceSetting';
import { WORKSPACE_VOICE_SETTINGS } from './workspaceVoiceSettings';

export const VOICE_SETTINGS: ReadonlyArray<VoiceSetting> = [
  ...APP_VOICE_SETTINGS,
  ...WORKSPACE_VOICE_SETTINGS,
];
