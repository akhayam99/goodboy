export type TalkKeyHold = {
  readonly press: () => void;
  readonly release: () => void;
  readonly abort: () => void;
};

type VoiceTalkPort = {
  hold: TalkKeyHold | null;
};

export const voiceTalkPort: VoiceTalkPort = { hold: null };
