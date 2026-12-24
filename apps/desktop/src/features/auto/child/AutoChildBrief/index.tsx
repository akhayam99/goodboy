import { useState } from 'react';
import type { MessageAttachment } from '@goodboy/types';
import { Button, Chip, cn, Reveal } from '@goodboy/ui';
import { AttributionLine } from '../../../../shared/components/AttributionLine';
import type { AgentRouting } from '../../../../store/slices/turn/agentRouting/agentRoutingOf';
import { NAMES } from '../../../../shared/utils/names';
import { modelLineOf } from '../../../providers/modelLine/modelLineOf';
import { attributionOf } from '../../../chat/utils/attributionOf';
import type { DelegationCardModel } from '../../chat/delegationCardOf';
import type { GivenSnapshotItem } from '../../chat/launchSnapshotOf';
import { AutoChildGiven } from '../AutoChildGiven';
import { RoutingWhy } from '../RoutingWhy';

type Props = {
  readonly card: DelegationCardModel;
  readonly routing: AgentRouting;
  readonly images: ReadonlyArray<MessageAttachment>;
  readonly given: ReadonlyArray<GivenSnapshotItem> | null;
};

const THE_LEAD = `the ${NAMES.lead}`;
const FOLD_AFTER_CHARS = 160;
const IMAGES_SHOWN = 4;

export const AutoChildBrief = ({ card, routing, images, given }: Props) => {
  const [isOpen, setIsOpen] = useState(false);
  const shownImages = given === null ? images : [];
  const attribution = attributionOf({
    provider: routing.provider,
    model: routing.model,
    effort: routing.effort,
    route: routing.route,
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
  const task = card.task;
  const isFoldable =
    (task !== null && (task.length > FOLD_AFTER_CHARS || task.includes('\n'))) ||
    card.doneWhen !== null;
  return (
    <section aria-label="The task" className="flex min-w-0 flex-col gap-1 text-ui">
      <span className="text-meta text-faint-foreground">Task</span>
      {task === null ? null : (
        <p
          data-auto-child-task=""
          className={cn(
            'whitespace-pre-wrap break-words text-muted-foreground',
            !isOpen && 'line-clamp-2',
          )}
        >
          {task}
        </p>
      )}
      {card.doneWhen === null ? null : (
        <Reveal open={isOpen}>
          <p data-auto-child-done-when="" className="text-muted-foreground">
            <span className="text-faint-foreground">Done when: </span>
            {card.doneWhen}
          </p>
        </Reveal>
      )}
      {isFoldable || given !== null ? (
        <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-meta text-muted-foreground">
          {isFoldable ? (
            <Button
              variant="quiet"
              size="xs"
              aria-expanded={isOpen}
              className="px-0"
              onClick={() => setIsOpen((wasOpen) => !wasOpen)}
            >
              {isOpen ? 'Less' : 'More'}
            </Button>
          ) : null}
          {given === null ? null : <AutoChildGiven items={given} />}
        </div>
      ) : null}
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
      {card.decisionLine === null ? null : (
        <p data-auto-child-decision="" className="text-meta text-muted-foreground">
          {card.decisionLine}
        </p>
      )}
      {shownImages.length === 0 ? null : (
        <ul aria-label={`Images ${THE_LEAD} passed on`} className="flex min-w-0 flex-wrap gap-1">
          {shownImages.slice(0, IMAGES_SHOWN).map((image) => (
            <li key={image.id}>
              <Chip tone="neutral" kind="reference" label={image.fileName} />
            </li>
          ))}
          {shownImages.length > IMAGES_SHOWN && (
            <li key="more">
              <Chip
                tone="neutral"
                kind="reference"
                label={`+${shownImages.length - IMAGES_SHOWN}`}
              />
            </li>
          )}
        </ul>
      )}
      {shownWhy === null ? null : <RoutingWhy why={shownWhy} />}
    </section>
  );
};
