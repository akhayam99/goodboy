import { SETTING_VOICE_LANGUAGE } from '../../../features/settings/settings';
import { NOTHING_CHANGED, READ_FAILED } from '../notifications/errorRecovery';
import type { VoiceLanguageChoice } from './state';
import type { GetFn, SetFn, SetVoiceLanguageParams } from './types';

type Deps = {
  readonly set: SetFn;
  readonly get: GetFn;
};

type ChoiceParams = {
  readonly value: string | null;
};

const CHOICES: ReadonlyArray<VoiceLanguageChoice> = ['auto', 'it', 'en', 'es', 'fr', 'de'];

const storedChoiceOf = ({ value }: ChoiceParams): VoiceLanguageChoice | null =>
  CHOICES.find((choice) => choice === value) ?? null;

export const createLanguageActions = ({ set, get }: Deps) => {
  let picks = 0;
  return {
    setVoiceLanguage: async ({ choice }: SetVoiceLanguageParams): Promise<boolean> => {
      picks += 1;
      try {
        await get().saveSetting(SETTING_VOICE_LANGUAGE, choice);
      } catch (error: unknown) {
        void get().reportError({
          title: "Couldn't save the speech language",
          error,
          recovery: NOTHING_CHANGED,
          coalesceKey: 'voice-language',
        });
        return false;
      }
      set((state) => ({ voiceLanguage: { ...state.voiceLanguage, choice } }));
      return true;
    },
    loadVoiceLanguage: async (): Promise<boolean> => {
      const picksBefore = picks;
      try {
        const choice = storedChoiceOf({ value: await get().loadSetting(SETTING_VOICE_LANGUAGE) });
        if (choice === null || picks !== picksBefore) {
          return false;
        }
        set((state) => ({ voiceLanguage: { ...state.voiceLanguage, choice } }));
        return true;
      } catch (error: unknown) {
        void get().reportError({
          title: "Couldn't read the speech language",
          error,
          recovery: READ_FAILED,
          coalesceKey: 'voice-language-read',
        });
        return false;
      }
    },
  };
};
