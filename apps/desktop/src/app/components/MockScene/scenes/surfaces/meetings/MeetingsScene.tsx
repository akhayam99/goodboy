import { useEffect, useState } from 'react';
import { brandId, type MeetingId } from '@goodboy/types';
import { MeetingsStudio } from '../../../../../../features/meetings/components/MeetingsStudio';
import { useAppStore } from '../../../../../../store';
import { useSceneClicks } from '../../audit/useSceneClicks';
import { seedBoardScene } from '../../BoardScene';
import { StudioFrame as AppStudioFrame } from '../../../../StudioFrame';
import { StudioFrame as ShellStudioFrame } from '../../StudioFrame';
import { installMeetingsScene, SYNC_ID } from './meetingsSceneSeed';

export type MeetingsSceneVariant = 'list' | 'notes' | 'transcript' | 'report';

type Props = {
  readonly variant: MeetingsSceneVariant;
};

const NOOP = () => undefined;

const CLICK_MS = 300;

const TAB_LABELS: Readonly<Record<MeetingsSceneVariant, ReadonlyArray<string>>> = {
  list: [],
  notes: [],
  transcript: ['Transcript'],
  report: ['Report'],
};

export const MeetingsScene = ({ variant }: Props) => {
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    installMeetingsScene();
    seedBoardScene();
    setIsReady(true);
    if (variant === 'list') {
      useAppStore.getState().showMeetingList();
      return;
    }
    void useAppStore.getState().viewMeeting({ meetingId: brandId<MeetingId>({ value: SYNC_ID }) });
  }, [variant]);

  useSceneClicks({
    isReady,
    labels: TAB_LABELS[variant],
    selector: '[role="tab"]',
    match: 'prefix',
    intervalMs: CLICK_MS,
  });

  if (!isReady) {
    return null;
  }
  return (
    <ShellStudioFrame
      target={{ place: null, tool: null }}
      columnPlace="calendarMeeting"
      main={
        <AppStudioFrame kind="calendarMeeting" onClose={NOOP}>
          <MeetingsStudio onClose={NOOP} />
        </AppStudioFrame>
      }
    />
  );
};
