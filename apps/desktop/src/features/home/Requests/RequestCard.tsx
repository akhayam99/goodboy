import { useCallback, useRef, type RefObject } from 'react';
import type { Session } from '@goodboy/types';
import { SessionNeed, type PressNeedKey, type ShownNeed } from '../../session/sessionNeedSurfaces';
import { openAttention } from '../../session/openAttention';
import type { WaitingItem } from '../model/waitingOf';
import { homeDeck, type HomeCard } from '../voice/homeDeck';
import { RequestHead } from './RequestHead';

type Props = {
  readonly item: WaitingItem;
  readonly session: Session;
  readonly isAway: boolean;
  readonly hasOther: boolean;
  readonly keysRef: RefObject<PressNeedKey | null>;
  readonly onLeave: () => void;
  readonly onStep: HomeCard['step'];
};

export const RequestCard = ({
  item,
  session,
  isAway,
  hasOther,
  keysRef,
  onLeave,
  onStep,
}: Props) => {
  const openWhereItWaits = (): void => {
    void openAttention({ session, reason: item.reason });
  };
  const stepRef = useRef(onStep);
  stepRef.current = onStep;
  const { sessionId, headline } = item;
  const onShown = useCallback(
    (need: ShownNeed) =>
      homeDeck.show({
        card: { ...need, sessionId, headline, step: ({ by }) => stepRef.current({ by }) },
      }),
    [headline, sessionId],
  );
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
        onShown={onShown}
      />
    </section>
  );
};
