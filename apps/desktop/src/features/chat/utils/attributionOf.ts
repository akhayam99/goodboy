import { EFFORT_LEVELS, type ProviderId } from '@goodboy/types';
import { EFFORT_LABEL, modelLabel } from './chat-constants';
import { PROVIDER_LABEL } from '../../providers/providerLabel';
import { joinFacts } from '../../../shared/utils/joinFacts';
import { providerIdOf } from '../../../shared/utils/providerIdOf';

type Routed = {
  readonly provider: string | null;
  readonly model: string | null;
};

type Params = Routed & {
  readonly effort?: string | null;
  readonly route?: string | null;
  readonly asked?: Routed | null;
  readonly reason?: string | null;
};

export type Attribution = Readonly<{
  provider: ProviderId | null;
  label: string;
  hover: string;
}>;

type NameParams = {
  readonly provider: ProviderId | null;
  readonly model: string;
};

const shortNameOf = ({ provider, model }: NameParams): string => modelLabel(model, provider);

const fullNameOfModel = ({ provider, model }: NameParams): string =>
  provider === null
    ? shortNameOf({ provider, model })
    : `${PROVIDER_LABEL[provider]} ${shortNameOf({ provider, model })}`;

type EffortParams = {
  readonly effort: string | null;
};

const effortWordOf = ({ effort }: EffortParams): string | null => {
  if (effort === null) {
    return null;
  }
  const level = EFFORT_LEVELS.find((candidate) => candidate === effort);
  return level === undefined ? effort : EFFORT_LABEL[level];
};

export const attributionOf = ({
  provider,
  model,
  effort = null,
  route = null,
  asked = null,
  reason = null,
}: Params): Attribution | null => {
  if (model === null) {
    return null;
  }
  const providerId = providerIdOf({ value: provider });
  const label = shortNameOf({ provider: providerId, model });
  const askedModel = asked?.model ?? null;
  const askedProvider = providerIdOf({ value: asked?.provider ?? null });
  const isFallback =
    askedModel !== null &&
    (askedProvider !== providerId ||
      shortNameOf({ provider: askedProvider, model: askedModel }) !== label);
  const shown =
    askedModel !== null && isFallback
      ? `${fullNameOfModel({ provider: askedProvider, model: askedModel })} → ${fullNameOfModel({ provider: providerId, model })}`
      : label;
  const hover = joinFacts({
    facts: [
      isFallback ? reason : null,
      providerId === null ? null : PROVIDER_LABEL[providerId],
      label,
      effortWordOf({ effort }),
      route,
    ],
  });
  return { provider: providerId, label: shown, hover };
};
