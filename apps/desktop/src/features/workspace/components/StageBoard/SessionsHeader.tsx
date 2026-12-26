import type { ReactNode } from 'react';
import { PageHeader, RevealRegion } from '@goodboy/ui';
import type { Session, WorkspaceId } from '@goodboy/types';
import { NAMES } from '../../../../shared/utils/names';
import { PageGuideButton } from '../../../../features/help/PageGuideButton';
import { SessionFilterPopover } from './SessionFilterPopover';

type Props = {
  readonly isShown: boolean;
  readonly hasFilter: boolean;
  readonly workspaceId: WorkspaceId;
  readonly filterSessions: ReadonlyArray<Session>;
  readonly hiddenCount: number;
  readonly onClearFilters: () => void;
  readonly children: ReactNode;
};

export const SessionsHeader = ({
  isShown,
  hasFilter,
  workspaceId,
  filterSessions,
  hiddenCount,
  onClearFilters,
  children,
}: Props) => (
  <RevealRegion
    hasLanes
    header={
      isShown ? (
        <PageHeader
          page="board"
          isOnColumn
          rhythm="section"
          title={NAMES.board}
          {...(hasFilter && {
            actions: (
              <SessionFilterPopover
                workspaceId={workspaceId}
                sessions={filterSessions}
                hiddenCount={hiddenCount}
                onClearFilters={onClearFilters}
              />
            ),
          })}
          guide={<PageGuideButton />}
        />
      ) : null
    }
  >
    {children}
  </RevealRegion>
);
