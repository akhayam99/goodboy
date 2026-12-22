import type { TaskModelPreference } from '@goodboy/types';

type Params = {
  readonly model: TaskModelPreference;
  readonly systemPrompt: string;
};

export const warmKeyOf = ({ model, systemPrompt }: Params): string =>
  JSON.stringify([model.providerId, model.model, model.effort ?? '', systemPrompt]);
