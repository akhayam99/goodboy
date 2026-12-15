import { userModelIdOf } from '@goodboy/core/auto';
import { MODEL_CATALOGS } from '@goodboy/core/providers';
import { PROVIDER_IDS } from '@goodboy/types';
import type { RoutingRequest } from '../ports';
import { askedModelOf } from './askedModelOf';

type Params = {
  readonly request: RoutingRequest;
};

export const namedModelFieldsOf = ({ request }: Params): RoutingRequest => {
  const asked = askedModelOf({ request });
  if (request.isModelNamed !== true || asked === null) {
    return request;
  }
  const model = userModelIdOf({ text: asked });
  const provider =
    request.fields.provider ??
    PROVIDER_IDS.find((id) => MODEL_CATALOGS[id].some((candidate) => candidate.key === model));
  return {
    ...request,
    writerFamily: null,
    askedModel: asked,
    fields: { ...request.fields, model, ...(provider !== undefined && { provider }) },
  };
};
