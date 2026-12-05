import { type WorkNodeState, WorkNode } from '@goodboy/ui';
import { AttributionLine } from '../../../../shared/components/AttributionLine';
import { attributionOf } from '../../utils/attributionOf';
import { premiumRequestsLabelOf } from './premiumRequestsLabelOf';
import type { TurnFooterData } from './useTurnFooter';

type Outcome = Readonly<{
  state: WorkNodeState;
  label: string;
}>;

type Props = {
  readonly data: TurnFooterData;
  readonly duration: string | null;
  readonly outcome?: Outcome | null;
};

export const TurnFooterSummary = ({ data, duration, outcome = null }: Props) => {
  const attribution = attributionOf({
    provider: data.provider,
    model: data.model,
    effort: data.effort,
    route: data.route,
  });
  const premium = premiumRequestsLabelOf({ premiumRequests: data.premiumRequests });

  return (
    <>
      {outcome === null ? null : (
        <WorkNode size="sm" state={outcome.state} mark={{ kind: 'dot' }} label={outcome.label} />
      )}
      {attribution === null ? (
        duration != null && <span className="text-faint-foreground">{duration}</span>
      ) : (
        <AttributionLine
          provider={attribution.provider}
          label={attribution.label}
          hover={attribution.hover}
          time={duration}
        />
      )}
      {premium !== null && <span>{premium}</span>}
    </>
  );
};
