import type { ComponentProps, ReactNode } from 'react';
import { PageColumn, cn } from '@goodboy/ui';
import type { MountId, Session } from '@goodboy/types';
import { JobBanner } from '../../../history/JobBanner';
import { PushBanner } from '../../../resolve/components/ReviewFlow/PushBanner';
import type { BranchTab } from '../../../../store/slices/navigation/types';
import type { BranchControls } from '../../hooks/useBranchControls';
import { BranchNotices } from '../BranchNotices';

const READER_TABS: ReadonlySet<BranchTab> = new Set(['pr', 'checks', 'work']);

type Props = {
  readonly session: Session;
  readonly mountId: MountId | null;
  readonly push: ComponentProps<typeof PushBanner>['push'];
  readonly worktreePath: string | null;
  readonly controls: BranchControls;
  readonly isStepHidden: boolean;
  readonly isSetupOfferShown: boolean;
  readonly baseRow: ReactNode;
  readonly tab: BranchTab;
};

export const BranchBodyTop = ({
  session,
  mountId,
  push,
  worktreePath,
  controls,
  isStepHidden,
  isSetupOfferShown,
  baseRow,
  tab,
}: Props) => (
  <PageColumn
    width="column"
    className={cn(
      'flex shrink-0 flex-col gap-tight',
      READER_TABS.has(tab) ? 'has-[>:not(.absolute)]:pb-default' : 'pb-default empty:hidden',
    )}
  >
    <PushBanner sessionId={session.id} mountId={mountId} push={push} />
    <JobBanner sessionId={session.id} worktreePath={worktreePath} />
    <BranchNotices
      sessionId={session.id}
      controls={controls}
      isStepHidden={isStepHidden}
      isSetupOfferShown={isSetupOfferShown}
    />
    {baseRow}
  </PageColumn>
);
