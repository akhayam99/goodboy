// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../../shared/lib/db', async () =>
  (await import('../../../../store/storyHarness')).sqliteDbLibModuleMock(),
);

import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { insertWorkspace, setSetting } from '@goodboy/db';
import type { SlackIntegrationConfig } from '@goodboy/types';
import { nextWorkspaceId } from '@goodboy/types/testing';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '../../../../shared/components/Toast';
import {
  STORE_IMPORT_TIMEOUT_MS,
  buildStoryWorkspace,
  emptyOverrides,
  importStore,
  openStorySqlite,
  resetStoryStore,
  rowsOf,
  storySqlite,
  stubStoryInvoke,
  type StoryStore,
} from '../../../../store/storyHarness';
import { teamFeedOf } from '../../../../store/slices/team/teamFeedOf';
import { ME, channelOf, nowAt, reachOf, said } from '../../../team/rows/testing/teamFixtures';
import { teamWayKeyOf } from '../../../team/way/teamWayKeyOf';
import { teamWayOf } from '../../../team/way/teamWayOf';
import { teamWayValueOf } from '../../../team/way/teamWayValueOf';
import { aSlackBinding } from '../testing/aSlackBinding';
import { SlackWay } from './SlackWay';

type DrawParams = {
  readonly count?: number;
  readonly hasFeed?: boolean;
  readonly config?: Partial<SlackIntegrationConfig>;
};

const WAIT = { timeout: 10_000 };
const KEY = teamWayKeyOf({ person: { teamId: 'T1', userId: ME } });
const OLD = 'Short, lower case.';
const NEW = 'Long, with a greeting.';

let useAppStore: StoryStore;
let workspaceId = nextWorkspaceId();

const store = () => useAppStore.getState();
const save = (text: string) => store().saveSetting(KEY, teamWayValueOf({ text }));
const kept = async () => teamWayOf({ raw: await store().loadSetting(KEY) })?.text ?? null;
const holds = (text: string | null) => waitFor(async () => expect(await kept()).toBe(text), WAIT);
const field = () => screen.findByRole('textbox', { name: 'How you write' }, WAIT);
const press = async (name: string) =>
  fireEvent.click(await screen.findByRole('button', { name }, WAIT));

const draw = ({ count = 20, hasFeed = true, config }: DrawParams = {}) => {
  const slack = aSlackBinding({
    workspaceId,
    config: {
      teamId: 'T1',
      userId: ME,
      followedChannels: [{ id: 'C1', name: 'payments-api' }],
      ...config,
    },
  });
  const messages = Array.from({ length: count }, (_, at) =>
    said({ at, by: ME, text: `ok, guardo io ${at}` }),
  );
  const feed = teamFeedOf({
    workspaceId,
    person: { source: 'slack', teamId: 'T1', userId: ME },
    reach: reachOf(),
    channels: [channelOf({ messages })],
    threadFailures: [],
    kept: { marks: [], channelReads: [], agentWrites: [] },
    now: nowAt({ at: 1_000 }),
    previous: null,
  });
  useAppStore.setState({
    workspaceIntegrations: { [workspaceId]: [slack] },
    teamFeeds: hasFeed ? { [workspaceId]: feed } : {},
  });
  return render(
    <ToastProvider>
      <SlackWay workspaceId={workspaceId} slack={slack} />
    </ToastProvider>,
  );
};

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  const db = await openStorySqlite();
  workspaceId = nextWorkspaceId();
  await insertWorkspace({ db, workspace: buildStoryWorkspace({ id: workspaceId }) });
  useAppStore.setState({
    settings: {},
    providers: [
      {
        id: 'anthropic',
        label: 'Claude',
        binary: 'claude',
        connection: 'connected',
        error: null,
        version: null,
        identity: null,
        docsUrl: 'https://harborline.example/docs',
        capabilities: { models: [] },
      },
    ],
    workspaceOverrides: {
      [workspaceId]: { ...emptyOverrides, providerPool: [{ id: 'anthropic', state: 'on' }] },
    },
  });
  stubStoryInvoke({
    summarize_cancel: () => undefined,
    summarize_session: () => ({
      stdout: JSON.stringify({
        type: 'result',
        subtype: 'success',
        result: JSON.stringify({ way: NEW }),
      }),
      stderr: '',
      exitCode: 0,
    }),
  });
});

afterEach(cleanup);

