import { describe, expect, it } from 'vitest';
import { useAppStore } from '../../index';
import { storageFolderBlockOf } from './storageFolderBlockOf';

const PATH = '/repos/ledger-core/node_modules';
const UNREADABLE = 'Could not check for running processes, so this folder was kept';

type StateParams = {
  readonly isPlatformSupported: boolean;
  readonly monitorError?: string;
};

const getOf = ({ isPlatformSupported, monitorError }: StateParams) => {
  useAppStore.setState({
    monitorSnapshot: { listeners: [], processes: [], takenAt: 1, isPlatformSupported },
    monitorError: monitorError ?? null,
    refreshMonitorSnapshot: async () => undefined,
    terminalTabs: {},
  });
  return useAppStore.getState;
};

describe('storageFolderBlockOf', () => {
  it('keeps a folder when the check of the processes fails', async () => {
    const get = getOf({ isPlatformSupported: true, monitorError: 'monitor_snapshot failed' });

    expect(await storageFolderBlockOf({ get, path: PATH, mountId: null })).toBe(UNREADABLE);
  });

  it('leaves the refusal to a system that has no list of processes', async () => {
    const get = getOf({ isPlatformSupported: false });

    expect(await storageFolderBlockOf({ get, path: PATH, mountId: null })).toBeNull();
  });

  it('frees a folder no process runs in where the processes are listed', async () => {
    const get = getOf({ isPlatformSupported: true });

    expect(await storageFolderBlockOf({ get, path: PATH, mountId: null })).toBeNull();
  });
});
