import { describe, expect, it } from 'vitest';
import { useAppStore } from '../../index';
import { storageFolderBlockOf } from './storageFolderBlockOf';

const PATH = '/repos/ledger-core/node_modules';
const UNREADABLE = 'Could not check for running processes, so this folder was kept';

type StateParams = {
  readonly isPlatformSupported: boolean;
};

const getOf = ({ isPlatformSupported }: StateParams) => {
  useAppStore.setState({
    monitorSnapshot: { listeners: [], processes: [], takenAt: 1, isPlatformSupported },
    monitorError: null,
    refreshMonitorSnapshot: async () => undefined,
    terminalTabs: {},
  });
  return useAppStore.getState;
};

describe('storageFolderBlockOf', () => {
  it('keeps a folder nobody can vouch for when the system has no list of processes', async () => {
    const get = getOf({ isPlatformSupported: false });

    expect(await storageFolderBlockOf({ get, path: PATH, mountId: null })).toBe(UNREADABLE);
  });

  it('leaves a folder that is moved whole to the system that refuses to move it', async () => {
    const get = getOf({ isPlatformSupported: false });

    const block = await storageFolderBlockOf({
      get,
      path: PATH,
      mountId: null,
      isMovedWhole: true,
    });

    expect(block).toBeNull();
  });

  it('frees a folder no process runs in where the processes are listed', async () => {
    const get = getOf({ isPlatformSupported: true });

    expect(await storageFolderBlockOf({ get, path: PATH, mountId: null })).toBeNull();
  });
});
