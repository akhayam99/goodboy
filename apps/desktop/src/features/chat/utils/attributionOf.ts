import type { ProviderId } from '@goodboy/types';
import { modelLabel } from './chat-constants';
import { modelLineOf } from '../../providers/modelLine/modelLineOf';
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
  line: string;
  hover: string;
}>;

type Shown = Readonly<{
  provider: ProviderId | null;
  name: string;
  effort: string | null;
}>;

type ShownParams = {
  readonly provider: string | null;
  readonly model: string;
  readonly effort: string | null;
};

const shownOf = ({ provider, model, effort }: ShownParams): Shown => {
  const line = modelLineOf({ provider, model, effort });
  const providerId = providerIdOf({ value: provider }) ?? line?.provider ?? null;
  if (line === null || line.isUnknown) {
    return { provider: providerId, name: modelLabel(model, providerId), effort: null };
  }
  return { provider: providerId, name: line.name, effort: line.effort };
};

const fullNameOf = ({ provider, name }: Shown): string =>
  provider === null ? name : `${PROVIDER_LABEL[provider]} ${name}`;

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
  const ran = shownOf({ provider, model, effort });
  const askedShown =
    asked === null || asked.model === null
      ? null
      : shownOf({ provider: asked.provider, model: asked.model, effort: null });
  const isFallback =
    askedShown !== null && (askedShown.provider !== ran.provider || askedShown.name !== ran.name);
  const label =
    askedShown !== null && isFallback ? `${fullNameOf(askedShown)} → ${fullNameOf(ran)}` : ran.name;
  const hover = joinFacts({
    facts: [
      isFallback ? reason : null,
      ran.provider === null ? null : PROVIDER_LABEL[ran.provider],
      ran.name,
      ran.effort,
      route,
    ],
  });
  return {
    provider: ran.provider,
    label,
    line: joinFacts({ facts: [ran.name, ran.effort] }),
    hover,
  };
};
