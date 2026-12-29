// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest';
import { brandId, type WorkspaceId } from '@goodboy/types';
import { storySpies } from '../../store/storyHarness';
import { teamReader } from './teamReader';

type Heard = {
  readonly payload: unknown;
};

const CHANGED = { teamId: 'T1', userId: 'U1', channelId: 'C1', revision: 7 };

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', () => ({
  listen: async (name: string, hear: (heard: Heard) => void) => {
    if (name === 'slack-changed') {
      hear({ payload: CHANGED });
    }
    return () => undefined;
  },
}));

const workspaceId = brandId<WorkspaceId>({ value: 'w1' });

afterEach(() => {
  storySpies.tauriInvoke.mockReset();
});

describe('teamReader', () => {
  it('says which workspace the window shows, and when it shows none', async () => {
    storySpies.tauriInvoke.mockResolvedValue({ teamId: 'T1', userId: 'U1' });

    expect(await teamReader.watch({ workspaceId })).toEqual({ teamId: 'T1', userId: 'U1' });
    await teamReader.watch({ workspaceId: null });

    expect(storySpies.tauriInvoke.mock.calls).toEqual([
      ['slack_reader_watch', { workspaceId }],
      ['slack_reader_watch', { workspaceId: null }],
    ]);
  });

  it('asks for one channel and names the thread on screen', async () => {
    storySpies.tauriInvoke.mockResolvedValue(null);

    await teamReader.snapshot({ workspaceId, channelId: 'C1' });
    await teamReader.openThread({ workspaceId, channelId: 'C1', threadTs: '1700000000.000100' });

    expect(storySpies.tauriInvoke.mock.calls).toEqual([
      ['slack_snapshot', { workspaceId, channelId: 'C1' }],
      ['slack_reader_open_thread', { workspaceId, channelId: 'C1', threadTs: '1700000000.000100' }],
    ]);
  });

  it('hands over what changed', async () => {
    const onChanged = vi.fn();

    await teamReader.onChanged({ onChanged });

    expect(onChanged).toHaveBeenCalledWith(CHANGED);
  });
});
