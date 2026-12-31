import { Button, SkeletonText, useEscapeLayer } from '@goodboy/ui';
import { Suspense, useEffect, useMemo } from 'react';
import { useAppStore } from '../../../../../store';
import { LinkToSessionPicker } from '../../../../inbox/LinkToSessionPicker';
import { LaunchSessionForm } from '../../../../integrations/LaunchSessionForm';
import type { TaskShareParams } from '../../../../tracker-create/trackerCreateTypes';
import { teamLaunchSpecOf } from '../../../session/teamLaunchSpecOf';
import type { TeamSpot } from '../../../view/teamSpotOf';
import type { TeamThreadText } from '../../../work/teamChatTypes';
import { LazyTeamTaskSheet } from '../LazyTeamTaskSheet';
import type { TeamSheet } from './teamSheetTypes';
import { TEAM_VERBS } from './TEAM_VERBS';

type Props = TeamThreadText & {
  readonly sheet: TeamSheet;
  readonly spot: TeamSpot;
  readonly onMade: () => void;
  readonly onClose: () => void;
  readonly onShare: (params: TaskShareParams) => void;
};

const OPEN_LINK_EVENT = 'team:open-link-session';

export const TeamAsideSheet = ({
  workspaceId,
  thread,
  messages,
  words,
  sheet,
  spot,
  onMade,
  onClose,
  onShare,
}: Props) => {
  const spec = useMemo(
    () => teamLaunchSpecOf({ thread, spot, messages, words }),
    [thread, spot, messages, words],
  );
  useEscapeLayer(onClose, sheet === 'link');
  useEffect(() => {
    if (sheet === 'link') {
      window.dispatchEvent(new Event(OPEN_LINK_EVENT));
    }
  }, [sheet]);
  const { channelId, threadTs } = thread;
  const title = TEAM_VERBS.find((verb) => verb.sheet === sheet)?.label ?? '';

  return (
    <section
      data-aside-form=""
      aria-label={sheet === 'session' ? undefined : title}
      className="flex min-w-0 flex-col gap-tight"
    >
      <h3 className="text-heading text-foreground">{title}</h3>
      {sheet === 'task' ? (
        <Suspense fallback={<SkeletonText lines={3} label="Opening the task" />}>
          <LazyTeamTaskSheet
            workspaceId={workspaceId}
            thread={thread}
            messages={messages}
            words={words}
            onClose={onClose}
            onMade={({ task, isFormOver }) => {
              void useAppStore.getState().noteTeamTask({ workspaceId, channelId, threadTs, task });
              if (isFormOver) {
                onMade();
              }
            }}
            onShare={onShare}
          />
        </Suspense>
      ) : null}
      {sheet === 'session' ? (
        <LaunchSessionForm workspaceId={workspaceId} spec={spec} label={title} onClose={onClose} />
      ) : null}
      {sheet === 'link' ? (
        <div className="flex min-w-0 flex-wrap items-center justify-between gap-tight">
          <LinkToSessionPicker
            workspaceId={workspaceId}
            task={spec.externalTask}
            openEvent={OPEN_LINK_EVENT}
            label="Choose a session"
          />
          <Button variant="ghost" size="sm" onClick={onClose}>
            Cancel
          </Button>
        </div>
      ) : null}
    </section>
  );
};
