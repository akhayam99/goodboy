import { invokeCommand } from '../../shared/lib/invokeCommand';
import type { ModelStatus } from './transcribeTypes';

type LanguageParams = {
  readonly language: string;
};

export const transcribeCommands = {
  status: (): Promise<ModelStatus> => invokeCommand<ModelStatus>('transcribe_model_status'),
  retry: (): Promise<ModelStatus> => invokeCommand<ModelStatus>('transcribe_model_retry'),
  cancel: (): Promise<ModelStatus> => invokeCommand<ModelStatus>('transcribe_model_cancel'),
  language: (): Promise<string> => invokeCommand<string>('transcribe_language'),
  setLanguage: ({ language }: LanguageParams): Promise<string> =>
    invokeCommand<string>('transcribe_set_language', { language }),
};
