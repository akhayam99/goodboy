import type { TalkHold } from './talkHoldOf';

type VoiceTalkPort = {
  hold: TalkHold | null;
};

export const voiceTalkPort: VoiceTalkPort = { hold: null };
