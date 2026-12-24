import { useContext } from 'react';
import { BackButton, PAGE_MEASURE, PageColumn, PANE_RHYTHM, cn } from '@goodboy/ui';
import type { Session } from '@goodboy/types';
import { SessionHeadSlotsContext } from '../../../../features/session/sessionHeadSlotsContext';
import { selectIsInSplit } from '../../../../shared/navigation/selectIsInSplit';
import { useAppStore } from '../../../../store';
import { backOf } from '../../../../store/slices/navigation/backOf';
import { SessionCloseButton } from '../SessionCloseButton';
import { SessionRestoreButton } from '../SessionRestoreButton';

type Props = {
  readonly session: Session;
  readonly isConversation: boolean;
};

export const SessionPageHead = ({ session, isConversation }: Props) => {
  const sessionId = session.id;
  const slots = useContext(SessionHeadSlotsContext);
  const word = useAppStore((state) => backOf({ state, sessionId })?.word ?? null);
  const isInSplit = useAppStore((state) => selectIsInSplit({ state, sessionId }));
  const backInSession = useAppStore((state) => state.backInSession);
  return (
    <PageColumn width={isConversation ? PAGE_MEASURE.agent : 'column'}>
      <header
        data-session-head=""
        data-head-nav="page"
        className="flex min-w-0 shrink-0 items-start gap-default"
      >
        <div className={cn('flex shrink-0 items-center', PANE_RHYTHM.headerRow)}>
          <BackButton word={word} onBack={() => backInSession({ sessionId })} />
        </div>
        <div
          ref={slots?.setPage}
          data-session-head-page=""
          className="flex min-w-0 flex-1 flex-col"
        />
        {isInSplit ? (
          <div className={cn('flex shrink-0 items-center gap-1', PANE_RHYTHM.headerRow)}>
            <SessionRestoreButton sessionId={sessionId} />
            <SessionCloseButton sessionId={sessionId} />
          </div>
        ) : null}
      </header>
    </PageColumn>
  );
};
