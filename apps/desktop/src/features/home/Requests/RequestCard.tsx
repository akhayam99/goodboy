import type { RefObject } from 'react';
import type { Session } from '@goodboy/types';
import { SessionNeed, type PressNeedKey } from '../../session/sessionNeedSurfaces';
import type { WaitingItem } from '../model/waitingOf';
import { openAttention } from '../openAttention';
import { RequestHead } from './RequestHead';

type Props = {
  readonly item: WaitingItem;
  readonly session: Session;
  readonly isAway: boolean;
  readonly hasOther: boolean;
  readonly keysRef: RefObject<PressNeedKey | null>;
  readonly onLeave: () => void;
};

export const RequestCard = ({ item, session, isAway, hasOther, keysRef, onLeave }: Props) => {
  const openWhereItWaits = (): void => openAttention({ session, reason: item.reason });
  return (
    <section
      aria-label="Request"
      data-home-request={item.sessionId}
      className="flex min-w-0 flex-col gap-tight rounded-frame bg-subtle px-inset pt-default pb-inset"
    >
      <RequestHead item={item} onOpen={openWhereItWaits} />
      <SessionNeed
        session={session}
        reason={item.reason}
        headline={item.headline}
        isAway={isAway}
        hasOther={hasOther}
        keysRef={keysRef}
        onOpen={openWhereItWaits}
        onLeave={onLeave}
      />
    </section>
  );
};
