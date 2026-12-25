import type { AppStore } from '../../store/store';
import { offeredLanguagesOf } from './offeredLanguagesOf';
import { spokenLanguageOf } from './spokenLanguageOf';
import { recentLanguagesOf } from './thread/recentLanguagesOf';
import { replyLanguageOf } from './thread/replyLanguageOf';
import type { VoiceLanguageHints } from './voiceTypes';

type Params = {
  readonly state: AppStore;
};

export const languageHintsOf = ({ state }: Params): VoiceLanguageHints => {
  const { settled, spoken } = state.voiceLanguage;
  const recent = replyLanguageOf({
    said: '',
    language: null,
    recent: recentLanguagesOf({ state, turnId: null }),
  });
  return {
    offered: offeredLanguagesOf({ spoken }),
    settled: spokenLanguageOf({ value: recent }) ?? settled,
  };
};
