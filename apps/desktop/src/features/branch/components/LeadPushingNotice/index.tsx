import { Button, Notice } from '@goodboy/ui';
import type { SessionId } from '@goodboy/types';
import { EMPTY_ARRAY, useAppStore } from '../../../../store';
import { CHECK_STATE } from '../../../../store/slices/notifications/errorRecovery';
import {
  leadPushMomentOf,
  type LeadPushMoment,
} from '../../../../store/slices/auto-view/leadPushMomentOf';
import { actionButtonLookOf } from '../../../actions/actionButtonLookOf';
import { openAttentionTarget } from '../../../session/openAttentionTarget';

type Props = {
  readonly sessionId: SessionId;
  readonly mountId: string;
};

const TITLE_OF: Readonly<Record<LeadPushMoment, string>> = {
  working: 'The Lead pushes this branch when its agent finishes',
  waiting: 'The Lead waits for you to confirm this push',
  pushing: 'The Lead is pushing this branch',
};

const OPEN_VERB = 'Review the push';

export const LeadPushingNotice = ({ sessionId, mountId }: Props) => {
  const moment = useAppStore((state) =>
    leadPushMomentOf({ views: state.autoTreeViews[sessionId] ?? EMPTY_ARRAY, mountId }),
  );
  if (moment === null) {
    return null;
  }
  const look = actionButtonLookOf({ verb: OPEN_VERB, variant: 'secondary' });
  const open = (): void => {
    void openAttentionTarget({
      target: { workspaceId: null, sessionId, reason: 'auto-needs-you', agentId: null },
    }).catch((error: unknown) =>
      useAppStore
        .getState()
        .reportError({ recovery: CHECK_STATE, title: "Couldn't open this push", error }),
    );
  };
  return (
    <Notice
      tone="info"
      placement="inline"
      role="status"
      title={TITLE_OF[moment]}
      actions={
        moment === 'waiting' ? (
          <Button size="sm" variant={look.variant} intent={look.intent} onClick={open}>
            {OPEN_VERB}
          </Button>
        ) : undefined
      }
    />
  );
};
