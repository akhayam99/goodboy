import { describe, expect, it } from 'vitest';
import type { PickableMount } from './mountPick';
import { buildDivergedLine, buildMountsLine } from './mountsLine';

const mount = (overrides: Partial<PickableMount> & { readonly id: string }): PickableMount => ({
  mountName: 'ledger-core',
  branch: 'ak/ledger',
  projectId: 'project-ledger-core',
  worktreePath: '/work/ledger-core',
  revision: 3,
  isAttached: true,
  diskState: 'present',
  ...overrides,
});

describe('the mounts line of a delivery', () => {
  it('lists the one usable mount with its id, project and branch', () => {
    expect(buildMountsLine({ mounts: [mount({ id: 'mount-ledger' })] })).toBe(
      'MOUNTS: mount-ledger (ledger-core, branch ak/ledger).',
    );
  });

  it('lists every usable mount and leaves out the detached and missing ones', () => {
    const line = buildMountsLine({
      mounts: [
        mount({ id: 'mount-ledger' }),
        mount({ id: 'mount-notify', mountName: 'notify-relay', branch: 'ak/notify' }),
        mount({ id: 'mount-gone', diskState: 'missing' }),
        mount({ id: 'mount-detached', isAttached: false }),
      ],
    });

    expect(line).toBe(
      'MOUNTS: mount-ledger (ledger-core, branch ak/ledger); mount-notify (notify-relay, branch ak/notify).',
    );
  });

  it('states the fact and the way forward when no mount can be used, never a prohibition', () => {
    const lines = [
      buildMountsLine({ mounts: [] }),
      buildMountsLine({ mounts: [mount({ id: 'mount-gone', worktreePath: null })] }),
    ];

    for (const line of lines) {
      expect(line).toContain('MOUNTS: none attached yet.');
      expect(line).toContain('delegate a role that changes files as usual');
      expect(line).not.toMatch(/cannot|can not|no agent/i);
    }
  });
});

describe('the diverged branches in the mounts line', () => {
  const diverged = [{ id: 'mount-ledger', branch: 'ak/ledger', ahead: 10, behind: 3 }];

  it('says nothing when no branch diverged', () => {
    expect(buildMountsLine({ mounts: [mount({ id: 'mount-ledger' })], diverged: [] })).toBe(
      'MOUNTS: mount-ledger (ledger-core, branch ak/ledger).',
    );
  });

  it('tells the Lead the user has Push over origin and that no agent can push it', () => {
    const line = buildMountsLine({ mounts: [mount({ id: 'mount-ledger' })], diverged });
    expect(line).toContain('mount-ledger (branch ak/ledger, 10 ahead and 3 behind');
    expect(line).toContain('"Push over origin" under Next');
    expect(line).toContain('no agent can run it');
    expect(line).toContain('Do not plan or delegate that push');
  });

  it('lists every diverged branch', () => {
    const line = buildDivergedLine({
      diverged: [...diverged, { id: 'mount-notify', branch: 'ak/notify', ahead: 2, behind: 1 }],
    });
    expect(line).toContain('mount-ledger');
    expect(line).toContain('mount-notify (branch ak/notify, 2 ahead and 1 behind');
  });
});
