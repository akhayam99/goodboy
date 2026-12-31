import { describe, expect, it } from 'vitest';
import type { PickableMount } from './mountPick';
import { buildMountsLine } from './mountsLine';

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

  it('marks a mount whose pull request ended, so the branch is not offered as live', () => {
    const line = buildMountsLine({
      mounts: [
        mount({ id: 'mount-ledger' }),
        mount({ id: 'mount-notify', mountName: 'notify-relay', branch: 'ak/notify' }),
      ],
      finishedIds: ['mount-ledger'],
    });

    expect(line).toBe(
      'MOUNTS: mount-ledger (ledger-core, branch ak/ledger, finished: its pull request ended); mount-notify (notify-relay, branch ak/notify).',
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

describe('folders in the mounts line', () => {
  const place = (overrides: Partial<PickableMount> & { readonly id: string }): PickableMount =>
    mount({ mountName: 'harborline', branch: '', revision: 0, ...overrides });

  it('says that a folder has no branches and what does not work there', () => {
    const line = buildMountsLine({
      mounts: [place({ id: 'folder:project-harborline' }), mount({ id: 'mount-ledger' })],
    });

    expect(line).toContain(
      'MOUNTS: folder:project-harborline (harborline, in its folder); mount-ledger (ledger-core, branch ak/ledger).',
    );
    expect(line).toContain('harborline works in its folder and has no branches.');
    expect(line).toContain('send one light implementer');
  });

  it('names several folders in one sentence', () => {
    const line = buildMountsLine({
      mounts: [
        place({ id: 'folder:a' }),
        place({ id: 'folder:b', mountName: 'acme-notes' }),
        place({ id: 'folder:c', mountName: 'cascadia' }),
      ],
    });

    expect(line).toContain(
      'harborline, acme-notes and cascadia work in their folders and have no branches.',
    );
  });

  it('says that a folder is gone and who can fix it', () => {
    const line = buildMountsLine({
      mounts: [place({ id: 'folder:a', diskState: 'missing' })],
    });

    expect(line).toContain('The folder of harborline is gone. The user has to choose it again.');
    expect(line).not.toContain('has no branches');
  });

  it('says nothing about folders when there is none', () => {
    expect(buildMountsLine({ mounts: [mount({ id: 'mount-ledger' })] })).not.toContain('folder');
  });
});
