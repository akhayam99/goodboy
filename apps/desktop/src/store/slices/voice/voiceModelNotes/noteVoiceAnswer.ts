import type { TaskModelPreference } from '@goodboy/types';
import type { SetFn } from '../types';

type Params = {
  readonly set: SetFn;
  readonly model: TaskModelPreference;
};

export const noteVoiceAnswer = ({ set, model }: Params): void => {
  set({ voiceAnsweredBy: model });
};
