import type { DictatePartialParams, DictateStartParams, SetFn } from './types';

type Deps = {
  readonly set: SetFn;
};

export const createDictationActions = ({ set }: Deps) => ({
  voiceDictateStart: ({ fieldId, name }: DictateStartParams): void => {
    set({
      voiceDictation: { fieldId, name, captureId: null, said: '', partial: '' },
      voiceHeard: null,
      voiceFloatId: null,
    });
  },
  voiceDictatePartial: ({ captureId, said, partial }: DictatePartialParams): void => {
    set((state) => {
      const dictation = state.voiceDictation;
      if (dictation === null) {
        return {};
      }
      if (dictation.captureId !== null && dictation.captureId !== captureId) {
        return {};
      }
      return { voiceDictation: { ...dictation, captureId, said, partial } };
    });
  },
  voiceDictateEnd: (): void => {
    set((state) => (state.voiceDictation === null ? {} : { voiceDictation: null }));
  },
});
