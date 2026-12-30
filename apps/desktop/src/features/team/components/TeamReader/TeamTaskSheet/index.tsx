import { Button, SkeletonText, useEscapeLayer } from '@goodboy/ui';
import { useMemo, useState } from 'react';
import { slackGetPermalink } from '../../../../integrations/slack/client';
import { TaskSheet } from '../../../../tracker-create/TaskSheet';
import { ReadFailed } from '../../../../../shared/components/ReadFailed';
import { useKeyedRead } from '../../../../../shared/hooks/useKeyedRead';
import type {
  TaskMadeParams,
  TaskShareParams,
} from '../../../../tracker-create/trackerCreateTypes';
import { TEAM_TALK } from '../../../rows/TEAM_TALK';
import type { TeamThreadText } from '../../../work/teamChatTypes';
import { threadTaskSourceOf } from '../../../work/threadTaskSourceOf';

type Props = TeamThreadText & {
  readonly onClose: () => void;
  readonly onMade: (params: TaskMadeParams) => void;
  readonly onShare: (params: TaskShareParams) => void;
};

export const TeamTaskSheet = ({ onClose, onMade, onShare, ...text }: Props) => {
  const [opened] = useState(text);
  const { workspaceId, thread, messages } = opened;
  const { channelId, threadTs } = thread;
  const messageTs = threadTs === TEAM_TALK ? (messages.at(-1)?.ts ?? '') : threadTs;
  const link = useKeyedRead({
    key: [workspaceId, channelId, messageTs].join('|'),
    run: () => slackGetPermalink({ workspaceId, channelId, messageTs }),
  });
  const permalink = link.value;
  const source = useMemo(
    () => (permalink === null ? null : threadTaskSourceOf({ ...opened, permalink })),
    [opened, permalink],
  );
  useEscapeLayer(onClose, source === null);

  if (source !== null) {
    return (
      <TaskSheet source={source} isWhole onClose={onClose} onMade={onMade} onShare={onShare} />
    );
  }
  return (
    <div className="flex min-w-0 flex-col gap-default">
      {link.status === 'failed' ? (
        <ReadFailed text="Slack didn't give the link of this thread." onRetry={link.retry} />
      ) : (
        <SkeletonText lines={3} label="Reading the link of this thread" />
      )}
      <div className="flex min-w-0 justify-end">
        <Button variant="ghost" onClick={onClose}>
          Cancel
        </Button>
      </div>
    </div>
  );
};
