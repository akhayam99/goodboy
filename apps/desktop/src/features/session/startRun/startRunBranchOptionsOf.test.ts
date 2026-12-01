import { describe, expect, it } from 'vitest';
import { aProject, nextSessionId } from '@goodboy/types/testing';
import { aMountView } from '../testing/aMountView';
import { startRunBranchOptionsOf } from './startRunBranchOptionsOf';

const SESSION = nextSessionId();
const LEDGER = aProject({ name: 'ledger-core' });
const NOTIFY = aProject({ name: 'notify-relay' });

type Params = {
  readonly key: string;
  readonly branch: string;
  readonly isAttached?: boolean;
};

const mountOf = ({ key, branch, isAttached = true }: Params) =>
  aMountView({
    key,
    sessionId: SESSION,
    projectId: key.startsWith('notify') ? NOTIFY.id : LEDGER.id,
    projectName: key.startsWith('notify') ? 'notify-relay' : 'ledger-core',
    branch,
    isAttached,
  });

describe('startRunBranchOptionsOf', () => {
  it('offers nothing when the session has no branch and none was picked', () => {
    expect(startRunBranchOptionsOf({ mounts: [], picked: null })).toBeNull();
  });

  it('shows the one branch of the session as the only choice', () => {
    const replay = mountOf({ key: 'replay', branch: 'feat/replay' });
    const choice = startRunBranchOptionsOf({ mounts: [replay], picked: null });

    expect(choice?.options.map((option) => option.label)).toEqual(['feat/replay']);
    expect(choice?.value).toBe(replay.id);
    expect(choice?.label).toBe('feat/replay');
  });

  it('starts on any branch when the session has two', () => {
    const choice = startRunBranchOptionsOf({
      mounts: [
        mountOf({ key: 'replay', branch: 'feat/replay' }),
        mountOf({ key: 'notify-dedupe', branch: 'feat/retry-dedupe' }),
      ],
      picked: null,
    });

    expect(choice?.options.map((option) => option.label)).toEqual([
      'Any branch',
      'feat/replay',
      'feat/retry-dedupe',
    ]);
    expect(choice?.value).toBe(choice?.anyValue);
    expect(choice?.label).toBe('Any branch');
  });

  it('tells two projects apart when both are on main', () => {
    const ledger = mountOf({ key: 'ledger-main', branch: 'main' });
    const notify = mountOf({ key: 'notify-main', branch: 'main' });
    const choice = startRunBranchOptionsOf({ mounts: [ledger, notify], picked: notify.id });

    expect(choice?.options.map((option) => option.value)).toEqual(['', ledger.id, notify.id]);
    expect(choice?.options.map((option) => option.label)).toEqual([
      'Any branch',
      'ledger-core: main',
      'notify-relay: main',
    ]);
    expect(choice?.value).toBe(notify.id);
    expect(choice?.label).toBe('notify-relay: main');
  });

  it('leaves out a folder mount with no branch name and a detached mount', () => {
    const replay = mountOf({ key: 'replay', branch: 'feat/replay' });
    const folder = mountOf({ key: 'folder', branch: '' });
    const detached = mountOf({ key: 'notify-old', branch: 'feat/old', isAttached: false });

    expect(startRunBranchOptionsOf({ mounts: [folder], picked: null })).toBeNull();

    const choice = startRunBranchOptionsOf({ mounts: [folder, replay, detached], picked: null });

    expect(choice?.options.map((option) => option.label)).toEqual(['feat/replay']);
    expect(choice?.value).toBe(replay.id);
  });

  it('keeps a picked mount the list no longer holds, named as gone', () => {
    const gone = mountOf({ key: 'gone', branch: 'feat/export-batch' });
    const choice = startRunBranchOptionsOf({ mounts: [], picked: gone.id });

    expect(choice?.value).toBe(gone.id);
    expect(choice?.label).toBe('Branch no longer in this session');
  });
});
