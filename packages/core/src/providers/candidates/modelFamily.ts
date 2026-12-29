import type { ProviderId } from '@goodboy/types';
import { catalogModelForId } from '../catalogModelForId';
import { customServiceOf } from '../custom/customServiceOf';

export type ModelFamily = string;

const FAMILY_OF_GROUP: Readonly<Record<string, ModelFamily | null>> = {
  Opus: 'claude',
  Sonnet: 'claude',
  Haiku: 'claude',
  Fable: 'claude',
  GPT: 'gpt',
  Codex: 'gpt',
  Auto: null,
};

type Params = {
  readonly provider: ProviderId;
  readonly model: string;
};

export const modelFamily = ({ provider, model }: Params): ModelFamily | null => {
  const entry = catalogModelForId({ provider, modelId: model });
  if (entry == null) {
    return null;
  }
  const line = customServiceOf({ model: entry })?.name ?? entry.presentation.group;
  const known = FAMILY_OF_GROUP[line];
  if (known !== undefined) {
    return known;
  }
  return line.toLowerCase().replaceAll(' ', '-');
};
