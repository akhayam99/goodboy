import { useEffect, useState } from 'react';
import {
  brandId,
  type CalendarAccessState,
  type CalendarInfo,
  type CalendarSourceId,
} from '@goodboy/types';
import { CalendarStudio } from '../../../../../../features/calendar/components/CalendarStudio';
import { useAppStore } from '../../../../../../store';
import { payloadString } from '../../audit/ipcPayload';
import { useSceneClicks } from '../../audit/useSceneClicks';
import { seedBoardScene, WORKSPACE_ID } from '../../BoardScene';
import { mockSceneIpc } from '../../mockSceneIpc';
import { PageSheet } from '../../PageSheet';

const NOOP = () => undefined;
const CLICK_MS = 600;
const MAC_SOURCE_ID = brandId<CalendarSourceId>({ value: 'scene-this-mac' });

type CalendarSeed = {
  readonly id: string;
  readonly title: string;
  readonly account: string;
};

const CALENDARS: ReadonlyArray<CalendarSeed> = [
  { id: 'work', title: 'Work', account: 'platform@harborline.dev' },
  { id: 'personal', title: 'Personal', account: 'iCloud' },
  { id: 'focus', title: 'Focus', account: 'platform@harborline.dev' },
  { id: 'holidays', title: 'Holidays', account: 'iCloud' },
];

const SOURCE_ROW = {
  id: MAC_SOURCE_ID,
  kind: 'eventkit',
  label: 'Calendars on this Mac',
  host: null,
  created_at: 0,
};

const ROLE_ROWS = [
  { source_id: MAC_SOURCE_ID, calendar_id: 'personal', role: 'busy' },
  { source_id: MAC_SOURCE_ID, calendar_id: 'holidays', role: 'hide' },
];

type SeedParams = {
  readonly access: CalendarAccessState;
  readonly isConnected: boolean;
};

const seedCalendar = ({ access, isConnected }: SeedParams): void => {
  seedBoardScene();
  mockSceneIpc((command, payload) => {
    if (command === 'calendar_access_state' || command === 'calendar_request_access') {
      return access;
    }
    if (command === 'calendar_list_calendars') {
      return {
        items: CALENDARS.map((calendar): CalendarInfo => ({
          ...calendar,
          sourceId: MAC_SOURCE_ID,
        })),
        failedSources: [],
      };
    }
    if (command === 'calendar_list_events') {
      return { items: [], failedSources: [] };
    }
    if (command !== 'db_select' || !isConnected) {
      return undefined;
    }
    const sql = payloadString({ payload, key: 'sql' }) ?? '';
    if (sql.includes('FROM calendar_sources')) {
      return [SOURCE_ROW];
    }
    if (sql.includes('FROM calendar_roles')) {
      return ROLE_ROWS;
    }
    return undefined;
  });
  useAppStore.getState().openStudio({ studio: { kind: 'calendar' } });
};

type Props = {
  readonly access: CalendarAccessState;
  readonly isConnected: boolean;
  readonly labels: ReadonlyArray<string>;
};

const NO_CLICKS: ReadonlyArray<string> = [];
const OPEN_LINK_FORM: ReadonlyArray<string> = ['Add a calendar link'];
const OPEN_CALENDARS: ReadonlyArray<string> = ['Calendars'];

const CalendarConnectPage = ({ access, isConnected, labels }: Props) => {
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    seedCalendar({ access, isConnected });
    setIsReady(true);
  }, [access, isConnected]);

  useSceneClicks({
    isReady,
    labels,
    selector: 'button',
    match: 'contains',
    intervalMs: CLICK_MS,
  });

  if (!isReady) {
    return null;
  }
  return (
    <main className="flex h-screen overflow-hidden bg-background text-foreground">
      <PageSheet>
        <CalendarStudio workspaceId={WORKSPACE_ID} onClose={NOOP} />
      </PageSheet>
    </main>
  );
};

export const CALENDAR_CONNECT_SCENES = {
  'calendar-connect-pick': () => (
    <CalendarConnectPage access="granted" isConnected={false} labels={NO_CLICKS} />
  ),
  'calendar-connect-denied': () => (
    <CalendarConnectPage access="denied" isConnected={false} labels={NO_CLICKS} />
  ),
  'calendar-connect-link': () => (
    <CalendarConnectPage access="granted" isConnected={false} labels={OPEN_LINK_FORM} />
  ),
  'calendar-connect-done': () => (
    <CalendarConnectPage access="granted" isConnected labels={OPEN_CALENDARS} />
  ),
};
