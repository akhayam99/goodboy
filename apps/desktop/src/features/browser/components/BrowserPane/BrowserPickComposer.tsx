import { useEscapeLayer } from '@goodboy/ui';
import type { SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { sessionById } from '../../../../store/slices/sessions/sessionIndex';
import type { ElementPick } from '../../hooks/useElementPick';
import { PICK_LEAD_COPY } from '../../pickLeadCopy';
import { PickToLeadField } from '../../../work/sendToLead/PickToLeadField';
import { pickHeadOf } from '../../pickHeadOf';

type Props = {
  readonly sessionId: SessionId;
  readonly pick: ElementPick;
};

export const BrowserPickComposer = ({ sessionId, pick }: Props) => {
  useEscapeLayer(pick.leave);
  const session = useAppStore((state) => sessionById(state.sessions, sessionId));
  if (session == null) {
    return null;
  }
  return (
    <div
      role="group"
      aria-label={PICK_LEAD_COPY.groupLabel}
      data-browser-pick-composer=""
      className="shrink-0 px-2"
    >
      <PickToLeadField
        session={session}
        pick={{
          head: pickHeadOf({ picks: pick.picks }),
          isAdding: pick.isAdding,
          add: pick.add,
          leave: pick.leave,
        }}
      />
    </div>
  );
};
