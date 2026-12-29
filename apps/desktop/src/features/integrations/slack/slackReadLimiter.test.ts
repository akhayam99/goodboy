// @vitest-environment happy-dom

import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { brandId, type WorkspaceId } from '@goodboy/types';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  stubStoryInvoke,
  type StoryStore,
} from '../../../store/storyHarness';
import { aSlackBinding } from './testing/aSlackBinding';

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

const HARBORLINE = brandId<WorkspaceId>({ value: 'ws-harborline' });
const CHANNELS = Array.from({ length: 50 }, (_, index) => ({
  id: `C${index}`,
  name: `channel-${index}`,
  isMember: true,
  kind: 'public',
  topic: null,
  memberCount: 3,
}));

let useAppStore: StoryStore;
let useSlackThreads: typeof import('./SlackStudio/useSlackThreads').useSlackThreads;
let client: typeof import('./client');

beforeAll(async () => {
  useAppStore = await importStore();
  ({ useSlackThreads } = await import('./SlackStudio/useSlackThreads'));
  client = await import('./client');
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
});

afterEach(cleanup);

type Seen = {
  running: number;
  most: number;
  started: Array<string>;
};

type WatchParams = {
  readonly answer: unknown;
  readonly until?: Promise<void>;
};

const createWatch = () => {
  const seen: Seen = { running: 0, most: 0, started: [] };
  const read = ({ answer, until = Promise.resolve() }: WatchParams) => {
    return async (args: { readonly channelId?: string }) => {
      seen.running += 1;
      seen.most = Math.max(seen.most, seen.running);
      seen.started.push(args.channelId ?? 'list');
      await until;
      seen.running -= 1;
      if (answer instanceof Error) {
        throw answer;
      }
      return answer;
    };
  };
  return { seen, read };
};

describe('the reads of Slack', () => {
  it('never run more than two together, with fifty channels and the inbox mounted four times', async () => {
    const { seen, read } = createWatch();
    stubStoryInvoke({
      slack_list_channels: read({ answer: CHANNELS }),
      slack_list_users: read({ answer: [] }),
      slack_list_thread_heads: read({ answer: [] }),
    });
    useAppStore.setState({
      slackChannels: {},
      slackUsers: {},
      slackThreadHeads: {},
      workspaceIntegrations: {
        [HARBORLINE]: [
          aSlackBinding({ workspaceId: HARBORLINE, config: { followedChannels: CHANNELS } }),
        ],
      },
    });

    await act(async () => {
      for (let mount = 0; mount < 4; mount += 1) {
        renderHook(() => useSlackThreads({ workspaceId: HARBORLINE, isEnabled: true }));
      }
    });
    await waitFor(() => expect(new Set(seen.started).size).toBe(CHANNELS.length + 1));
    await waitFor(() => expect(seen.running).toBe(0));

    expect(seen.most).toBe(2);
    expect(seen.started).toHaveLength(CHANNELS.length + 2);
  });

  it('lets the thread on screen pass before the channels that wait', async () => {
    const { seen, read } = createWatch();
    stubStoryInvoke({
      slack_list_thread_heads: read({ answer: [] }),
      slack_get_thread: read({ answer: [] }),
    });
    const heads = ['C1', 'C2', 'C3', 'C4'].map((channelId) =>
      client.slackListThreadHeads({ workspaceId: HARBORLINE, channelId }),
    );
    const thread = client.slackGetThread({
      workspaceId: HARBORLINE,
      channelId: 'C-open',
      threadTs: '1.1',
    });

    await Promise.all([...heads, thread]);

    expect(seen.started).toEqual(['C1', 'C2', 'C-open', 'C3', 'C4']);
  });

  it('gives its place back when a read fails', async () => {
    const { seen, read } = createWatch();
    stubStoryInvoke({ slack_list_thread_heads: read({ answer: new Error('http') }) });

    const results = await Promise.allSettled(
      ['C1', 'C2', 'C3', 'C4', 'C5'].map((channelId) =>
        client.slackListThreadHeads({ workspaceId: HARBORLINE, channelId }),
      ),
    );

    expect(results.map(({ status }) => status)).toEqual(Array(5).fill('rejected'));
    expect(seen.started).toHaveLength(5);
    expect(seen.running).toBe(0);
  });

  it('reads a channel again after a reply went out, even with an older read on its way', async () => {
    const { seen, read } = createWatch();
    let finish: () => void = () => undefined;
    const until = new Promise<void>((resolve) => {
      finish = resolve;
    });
    stubStoryInvoke({
      slack_list_thread_heads: read({ answer: [], until }),
      slack_post_reply: () => ({ ts: '1.2', text: 'Done.' }),
    });
    const place = { workspaceId: HARBORLINE, channelId: 'C1' };

    const older = client.slackListThreadHeads(place);
    await client.slackPostReply({ ...place, threadTs: '1.1', text: 'Done.' });
    const newer = client.slackListThreadHeads(place);
    finish();
    await Promise.all([older, newer]);

    expect(seen.started).toEqual(['C1', 'C1']);
  });
});
