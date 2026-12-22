import type { ProviderId } from '@goodboy/types';
import { catalogModelForId } from '../catalogModelForId';
import { MAX_LIVE_MODELS } from './liveCatalog';

type Params = {
  readonly providerId: ProviderId;
  readonly listed: ReadonlyArray<string>;
};

export const unknownListedIds = ({ providerId, listed }: Params): ReadonlyArray<string> => {
  const unknown = listed.filter((id) => {
    const model = catalogModelForId({ provider: providerId, modelId: id });
    return model === null || model.isRuntime === true;
  });
  return unknown.length > MAX_LIVE_MODELS ? [] : unknown;
};
