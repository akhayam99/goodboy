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
import { brandId, type ReminderEntry, type ReminderId } from '@goodboy/types';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  northwindFixture,
  resetStoryStore,
  type StoryStore,
} from '../../../store/storyHarness';
import { voiceScreenOf } from '../../voice/voiceScreenOf';
import { resolveSpokenArgs } from './resolveSpokenArgs';

let store: StoryStore;
let fx: ReturnType<typeof northwindFixture>;

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  fx = northwindFixture();
});

type EntryParams = {
  readonly id: string;
  readonly text: string;
};

const entryOf = ({ id, text }: EntryParams): ReminderEntry => ({
  id: brandId<ReminderId>({ value: id }),
  workspaceId: fx.workspace.id,
  kind: 'reminder',
  text,
  body: '',
  trigger: 'time',
  dueAt: 1,
  offsetMs: null,
  target: null,
  meetingId: null,
  repoPath: null,
  snoozedUntil: null,
  doneAt: null,
  repeatRule: null,
  createdAt: 1,
});

const askThis = () =>
  resolveSpokenArgs({
    schema: { reminder: { kind: 'reminder' } },
    raw: { reminder: { spoken: 'this' } },
    picked: {},
    outcomes: [],
    screen: { sessionId: null },
    risk: 'read',
    state: store.getState(),
  });

describe('this reminder', () => {
  it('resolves to the only open reminder', async () => {
    store.setState({
      ...fx.state,
      captureEntries: [entryOf({ id: 'r1', text: 'Check Harborline' })],
    });

    expect(await askThis()).toEqual({ kind: 'resolved', args: { reminder: 'r1' } });
  });

  it('does not guess when two reminders are open', async () => {
    store.setState({
      ...fx.state,
      captureEntries: [
        entryOf({ id: 'r1', text: 'Check Harborline' }),
        entryOf({ id: 'r2', text: 'Call Acme' }),
      ],
    });

    expect((await askThis()).kind).not.toBe('resolved');
  });

  it('names the open reminders on the screen block', () => {
    store.setState({
      ...fx.state,
      captureEntries: [entryOf({ id: 'r1', text: 'Check Harborline' })],
    });

    expect(voiceScreenOf({ state: store.getState(), sessionId: null }).titles).toContain(
      'Reminder: Check Harborline',
    );
  });
});
