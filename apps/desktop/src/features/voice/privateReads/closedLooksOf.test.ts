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

import { voiceSystemPromptOf, voiceToolsOf } from '@goodboy/core/voice';
import type { WorkspaceId } from '@goodboy/types';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  northwindFixture,
  resetStoryStore,
  type StoryStore,
} from '../../../store/storyHarness';
import { slackFeedStateOf } from '../../team/look/testing/slackFeedStateOf';
import { closedLooksOf } from './closedLooksOf';
import type { PrivateReadId } from './privateReadTypes';

type PromptParams = {
  readonly openReads?: ReadonlyArray<PrivateReadId>;
};

let store: StoryStore;
let workspaceId: WorkspaceId;

const closed = ({ openReads = [] }: PromptParams = {}) =>
  closedLooksOf({ state: store.getState(), workspaceId, openReads: new Set(openReads) });
const promptOf = (params: PromptParams = {}): string =>
  voiceSystemPromptOf({ tools: voiceToolsOf({ doTools: [], closedLooks: closed(params) }) });
const threadLinesOf = (prompt: string): ReadonlyArray<string> =>
  prompt.split('\n').filter((line) => line.startsWith('- look.thread'));

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  const fx = northwindFixture();
  workspaceId = fx.workspace.id;
  store.setState({ ...fx.state, ...slackFeedStateOf({ workspaceId, channels: [] }) });
});

describe('the looks that cannot read now', () => {
  it('are one short line that says the switch is off', () => {
    expect(threadLinesOf(promptOf())).toEqual([
      '- look.threads() Their Slack threads. Off: call it, the app asks for a yes.',
    ]);
  });

  it('are listed whole once the switch is on', () => {
    const lines = threadLinesOf(promptOf({ openReads: ['threads'] }));

    expect(lines).toHaveLength(2);
    expect(lines.join(' ')).toContain('look.thread(thread: thread object)');
    expect(lines.join(' ')).not.toContain('Off:');
  });

  it('say not connected without Slack, also with the switch on', () => {
    store.setState({ workspaceIntegrations: { [workspaceId]: [] } });

    expect(threadLinesOf(promptOf({ openReads: ['threads'] }))).toEqual([
      '- look.threads() Their Slack threads. Not connected: call it for why.',
    ]);
  });

  it('are not called disconnected before the connections are read', () => {
    store.setState({ workspaceIntegrations: {} });

    expect(promptOf({ openReads: ['threads'] })).not.toContain('Not connected');
  });

  it('leave the rule about handed over work in the prompt', () => {
    expect(promptOf()).toContain('Work is handed over: ');
  });
});
