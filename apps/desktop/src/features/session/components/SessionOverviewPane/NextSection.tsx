import { SectionLabel, SkeletonRow } from '@goodboy/ui';
import type { MountId, SessionId } from '@goodboy/types';
import { NAMES } from '../../../../shared/utils/names';
import { useRegionName } from '../../../../shared/hooks/useRegionName';
import type { ActionCardModel } from '../../central/next/actionCardsOf';
import type { ActionCardActions } from '../../central/next/useActionCardActions';
import { MoveCard } from '../MoveCard';
import type { RetryMountReadParams } from '../../../../shared/lib/mountReadOf';
import { ReadRetryRow } from './ReadRetryRow';

type Props = {
  readonly sessionId: SessionId;
  readonly cards: ReadonlyArray<ActionCardModel>;
  readonly actionsFor: ActionCardActions['actionsFor'];
  readonly hasFilledMove: boolean;
  readonly isReading: boolean;
  readonly failedMountIds: ReadonlySet<MountId>;
  readonly onRetryRead: (params: RetryMountReadParams) => void;
};

export const NextSection = ({
  sessionId,
  cards,
  actionsFor,
  hasFilledMove,
  isReading,
  failedMountIds,
  onRetryRead,
}: Props) => {
  const regionName = useRegionName({ name: NAMES.nextSection });
  if (cards.length === 0 && !isReading && failedMountIds.size === 0) {
    return null;
  }
  return (
    <section
      aria-label={regionName}
      data-overview-section="next"
      className="flex min-w-0 flex-col gap-tight"
    >
      <span className="flex h-7 items-center">
        <SectionLabel label={NAMES.nextSection} headingLevel={2} />
      </span>
      {cards.map((card, index) => (
        <MoveCard
          key={card.id}
          sessionId={sessionId}
          card={card}
          actionsFor={actionsFor}
          density="row"
          isPrimary={hasFilledMove && index === 0}
          project={null}
        />
      ))}
      {[...failedMountIds].map((mountId) => (
        <ReadRetryRow key={mountId} sessionId={sessionId} mountId={mountId} onRetry={onRetryRead} />
      ))}
      {isReading ? <SkeletonRow label="Reading the branches" /> : null}
    </section>
  );
};
