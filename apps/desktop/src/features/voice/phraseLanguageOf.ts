import type { AppStore } from '../../store/store';
import { recentLanguagesOf } from './thread/recentLanguagesOf';
import { replyLanguageOf } from './thread/replyLanguageOf';

type Params = {
  readonly state: AppStore;
  readonly turnId: string;
  readonly said: string;
  readonly language: string | null;
};

export const phraseLanguageOf = ({ state, turnId, said, language }: Params): string | null =>
  replyLanguageOf({ said, language, recent: recentLanguagesOf({ state, turnId }) });