describe('SlackWay with useTeamWay: how you write, on the Slack account', () => {
  it('learns on a press and shows what it learned', async () => {
    draw();
    await screen.findByText(
      'Claude can learn how you write from 20 of your public messages',
      undefined,
      WAIT,
    );
    await press('Write like me');

    await waitFor(async () => expect(await field()).toHaveProperty('value', NEW), WAIT);
    expect(await kept()).toBe(NEW);
  });

  it('keeps an edit when the field is left', async () => {
    await save(OLD);
    draw();
    fireEvent.change(await field(), { target: { value: 'My own words.' } });
    fireEvent.blur(await field());

    await holds('My own words.');
  });

  it('keeps an edit when I leave the page with a key and the field never lost the focus', async () => {
    await save(OLD);
    const { unmount } = draw();
    fireEvent.change(await field(), { target: { value: 'My own words.' } });
    unmount();

    await holds('My own words.');
  });

  it('writes nothing when I leave the page without an edit', async () => {
    await save(OLD);
    const { unmount } = draw();
    await field();
    await setSetting(storySqlite(), KEY, teamWayValueOf({ text: NEW }));
    unmount();
    await act(async () => {
      await store().loadSetting('other');
    });

    expect(await kept()).toBe(NEW);
  });

  it('shows a secret I typed as it is kept, covered', async () => {
    await save(OLD);
    draw();
    fireEvent.change(await field(), { target: { value: 'Short.\npassword: hunter2000' } });
    fireEvent.blur(await field());

    await waitFor(async () => expect(await kept()).toContain('Short.'), WAIT);
    expect((await field()).textContent).not.toContain('hunter2000');
    expect(await kept()).not.toContain('hunter2000');
  });

  it('tries again to keep an edit that could not be saved', async () => {
    await save(OLD);
    draw();
    const { saveSetting } = store();
    useAppStore.setState({ saveSetting: async () => Promise.reject(new Error('disk is full')) });
    fireEvent.change(await field(), { target: { value: 'My own words.' } });
    fireEvent.blur(await field());
    await screen.findByText('disk is full', undefined, WAIT);
    expect(await kept()).toBe(OLD);

    useAppStore.setState({ saveSetting });
    fireEvent.blur(await field());
    await holds('My own words.');
  });

  it('does not show a note that another window deleted', async () => {
    await save(OLD);
    await storySqlite().execute('DELETE FROM settings WHERE key = ?', [KEY]);
    draw();

    await screen.findByRole('button', { name: 'Write like me' }, WAIT);
    expect(screen.queryByRole('textbox', { name: 'How you write' })).toBeNull();
    await press('Write like me');
    await waitFor(async () => expect(await field()).toHaveProperty('value', NEW), WAIT);
  });

  it('counts and learns nothing while Team still holds the person of the old key', async () => {
    await save(OLD);
    draw({ config: { userId: 'U-OTHER' } });

    await screen.findByText('Your channels are still being read.', undefined, WAIT);
    expect(screen.queryByRole('textbox', { name: 'How you write' })).toBeNull();
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('names what to connect when no provider can read', async () => {
    useAppStore.setState({ providers: [] });
    draw();

    await screen.findByText(
      'Needs Claude, Copilot or OpenCode, connected and not at its limit',
      undefined,
      WAIT,
    );
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('gives my edited words back with Undo after Learn again', async () => {
    await save(OLD);
    draw();
    fireEvent.change(await field(), { target: { value: 'My own words.' } });
    fireEvent.blur(await field());
    await press('Learn again');
    await holds(NEW);

    await press('Undo');
    await holds('My own words.');
  });

  it('deletes every word from the database, and Undo brings them back', async () => {
    await save(OLD);
    draw();
    await press('Delete');
    await holds('');

    expect(JSON.stringify(await rowsOf({ sql: 'SELECT * FROM settings' }))).not.toContain(OLD);
    expect(JSON.stringify(store().settings)).not.toContain(OLD);
    expect(screen.queryByRole('textbox', { name: 'How you write' })).toBeNull();
    await press('Undo');
    await holds(OLD);
  });

  it('says how many messages are missing, and has nothing to press', async () => {
    draw({ count: 3 });

    await screen.findByText(
      'Needs 15 messages of yours in the public channels you follow. Found 3.',
      undefined,
      WAIT,
    );
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('shows the note of the account before Team has read a channel', async () => {
    await save(OLD);
    draw({ hasFeed: false });

    expect(await field()).toHaveProperty('value', OLD);
    expect(screen.queryByRole('button', { name: 'Learn again' })).toBeNull();
  });

  it('draws nothing for an old account that does not say who I am yet', async () => {
    const { container } = draw({ hasFeed: false, config: { userId: '' } });

    await act(async () => {
      await store().loadSetting(KEY);
    });
    expect(container.textContent).toBe('');
  });
});
