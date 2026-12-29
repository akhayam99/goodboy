import type { WorkspaceId } from '@goodboy/types';
import { PaneShell } from '@goodboy/ui';
import type { ReactNode } from 'react';
import { NAMES } from '../../../../shared/utils/names';
import { PageGuideButton } from '../../../help/PageGuideButton';

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly badge?: ReactNode;
  readonly actions?: ReactNode;
  readonly toolbar?: ReactNode;
  readonly children: ReactNode;
};

export const TeamPane = ({ workspaceId, badge, actions, toolbar, children }: Props) => (
  <PaneShell
    page="team"
    title={NAMES.team}
    badge={badge}
    guide={<PageGuideButton />}
    actions={actions}
    toolbar={toolbar}
  >
    <div data-team-page={workspaceId} className="flex min-w-0 flex-col gap-default pb-section">
      {children}
    </div>
  </PaneShell>
);
