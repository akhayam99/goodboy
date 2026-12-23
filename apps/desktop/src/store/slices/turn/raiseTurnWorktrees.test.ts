import { afterEach, describe, expect, it, vi } from 'vitest';
import type { SessionId } from '@goodboy/types';
import { subscribeWorktreeFiles } from '../../../shared/lib/worktreeFiles/subscribeWorktreeFiles';
import { raiseTurnWorktrees } from './raiseTurnWorktrees';

const SESSION = 'session-1' as SessionId;

const stops: Array<() => void> = [];

const watch = (worktreePath: string) => {
  const listener = vi.fn();
  stops.push(subscribeWorktreeFiles({ worktreePath, listener }));
  return listener;
};

afterEach(() => {
  stops.splice(0).forEach((stop) => stop());
});

describe('raiseTurnWorktrees', () => {
  it('says the folder of the turn and every mounted worktree of the session changed', () => {
    const folder = watch('/sessions/acme');
    const ledger = watch('/repo/ledger-core');
    const unrelated = watch('/repo/notify-relay');

    raiseTurnWorktrees({
      sessionId: SESSION,
      workingDir: '/sessions/acme',
      mounts: { [SESSION]: [{ worktreePath: '/repo/ledger-core' }, { worktreePath: null }] },
    });

    expect(folder).toHaveBeenCalledWith({ source: 'write' });
    expect(ledger).toHaveBeenCalledWith({ source: 'write' });
    expect(unrelated).not.toHaveBeenCalled();
  });

  it('copes with a session that has no mounts', () => {
    const folder = watch('/sessions/acme');

    raiseTurnWorktrees({ sessionId: SESSION, workingDir: '/sessions/acme', mounts: {} });

    expect(folder).toHaveBeenCalledTimes(1);
  });
});
