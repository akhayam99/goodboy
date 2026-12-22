import { Notice } from '@goodboy/ui';
import type { SessionId } from '@goodboy/types';
import { EMPTY_ARRAY, useAppStore } from '../../../store';
import { isLeadPushingOf } from '../../../store/slices/auto-view/isLeadPushingOf';

type Props = {
  readonly sessionId: SessionId;
  readonly mountId: string;
};

export const LeadPushingNotice = ({ sessionId, mountId }: Props) => {
  const isLeadPushing = useAppStore((state) =>
    isLeadPushingOf({ views: state.autoTreeViews[sessionId] ?? EMPTY_ARRAY, mountId }),
  );
  if (!isLeadPushing) {
    return null;
  }
  return (
    <Notice tone="info" placement="inline" role="status" title="The Lead is pushing this branch" />
  );
};
