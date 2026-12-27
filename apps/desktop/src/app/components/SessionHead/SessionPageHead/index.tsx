import { useContext } from 'react';
import { PAGE_MEASURE, PageColumn, PageHead } from '@goodboy/ui';
import type { Session } from '@goodboy/types';
import { CondensedHeadContext } from '../../../../features/session/condensedHeadContext';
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
  const isCondensed = useContext(CondensedHeadContext)?.isCondensed ?? false;
  const word = useAppStore((state) => backOf({ state, sessionId })?.word ?? null);
  const isInSplit = useAppStore((state) => selectIsInSplit({ state, sessionId }));
  const backInSession = useAppStore((state) => state.backInSession);
  return (
    <PageColumn width={isConversation ? PAGE_MEASURE.agent : 'column'}>
      <div data-session-head="" data-head-nav="page" className="min-w-0 shrink-0">
        <PageHead
          isCondensed={isCondensed}
          back={{ word, onBack: () => backInSession({ sessionId }) }}
          end={
            isInSplit ? (
              <>
                <SessionRestoreButton sessionId={sessionId} />
                <SessionCloseButton sessionId={sessionId} />
              </>
            ) : null
          }
        >
          <div ref={slots?.setPage} data-session-head-page="" className="flex min-w-0 flex-col" />
        </PageHead>
      </div>
    </PageColumn>
  );
};
