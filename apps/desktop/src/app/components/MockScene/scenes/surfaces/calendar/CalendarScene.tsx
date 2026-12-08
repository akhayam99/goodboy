import { useEffect, useState } from 'react';
import { brandId, type MeetingId } from '@goodboy/types';
import { useAppStore } from '../../../../../../store';
import type { MeetingTab } from '../../../../../../features/meetings/meetingTab';
import type { CalendarNotesTab } from '../../../../../../store/slices/drawer/state';
import { AppFrame } from '../../audit/AppFrame';
import { seedFrameChromeStubs } from '../../audit/frameSeed';
import { useSceneClicks } from '../../audit/useSceneClicks';
import { seedBoardScene, WORKSPACE_ID } from '../../BoardScene';
import { mockSceneIpc } from '../../mockSceneIpc';
import { meetingsSceneAnswerOf, SYNC_ID } from '../meetings/meetingsSceneSeed';
import {
  calendarSceneAnswerOf,
  installCalendarScene,
  type CalendarSceneVariant,
} from './calendarSceneSeed';
import { seedCalendarDock } from './seedCalendarDock';

type Props = {
  readonly variant: CalendarSceneVariant;
  readonly width?: number;
  readonly isDockOpen?: boolean;
  readonly meetingTab?: MeetingTab;
  readonly notesTab?: CalendarNotesTab;
};

const CLICK_MS = 300;

type Click = {
  readonly labels: ReadonlyArray<string>;
  readonly selector: string;
};

const CLICKS: Readonly<Record<CalendarSceneVariant, Click>> = {
  day: { labels: [], selector: 'button' },
  open: { labels: ['Northwind sync'], selector: '[data-week-block] button' },
  late: { labels: ['Cascadia launch call'], selector: '[data-week-block] button' },
  week: { labels: [], selector: 'button' },
  empty: { labels: [], selector: 'button' },
  busy: { labels: [], selector: 'button' },
  quiet: { labels: [], selector: 'button' },
};

export const CalendarScene = ({
  variant,
  width,
  isDockOpen = false,
  meetingTab,
  notesTab,
}: Props) => {
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    seedBoardScene();
    seedFrameChromeStubs();
    installCalendarScene({ variant });
    if (meetingTab !== undefined || notesTab !== undefined) {
      const meetings = meetingsSceneAnswerOf();
      const calendar = calendarSceneAnswerOf({ variant });
      mockSceneIpc((command, payload) => meetings(command, payload) ?? calendar(command, payload));
    }
    useAppStore.setState({ currentWorkspaceId: WORKSPACE_ID });
    if (isDockOpen) {
      seedCalendarDock();
    }
    useAppStore.getState().navigate({ studio: { kind: 'calendar' } });
    if (meetingTab !== undefined) {
      void useAppStore.getState().openMeetingDrawer({
        meetingId: brandId<MeetingId>({ value: SYNC_ID }),
        tab: meetingTab,
        fromEventId: null,
      });
    }
    if (notesTab !== undefined) {
      useAppStore
        .getState()
        .openDrawer({ kind: 'calendar-notes', sessionId: null, payload: { tab: notesTab } });
    }
    setIsReady(true);
  }, [variant, isDockOpen, meetingTab, notesTab]);

  useSceneClicks({
    isReady,
    labels: CLICKS[variant].labels,
    selector: CLICKS[variant].selector,
    match: 'contains',
    intervalMs: CLICK_MS,
  });

  if (!isReady) {
    return null;
  }

  return (
    <div
      className="flex h-screen overflow-hidden bg-background text-foreground"
      style={width === undefined ? undefined : { width }}
    >
      <AppFrame view="calendar" hasPane={isDockOpen} />
    </div>
  );
};
