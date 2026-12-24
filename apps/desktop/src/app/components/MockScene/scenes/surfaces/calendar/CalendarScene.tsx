import { useEffect, useState } from 'react';
import { brandId, type MeetingId } from '@goodboy/types';
import { useAppStore } from '../../../../../../store';
import type { CalendarNotesTab } from '../../../../../../store/slices/drawer/state';
import { AppFrame } from '../../audit/AppFrame';
import { seedFrameChromeStubs } from '../../audit/frameSeed';
import { useSceneClicks } from '../../audit/useSceneClicks';
import { useSceneFocus } from '../../audit/useSceneFocus';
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
  readonly isMeetingOpen?: boolean;
  readonly meetingTab?: MeetingSceneTab;
  readonly isReportFailed?: boolean;
  readonly isLinePointed?: boolean;
  readonly notesTab?: CalendarNotesTab;
};

const CLICK_MS = 300;
const POINTED_LINE = '[data-meeting-transcript] button[aria-label="Remove line"]';

export type MeetingSceneTab = 'report' | 'notes' | 'transcript';

const MEETING_TAB_LABELS = {
  report: [],
  notes: ['Notes'],
  transcript: ['Transcript'],
} as const satisfies Record<MeetingSceneTab, ReadonlyArray<string>>;

const FAILED_REPORT_CLICKS: ReadonlyArray<string> = ['Write again', 'Write report'];
const NO_CLICKS: ReadonlyArray<string> = [];

type Click = {
  readonly labels: ReadonlyArray<string>;
  readonly selector: string;
};

const CLICKS: Readonly<Record<CalendarSceneVariant, Click>> = {
  day: { labels: [], selector: 'button' },
  live: { labels: [], selector: 'button' },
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
  isMeetingOpen = false,
  meetingTab = 'report',
  isReportFailed = false,
  isLinePointed = false,
  notesTab,
}: Props) => {
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    seedBoardScene();
    seedFrameChromeStubs();
    installCalendarScene({ variant });
    if (isMeetingOpen || notesTab !== undefined) {
      const meetings = meetingsSceneAnswerOf();
      const calendar = calendarSceneAnswerOf({ variant });
      mockSceneIpc((command, payload) => meetings(command, payload) ?? calendar(command, payload));
    }
    useAppStore.setState({ currentWorkspaceId: WORKSPACE_ID });
    if (isDockOpen) {
      seedCalendarDock();
    }
    useAppStore.getState().navigate({ studio: { kind: 'calendar' } });
    if (isMeetingOpen) {
      void useAppStore.getState().openMeetingDrawer({
        meetingId: brandId<MeetingId>({ value: SYNC_ID }),
        fromEventId: null,
      });
    }
    if (notesTab !== undefined) {
      useAppStore
        .getState()
        .openDrawer({ kind: 'calendar-notes', sessionId: null, payload: { tab: notesTab } });
    }
    setIsReady(true);
  }, [variant, isDockOpen, isMeetingOpen, notesTab]);

  useSceneClicks({
    isReady,
    labels: CLICKS[variant].labels,
    selector: CLICKS[variant].selector,
    match: 'contains',
    intervalMs: CLICK_MS,
  });

  useSceneClicks({
    isReady: isReady && isMeetingOpen,
    labels: MEETING_TAB_LABELS[meetingTab],
    selector: '[role="tab"]',
    match: 'prefix',
    intervalMs: CLICK_MS,
  });

  useSceneClicks({
    isReady: isReady && isMeetingOpen,
    labels: isReportFailed ? FAILED_REPORT_CLICKS : NO_CLICKS,
    selector: 'button',
    match: 'prefix',
    intervalMs: CLICK_MS,
  });

  useSceneFocus({
    isReady: isReady && isMeetingOpen,
    selector: isLinePointed ? POINTED_LINE : null,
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
