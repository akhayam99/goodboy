import { MODEL_CATALOGS, resolveStoredModelSelection } from '@goodboy/core/providers';
import { PROVIDER_IDS, type ProviderId } from '@goodboy/types';
import type { RoutingRequest } from '../ports';
import { askedModelOf } from './askedModelOf';

type Params = {
  readonly request: RoutingRequest;
  readonly providers: ReadonlyArray<ProviderId>;
};

type KeyParams = {
  readonly provider: ProviderId;
  readonly asked: string;
};

const currentKeyOf = ({ provider, asked }: KeyParams): string | null => {
  if (MODEL_CATALOGS[provider].length === 0) {
    return null;
  }
  const slug = asked.trim().toLowerCase().split(/\s+/).join('-');
  for (const id of [asked, slug]) {
    const stored = resolveStoredModelSelection({ provider, id });
    if (stored.report === null) {
      return stored.selection.key;
    }
  }
  return null;
};

export const namedModelFieldsOf = ({ request, providers }: Params): RoutingRequest => {
  const asked = askedModelOf({ request });
  if (request.isModelNamed !== true || asked === null) {
    return request;
  }
  const explicit = PROVIDER_IDS.find((id) => id === request.fields.provider);
  const pool = explicit === undefined ? providers : [explicit];
  for (const provider of pool) {
    const key = currentKeyOf({ provider, asked });
    if (key !== null) {
      return {
        ...request,
        writerFamily: null,
        askedModel: asked,
        namedPick: { provider, key },
        fields: { ...request.fields, provider, model: key },
      };
    }
  }
  return { ...request, writerFamily: null, askedModel: asked };
};
