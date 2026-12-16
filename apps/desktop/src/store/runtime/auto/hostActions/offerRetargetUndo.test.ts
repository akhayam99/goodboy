import { describe, expect, it } from 'vitest';
import type { GhRunner } from '@goodboy/core/github';
import type { AppStore } from '../../../store';
import { offerRetargetUndo } from './offerRetargetUndo';

type HostParams = {
  readonly base: string;
  readonly state?: string;
  readonly isReadFailing?: boolean;
  readonly landedBase?: string;
};

const hostOf = ({ base, state = 'OPEN', isReadFailing = false, landedBase }: HostParams) => {
  const calls: Array<string> = [];
  const runner: GhRunner = {
    run: async (args) => {
      calls.push(args.join(' '));
      if (args[0] === 'pr') {
        if (isReadFailing) {
          return { stdout: '', stderr: 'network down', exitCode: 1 };
        }
        return {
          stdout: JSON.stringify({ baseRefName: base, state }),
          stderr: '',
          exitCode: 0,
        };
      }
      const asked = args.find((arg) => arg.startsWith('base='))?.slice('base='.length) ?? '';
      return {
        stdout: JSON.stringify({ base: { ref: landedBase ?? asked } }),
        stderr: '',
        exitCode: 0,
      };
    },
  };
  return { runner, calls };
};

type Entry = { readonly message: string; readonly undo: () => Promise<number | boolean | void> };

const undoOf = ({ runner }: { readonly runner: GhRunner }): Entry => {
  const entries: Array<Entry> = [];
  const undoable: AppStore['undoable'] = (entry) => {
    entries.push({ message: entry.message, undo: entry.undo });
    return 'undo-1';
  };
  offerRetargetUndo({
    undoable,
    runner,
    repoSlug: 'acme/ledger-core',
    prNumber: 12,
    from: 'release-2.4',
    to: 'main',
    options: {},
  });
  const [entry] = entries;
  if (entry === undefined) {
    throw new Error('an undo entry was expected');
  }
  return entry;
};

const patches = (calls: ReadonlyArray<string>) => calls.filter((call) => call.includes('PATCH'));

describe('the undo of a retarget', () => {
  it('names the pull request and both bases', () => {
    const { runner } = hostOf({ base: 'main' });
    expect(undoOf({ runner }).message).toBe(
      'Changed the base of pull request #12 from release-2.4 to main',
    );
  });

  it('puts the old base back while the new one is still in place', async () => {
    const host = hostOf({ base: 'main' });
    const isUndone = await undoOf({ runner: host.runner }).undo();
    expect(isUndone).toBe(true);
    expect(patches(host.calls)).toEqual([
      'api repos/acme/ledger-core/pulls/12 -X PATCH -f base=release-2.4',
    ]);
  });

  it('leaves the base alone when it changed since', async () => {
    const host = hostOf({ base: 'develop' });
    const isUndone = await undoOf({ runner: host.runner }).undo();
    expect(isUndone).toBe(false);
    expect(patches(host.calls)).toEqual([]);
  });

  it('leaves a closed pull request alone', async () => {
    const host = hostOf({ base: 'main', state: 'MERGED' });
    expect(await undoOf({ runner: host.runner }).undo()).toBe(false);
    expect(patches(host.calls)).toEqual([]);
  });

  it('changes nothing and reports the error when the base cannot be read', async () => {
    const host = hostOf({ base: 'main', isReadFailing: true });
    await expect(undoOf({ runner: host.runner }).undo()).rejects.toThrow();
    expect(patches(host.calls)).toEqual([]);
  });

  it('reports an error when the host kept another base than the one asked', async () => {
    const host = hostOf({ base: 'main', landedBase: 'main' });
    await expect(undoOf({ runner: host.runner }).undo()).rejects.toThrow('kept the base');
  });
});
