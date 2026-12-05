import type { SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { SentToLeadRow } from '../../../session/components/MoveCard/SentToLeadRow';
import { pickLeadKeyOf } from '../../pickLeadKeyOf';

type Props = {
  readonly sessionId: SessionId;
};

export const BrowserLeadLine = ({ sessionId }: Props) => {
  const entry = useAppStore((state) => state.sentToLead[pickLeadKeyOf({ sessionId })]);
  if (entry === undefined) {
    return null;
  }
  return (
    <div className="px-4">
      <SentToLeadRow entry={entry} />
    </div>
  );
};
