import {
  SETTING_VOICE_LANGUAGE,
  SETTING_VOICE_SETTLED_LANGUAGE,
  SETTING_VOICE_SPOKEN_LANGUAGES,
} from '../../../features/settings/settings';
import { spokenLanguageOf } from '../../../features/voice/spokenLanguageOf';
import type { SpokenLanguage } from '../../../features/voice/voiceTypes';
import { NOTHING_CHANGED, READ_FAILED } from '../notifications/errorRecovery';
import type { VoiceLanguageChoice } from './state';
import type { GetFn, NoteVoiceLanguageParams, SetFn, SetVoiceLanguageParams } from './types';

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

const storedSpokenOf = ({ value }: ChoiceParams): ReadonlyArray<SpokenLanguage> => [
  ...new Set(
    (value ?? '').split(',').flatMap((part) => {
      const language = spokenLanguageOf({ value: part });
      return language === null ? [] : [language];
    }),
  ),
];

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
    noteVoiceLanguage: async ({ language, settled }: NoteVoiceLanguageParams): Promise<void> => {
      const heard = spokenLanguageOf({ value: language });
      const nextSettled = spokenLanguageOf({ value: settled });
      if (heard !== null) {
        set((state) => ({ voiceLanguage: { ...state.voiceLanguage, detected: heard } }));
      }
      try {
        if (nextSettled !== null && nextSettled !== get().voiceLanguage.settled) {
          await get().saveSetting(SETTING_VOICE_SETTLED_LANGUAGE, nextSettled);
          set((state) => ({ voiceLanguage: { ...state.voiceLanguage, settled: nextSettled } }));
        }
        if (heard !== null && !get().voiceLanguage.spoken.includes(heard)) {
          const saved = storedSpokenOf({
            value: await get().loadSetting(SETTING_VOICE_SPOKEN_LANGUAGES),
          });
          const spoken = [...new Set([...saved, heard])];
          await get().saveSetting(SETTING_VOICE_SPOKEN_LANGUAGES, spoken.join(','));
          set((state) => ({ voiceLanguage: { ...state.voiceLanguage, spoken } }));
        }
      } catch (error: unknown) {
        void get().reportError({
          title: "Couldn't save the language you spoke",
          error,
          recovery: NOTHING_CHANGED,
          coalesceKey: 'voice-language-spoken',
        });
      }
    },
    loadVoiceLanguage: async (): Promise<boolean> => {
      const picksBefore = picks;
      try {
        const choice = storedChoiceOf({ value: await get().loadSetting(SETTING_VOICE_LANGUAGE) });
        const settled = spokenLanguageOf({
          value: await get().loadSetting(SETTING_VOICE_SETTLED_LANGUAGE),
        });
        const spoken = storedSpokenOf({
          value: await get().loadSetting(SETTING_VOICE_SPOKEN_LANGUAGES),
        });
        set(({ voiceLanguage }) => ({
          voiceLanguage: {
            ...voiceLanguage,
            settled: voiceLanguage.settled ?? settled,
            detected: voiceLanguage.detected ?? settled,
            spoken: [...new Set([...spoken, ...voiceLanguage.spoken])],
          },
        }));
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
