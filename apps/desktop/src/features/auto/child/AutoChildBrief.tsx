import type { MessageAttachment } from '@goodboy/types';
import { Chip } from '@goodboy/ui';
import { AttributionLine } from '../../../shared/components/AttributionLine';
import { NAMES } from '../../../shared/utils/names';
import { modelLineOf } from '../../providers/modelLine/modelLineOf';
import { attributionOf } from '../../chat/utils/attributionOf';
import type { DelegationCardModel } from '../chat/delegationCardOf';
import type { GivenSnapshotItem } from '../chat/launchSnapshotOf';
import type { ShownRouting } from '../executedRoutingOf';
import { AutoChildGiven } from './AutoChildGiven';
import { RoutingWhy } from './RoutingWhy';

type Props = {
  readonly card: DelegationCardModel;
  readonly routing: ShownRouting;
  readonly images: ReadonlyArray<MessageAttachment>;
  readonly given: ReadonlyArray<GivenSnapshotItem> | null;
};

const THE_LEAD = `the ${NAMES.lead}`;

export const AutoChildBrief = ({ card, routing, images, given }: Props) => {
  const shownImages = given === null ? images : [];
  const attribution = attributionOf({
    provider: routing.provider,
    model: routing.model,
    effort: routing.effort,
    asked: { provider: card.provider, model: card.model },
    reason: card.modelReason,
  });
  const shownLine = modelLineOf({
    provider: routing.provider,
    model: routing.model,
    effort: null,
  });
  const isStoredPickShown =
    routing.provider === card.provider &&
    shownLine?.name === card.modelLine?.name &&
    shownLine?.rawId === card.modelLine?.rawId;
  const shownWhy = isStoredPickShown ? card.routingWhy : null;
  return (
    <section aria-label="The task" className="flex min-w-0 flex-col gap-2 text-ui">
      {card.task === null ? null : <p className="text-foreground">{card.task}</p>}
      {card.doneWhen === null ? null : (
        <p data-auto-child-done-when="" className="text-foreground">
          <span className="text-muted-foreground">Done when: </span>
          {card.doneWhen}
        </p>
      )}
      <p className="flex min-w-0 items-center gap-1 text-muted-foreground">
        {attribution === null ? null : (
          <AttributionLine
            provider={attribution.provider}
            label={attribution.label}
            hover={attribution.hover}
          />
        )}
        {card.stepWord === null ? null : (
          <span data-auto-child-step="">{`· ${card.stepWord}`}</span>
        )}
      </p>
      {given === null ? null : <AutoChildGiven items={given} />}
      {shownImages.length === 0 ? null : (
        <ul aria-label={`Images ${THE_LEAD} passed on`} className="flex min-w-0 flex-wrap gap-1">
          {shownImages.map((image) => (
            <li key={image.id}>
              <Chip tone="neutral" kind="reference" label={image.fileName} />
            </li>
          ))}
        </ul>
      )}
      {shownWhy === null ? null : <RoutingWhy why={shownWhy} />}
    </section>
  );
};
