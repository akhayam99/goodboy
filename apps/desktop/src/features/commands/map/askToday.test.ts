vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../../store/storyHarness')).dbModuleMock());
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../../store/storyHarness')).dbLibModuleMock(),
);

import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  brandId,
  type CalendarEvent,
  type CalendarSource,
  type CalendarSourceId,
} from '@goodboy/types';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  storySpies,
  stubStoryInvoke,
  voiceTestKit,
  type StoryStore,
} from '../../../store/storyHarness';
import { dayStartOf } from '../../calendar/dayStartOf';
import { noteEntryOf } from '../../capture/testing/noteEntryOf';
import type { Answer } from '../answer';
import type { AnyVoiceCommand } from '../voiceCommand';

const SOURCE = {
  id: brandId<CalendarSourceId>({ value: 'source-northwind' }),
  kind: 'ics',
  label: 'Northwind',
  host: null,
  createdAt: 1,
} satisfies CalendarSource;

const standup = (): CalendarEvent => {
  const start = dayStartOf({ at: Date.now() }) + 60_000;
  return {
    id: 'event-1',
    sourceId: SOURCE.id,
    calendarId: 'calendar-1',
    uid: 'uid-1',
    title: 'Harborline standup',
    start,
    end: start + 1_800_000,
    isAllDay: false,
    location: null,
    callLink: null,
    isCallLinkTrusted: false,
    attendees: [],
    status: 'confirmed',
    isBusyOnly: false,
  };
};

let store: StoryStore;
let commandMap: ReadonlyArray<AnyVoiceCommand>;

beforeAll(async () => {
  store = await importStore();
  commandMap = (await import('./commandMap')).COMMAND_MAP;
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  store.setState({ calendarDay: null, calendarSources: [SOURCE] });
});

const ask = async () => {
  const kit = voiceTestKit({ store, extra: commandMap });
  await store.getState().startPlan({
    utterance: 'what do I have today',
    ports: kit.ports,
    steps: [{ commandId: 'ask.today', args: {} }],
  });
  return store.getState().voicePlan?.steps[0];
};

const answerOf = (outcome: Answer | undefined): string => outcome?.headline ?? '';

describe('ask.today', () => {
  it('fetches today once when the calendar was never opened, then answers', async () => {
    stubStoryInvoke({
      calendar_list_events: { items: [standup()], failedSources: [] },
    });

    const step = await ask();

    expect(step?.outcome?.isOk === true ? answerOf(step.outcome.answer) : '').toContain(
      '1 event today',
    );
    expect(
      storySpies.tauriInvoke.mock.calls.filter(([name]) => name === 'calendar_list_events'),
    ).toHaveLength(1);
  });

  it('counts what is late and what is due today, and sends it to Notes', async () => {
    const today = dayStartOf({ at: Date.now() });
    stubStoryInvoke({ calendar_list_events: { items: [], failedSources: [] } });
    store.setState({
      captureEntries: [
        noteEntryOf({ id: 'late', text: 'Reply to Mara', dueAt: today - 60_000 }),
        noteEntryOf({ id: 'tomorrow', dueAt: dayStartOf({ at: today, dayOffset: 1 }) }),
        noteEntryOf({ id: 'no-hour' }),
      ],
    });

    const step = await ask();

    const answer = step?.outcome?.isOk === true ? step.outcome.answer : undefined;
    expect(answer?.items.map(({ label, target }) => ({ label, target }))).toEqual([
      { label: 'Reply to Mara', target: { kind: 'place', place: 'notes' } },
    ]);
  });

  it('fails with the reason and keeps the step open to retry when the fetch fails', async () => {
    stubStoryInvoke({
      calendar_list_events: () => {
        throw new Error('Calendar access is off');
      },
    });

    const step = await ask();

    expect(step?.status).toBe('failed');
    expect(step?.reason).toContain('Calendar access is off');
  });
});
