// @vitest-environment happy-dom

type Heard = (event: { readonly payload: unknown }) => void;

const heard = vi.hoisted(() => new Map<string, Set<Heard>>());

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', () => ({
  emit: async () => undefined,
  listen: async (name: string, hear: Heard) => {
    const all = heard.get(name) ?? new Set<Heard>();
    heard.set(name, all);
    all.add(hear);
    return () => all.delete(hear);
  },
}));
vi.mock('../../../../shared/lib/db', async () =>
  (await import('../../../../store/storyHarness')).sqliteDbLibModuleMock(),
);

import type { WorkspaceId } from '@goodboy/types';
import { nextWorkspaceId } from '@goodboy/types/testing';
import { cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  openStorySqlite,
  resetStoryStore,
  stubStoryInvoke,
  type StoryStore,
} from '../../../../store/storyHarness';
import { ADA, ME, channelOf, nowAt, reachOf, said } from '../../rows/testing/teamFixtures';
import type { TeamChannel } from '../../rows/teamSnapshot';
import { useTeamFeed } from './index';

let useAppStore: StoryStore;
let workspaceId: WorkspaceId;
let channel: TeamChannel;
let asked: Array<string>;
let watchAnswer: () => unknown;

const tell = ({ revision }: { readonly revision: number }): void => {
  heard
    .get('slack-changed')
    ?.forEach((hear) =>
      hear({ payload: { teamId: 'T1', userId: ME, channelId: channel.channelId, revision } }),
    );
};

const readOnce = (): TeamChannel =>
  channelOf({
    readAt: 1,
    messages: [said({ at: 0, by: ADA, text: `<@${ME}> can you look?` })],
  });

const listeners = (): number => heard.get('slack-changed')?.size ?? 0;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'], now: nowAt({ at: 600 }) });
  await resetStoryStore();
  await openStorySqlite();
  heard.clear();
  workspaceId = nextWorkspaceId();
  channel = readOnce();
  asked = [];
  watchAnswer = () => ({ teamId: 'T1', userId: ME });
  stubStoryInvoke({
    slack_reader_watch: (args: { readonly workspaceId: string | null }) => {
      asked.push(args.workspaceId === null ? 'none' : `watch after ${listeners()} listening`);
      return args.workspaceId === null ? null : watchAnswer();
    },
    slack_snapshot: () => ({
      teamId: 'T1',
      userId: ME,
      ...reachOf(),
      channels: [channel],
      threadFailures: [],
    }),
  });
});

afterEach(() => {
  cleanup();
  Reflect.deleteProperty(window, '__TAURI_INTERNALS__');
  vi.useRealTimers();
});

const feed = () => useAppStore.getState().teamFeeds[workspaceId];

describe('useTeamFeed', () => {
  it('listens before it asks, so no change is missed, and fills the page', async () => {
    renderHook(() => useTeamFeed({ workspaceId, slackKey: 'a' }));

    await waitFor(() => expect(feed()?.rows).toHaveLength(1));
    expect(asked).toEqual(['watch after 1 listening']);
  });

  it('reads one channel again when Slack moved', async () => {
    renderHook(() => useTeamFeed({ workspaceId, slackKey: 'a' }));
    await waitFor(() => expect(feed()).toBeDefined());

    channel = { ...channel, revision: 2, messages: [] };
    tell({ revision: 2 });

    await waitFor(() => expect(feed()?.rows).toEqual([]));
  });

  it('watches again when the followed channels change', async () => {
    const view = renderHook(({ slackKey }) => useTeamFeed({ workspaceId, slackKey }), {
      initialProps: { slackKey: 'a' },
    });
    await waitFor(() => expect(feed()).toBeDefined());

    view.rerender({ slackKey: 'b' });

    await waitFor(() => expect(asked).toHaveLength(3));
    expect(asked[1]).toBe('none');
    await waitFor(() => expect(listeners()).toBe(1));
  });

  it('watches again when somebody asks for a new look', async () => {
    renderHook(() => useTeamFeed({ workspaceId, slackKey: 'a' }));
    await waitFor(() => expect(feed()).toBeDefined());

    useAppStore.getState().lookAtTeamAgain({ workspaceId });

    await waitFor(() => expect(asked).toHaveLength(3));
  });

  it('tells the reader when the window shows no workspace', async () => {
    const view = renderHook(() => useTeamFeed({ workspaceId, slackKey: 'a' }));
    await waitFor(() => expect(feed()).toBeDefined());

    view.unmount();

    expect(asked.at(-1)).toBe('none');
    expect(listeners()).toBe(0);
  });

  it.each([
    { kind: 'auth', failure: 'key' },
    { kind: 'no_token', failure: 'key' },
    { kind: 'secret', failure: 'mac' },
    { kind: 'credential', failure: 'mac' },
    { kind: 'timeout', failure: 'away' },
  ])('says what went wrong for $kind and tries again when the window comes back', async (row) => {
    const warned = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    watchAnswer = () => Promise.reject({ kind: row.kind, message: 'no' });
    renderHook(() => useTeamFeed({ workspaceId, slackKey: 'a' }));
    await waitFor(() => expect(useAppStore.getState().teamFailures[workspaceId]).toBe(row.failure));
    expect(warned).toHaveBeenCalled();
    warned.mockRestore();

    watchAnswer = () => ({ teamId: 'T1', userId: ME });
    window.dispatchEvent(new Event('focus'));

    await waitFor(() => expect(feed()?.rows).toHaveLength(1));
    await waitFor(() => expect(useAppStore.getState().teamFailures).toEqual({}));
  });

  it('brings a Later back when the Mac wakes after its hour', async () => {
    renderHook(() => useTeamFeed({ workspaceId, slackKey: 'a' }));
    await waitFor(() => expect(feed()?.rows).toHaveLength(1));
    const row = feed()?.rows[0];
    if (row === undefined) {
      throw new Error('no row');
    }
    const until = Date.now() + 3_600_000;
    const { channelId, threadTs, lastTs } = row;
    await useAppStore
      .getState()
      .markTeamRow({ workspaceId, channelId, threadTs, lastTs, kind: 'later', until });
    expect(feed()?.rows[0]?.place).toBe('later');

    vi.setSystemTime(until + 60_000);
    window.dispatchEvent(new Event('focus'));

    await vi.waitFor(() => expect(feed()?.rows[0]).toMatchObject({ place: 'forYou', why: 'back' }));
  });

  it('hears a press of another window', async () => {
    Reflect.set(window, '__TAURI_INTERNALS__', {});
    renderHook(() => useTeamFeed({ workspaceId, slackKey: 'a' }));
    await waitFor(() => expect(feed()).toBeDefined());
    const loadTeamMarks = vi.fn(async () => undefined);
    useAppStore.setState({ loadTeamMarks });

    heard
      .get('goodboy:data-changed')
      ?.forEach((hear) => hear({ payload: { kind: 'team', origin: 'another window' } }));

    expect(loadTeamMarks).toHaveBeenCalledWith({ workspaceId });
  });
});
