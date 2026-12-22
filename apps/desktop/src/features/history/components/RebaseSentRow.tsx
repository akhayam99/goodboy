import type { MountId, SessionId } from '@goodboy/types';
import { useAppStore } from '../../../store';
import { rebaseLeadKeyOf } from '../../../store/slices/rebaseAll/rebaseLeadKeyOf';
import { SentToLeadRow } from '../../work/sendToLead/SentToLeadRow';

type Props = {
  readonly sessionId: SessionId;
  readonly mountId: MountId;
};

export const RebaseSentRow = ({ sessionId, mountId }: Props) => {
  const sent = useAppStore(
    (state) => state.sentToLead[rebaseLeadKeyOf({ sessionId, mountIds: [mountId] })],
  );
  if (sent === undefined) {
    return null;
  }
  return <SentToLeadRow entry={sent} />;
};
