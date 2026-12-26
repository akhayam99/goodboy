import { Button, SectionLabel } from '@goodboy/ui';
import type { Session } from '@goodboy/types';
import { NAMES } from '../../../../shared/utils/names';
import { useRegionName } from '../../../../shared/hooks/useRegionName';
import type { PointerHold } from '../../../../shared/hooks/usePointerHold';
import { openLens } from '../../openLens';
import { OverviewRecentRows } from './OverviewRecentRows';

type Props = {
  readonly session: Session;
  readonly isWorkTold: boolean;
  readonly isAskTold: boolean;
  readonly hold: PointerHold;
};

export const OverviewLog = ({ session, isWorkTold, isAskTold, hold }: Props) => {
  const regionName = useRegionName({ name: NAMES.activitySection });
  return (
    <section
      aria-label={regionName}
      data-overview-log=""
      data-overview-section="activity"
      {...hold.handlers}
      className="flex flex-col gap-1"
    >
      <span className="flex h-7 min-w-0 items-center justify-between gap-tight">
        <SectionLabel label={NAMES.activitySection} headingLevel={2} />
        <Button
          size="sm"
          variant="quiet"
          isFlush
          role="link"
          onClick={() => openLens({ sessionId: session.id, lens: 'activity' })}
        >
          {NAMES.openActivity}
        </Button>
      </span>
      <OverviewRecentRows session={session} isWorkTold={isWorkTold} isAskTold={isAskTold} />
    </section>
  );
};
