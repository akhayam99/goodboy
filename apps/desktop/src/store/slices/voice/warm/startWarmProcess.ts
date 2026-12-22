import { cliModelId, getDefaultBinary } from '@goodboy/core/providers';
import type { TaskModelPreference } from '@goodboy/types';
import { invokeCommand } from '../../../../shared/lib/invokeCommand';
import type { WarmStarted } from './warmTypes';

type Params = {
  readonly model: TaskModelPreference;
  readonly systemPrompt: string;
};

export const startWarmProcess = async ({ model, systemPrompt }: Params): Promise<string> => {
  const started = await invokeCommand<WarmStarted>('voice_warm_start', {
    args: {
      providerId: model.providerId,
      model: cliModelId({ provider: model.providerId, model: model.model }),
      ...(model.effort != null && { effort: model.effort }),
      binary: getDefaultBinary(model.providerId),
      systemPrompt,
    },
  });
  return started.processId;
};
