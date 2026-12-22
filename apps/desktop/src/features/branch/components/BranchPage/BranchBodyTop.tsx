import type { ReactNode } from 'react';
import { PageColumn } from '@goodboy/ui';
import type { Session } from '@goodboy/types';
import { JobBanner } from '../../../history/JobBanner';
import type { BranchControls } from '../../hooks/useBranchControls';
import { BranchNotices } from '../BranchNotices';

type Props = {
  readonly session: Session;
  readonly worktreePath: string | null;
  readonly controls: BranchControls;
  readonly isStepHidden: boolean;
  readonly isSetupOfferShown: boolean;
  readonly baseRow: ReactNode;
};

export const BranchBodyTop = ({
  session,
  worktreePath,
  controls,
  isStepHidden,
  isSetupOfferShown,
  baseRow,
}: Props) => (
  <PageColumn width="column" className="flex shrink-0 flex-col gap-tight pb-4 empty:hidden">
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
