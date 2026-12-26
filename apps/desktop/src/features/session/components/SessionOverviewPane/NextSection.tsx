import { useState } from 'react';
import { Button, SectionLabel, SkeletonRow } from '@goodboy/ui';
import type { Session } from '@goodboy/types';
import { NAMES } from '../../../../shared/utils/names';
import type { HeldMode } from '../../../../shared/hooks/useHeldSlots/heldMode';
import type { HeldSlot } from '../../../../shared/hooks/useHeldSlots';
import type { PointerHold } from '../../../../shared/hooks/usePointerHold';
import { useRegionName } from '../../../../shared/hooks/useRegionName';
import type { ActionCardModel } from '../../central/next/actionCardsOf';
import { NEXT_LIMIT } from '../../central/next/overviewMovesOf';
import type { ActionCardActions } from '../../central/next/useActionCardActions';
import { MoveCard } from '../MoveCard';
import type { GoalOffer } from '../../hooks/useGoalOffer';
import { GoalOfferRow } from './GoalOfferRow';
import { OverviewNotices } from './OverviewNotices';
import { useActedSlots } from './useActedSlots';
import type { OverviewNoticesView } from './useOverviewNotices';

type Props = {
  readonly session: Session;
  readonly slots: ReadonlyArray<HeldSlot<ActionCardModel>>;
  readonly mode: HeldMode;
  readonly noticesView: OverviewNoticesView | null;
  readonly goalOffer: GoalOffer | null;
  readonly actionsFor: ActionCardActions['actionsFor'];
  readonly hasFilledMove: boolean;
  readonly isReading: boolean;
  readonly hold: PointerHold;
};

export const NextSection = ({
  session,
  slots: heldSlots,
  mode,
  noticesView,
  goalOffer,
  actionsFor,
  hasFilledMove,
  isReading,
  hold,
}: Props) => {
  const regionName = useRegionName({ name: NAMES.nextSection });
  const { slots, markActed } = useActedSlots({ slots: heldSlots, mode });
  const [isAll, setIsAll] = useState(false);
  const hasNotices = noticesView !== null && noticesView.notices.length > 0;
  const hasRows = slots.length > 0 || hasNotices || goalOffer !== null;
  if (!hasRows && !isReading) {
    return null;
  }
  const shown = isAll ? slots : slots.slice(0, NEXT_LIMIT);
  const moreCount = slots.length - NEXT_LIMIT;
  return (
    <section
      aria-label={regionName}
      data-overview-section="next"
      {...hold.handlers}
      className="flex min-w-0 flex-col gap-1 not-has-[[data-move],[data-placement=row],[role=status]]:hidden"
    >
      <span className="flex h-7 items-center">
        <SectionLabel label={NAMES.nextSection} headingLevel={2} />
      </span>
      {noticesView !== null && hasNotices ? (
        <OverviewNotices session={session} view={noticesView} />
      ) : null}
      {shown.map(({ item, isGone }, index) => (
        <div key={item.id} onClickCapture={() => markActed({ id: item.id })} className="min-w-0">
          <MoveCard
            sessionId={session.id}
            card={item}
            actionsFor={actionsFor}
            density="row"
            isPrimary={hasFilledMove && index === 0}
            isGone={isGone}
            project={null}
          />
        </div>
      ))}
      {moreCount > 0 ? (
        <span className="flex">
          <Button
            size="sm"
            variant="quiet"
            isFlush
            aria-expanded={isAll}
            aria-label={isAll ? 'Show fewer next steps' : `${moreCount} more next steps`}
            onClick={() => setIsAll((wasAll) => !wasAll)}
          >
            {isAll ? 'Show fewer' : `${moreCount} more`}
          </Button>
        </span>
      ) : null}
      {goalOffer === null ? null : <GoalOfferRow offer={goalOffer} />}
      {hasRows ? null : <SkeletonRow label="Reading the branches" className="px-0" />}
    </section>
  );
};
