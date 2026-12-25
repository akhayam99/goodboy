import type { AppStore } from '../../../store/store';

type Params = {
  readonly state: Pick<AppStore, 'voiceReplyVoices'>;
  readonly language: string;
};

export const isVoiceReadyIn = ({ state, language }: Params): boolean =>
  state.voiceReplyVoices?.isSupported === true &&
  state.voiceReplyVoices.voices.some(
    (voice) => voice.language === language && voice.model.state === 'ready',
  );
