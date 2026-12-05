import type { ProviderId } from '@goodboy/types';
import { ProviderGlyph } from '../../../../../../shared/components/RoutingPicker/ProviderGlyph';
import { PROVIDER_LABEL } from '../../../../../../features/providers/providerLabel';

type Props = {
  readonly provider: ProviderId;
  readonly model: string;
  readonly effort: string;
  readonly route: string;
  readonly time: string;
};

export const AttributionLine = ({ provider, model, effort, route, time }: Props) => (
  <span
    title={`${PROVIDER_LABEL[provider]} · ${model} · ${effort} · ${route}`}
    className="flex w-fit items-center gap-2 text-meta text-muted-foreground motion-safe:animate-fade-in"
  >
    <ProviderGlyph id={provider} />
    <span className="text-foreground">{model}</span>
    <span aria-hidden>·</span>
    <span className="tabular-nums">{time}</span>
  </span>
);
