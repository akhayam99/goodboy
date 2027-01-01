import { describe, expect, it } from 'vitest';
import { describeMounts, pickAutoMount, primaryMountIdOf, type PickableMount } from './mountPick';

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

const ledger = mount({ id: 'mount-ledger' });
const notify = mount({ id: 'mount-notify', mountName: 'notify-relay', branch: 'ak/notify' });

describe('choosing the mount of a delegation', () => {
  it('takes the mount a writer names by id', () => {
    expect(
      pickAutoMount({
        role: 'implementer',
        requested: 'mount-notify',
        mounts: [ledger, notify],
        primaryMountId: 'mount-ledger',
      }),
    ).toMatchObject({ kind: 'picked', mount: { id: 'mount-notify' }, source: 'named' });
  });

  it('starts a writer that names no mount on the only usable mount', () => {
    expect(
      pickAutoMount({
        role: 'implementer',
        requested: null,
        mounts: [ledger, mount({ id: 'mount-gone', diskState: 'missing' })],
        primaryMountId: null,
      }),
    ).toMatchObject({ kind: 'picked', mount: { id: 'mount-ledger' }, source: 'only' });
  });

  it('never guesses a writer mount when two fit, and lists the choices', () => {
    const outcome = pickAutoMount({
      role: 'implementer',
      requested: null,
      mounts: [ledger, notify],
      primaryMountId: 'mount-ledger',
    });
    expect(outcome).toMatchObject({ kind: 'refused', code: 'mount_ambiguous' });
    if (outcome.kind === 'refused') {
      expect(outcome.message).toContain('mount-ledger');
      expect(outcome.message).toContain('mount-notify');
      expect(outcome.allowed.map((entry) => entry.id)).toEqual(['mount-ledger', 'mount-notify']);
    }
  });

  it('refuses a writer when no mount can be used', () => {
    expect(
      pickAutoMount({
        role: 'docs',
        requested: null,
        mounts: [mount({ id: 'mount-ledger', worktreePath: null })],
        primaryMountId: 'mount-ledger',
      }),
    ).toMatchObject({ kind: 'refused', code: 'mount_missing' });
  });

  it('starts a reader without a mount on the primary mount of the tree', () => {
    expect(
      pickAutoMount({
        role: 'scout',
        requested: null,
        mounts: [ledger, notify],
        primaryMountId: 'mount-notify',
      }),
    ).toMatchObject({ kind: 'picked', mount: { id: 'mount-notify' }, source: 'primary' });
  });

  it('picks the one usable mount for a reader with no primary and says so', () => {
    expect(
      pickAutoMount({ role: 'scout', requested: null, mounts: [ledger], primaryMountId: null }),
    ).toMatchObject({ kind: 'picked', note: expect.any(String) });
  });

  it('refuses a reader when the tree has no usable primary mount', () => {
    expect(
      pickAutoMount({
        role: 'scout',
        requested: null,
        mounts: [ledger, mount({ id: 'mount-notify' })],
        primaryMountId: null,
      }),
    ).toMatchObject({ kind: 'refused', code: 'mount_missing' });
    expect(
      pickAutoMount({
        role: 'scout',
        requested: null,
        mounts: [mount({ id: 'mount-ledger', isAttached: false })],
        primaryMountId: 'mount-ledger',
      }),
    ).toMatchObject({ kind: 'refused', code: 'mount_missing' });
  });

  it('refuses a mount that vanished, never writes on another one', () => {
    const outcome = pickAutoMount({
      role: 'implementer',
      requested: 'mount-gone',
      mounts: [ledger, notify],
      primaryMountId: 'mount-ledger',
    });
    expect(outcome).toMatchObject({ kind: 'refused', code: 'mount_missing' });
  });

  it('refuses a mount whose folder is gone', () => {
    const outcome = pickAutoMount({
      role: 'implementer',
      requested: 'mount-ledger',
      mounts: [mount({ id: 'mount-ledger', diskState: 'missing' })],
      primaryMountId: 'mount-ledger',
    });
    expect(outcome).toMatchObject({ kind: 'refused', code: 'mount_missing' });
  });

  it('finds a mount by its name and refuses a name two mounts share', () => {
    expect(
      pickAutoMount({
        role: 'tester',
        requested: 'Notify-Relay',
        mounts: [ledger, notify],
        primaryMountId: null,
      }),
    ).toMatchObject({ kind: 'picked', mount: { id: 'mount-notify' } });
    const twin = mount({ id: 'mount-ledger-2' });
    expect(
      pickAutoMount({
        role: 'tester',
        requested: 'ledger-core',
        mounts: [ledger, twin],
        primaryMountId: null,
      }),
    ).toMatchObject({ kind: 'refused', code: 'mount_ambiguous' });
  });
});

describe('an area with more than one folder', () => {
  const twin = mount({ id: 'mount-ledger-2' });
  const pick = (role: 'scout' | 'implementer') =>
    pickAutoMount({
      role,
      requested: 'ledger-core',
      mounts: [ledger, twin],
      primaryMountId: 'mount-ledger',
    });

  it('lets a reader read the main one, and says which', () => {
    expect(pick('scout')).toMatchObject({
      kind: 'picked',
      mount: { id: 'mount-ledger' },
      note: expect.stringContaining('mount-ledger'),
    });
  });

  it('never picks one for a writer', () => {
    expect(pick('implementer')).toMatchObject({ kind: 'refused', code: 'mount_ambiguous' });
  });
});

describe('choosing the primary mount of a Lead', () => {
  it('takes the mount the Lead was started on, not the oldest one', () => {
    expect(primaryMountIdOf({ agentMountId: 'mount-notify', mounts: [ledger, notify] })).toBe(
      'mount-notify',
    );
  });

  it('falls back to the first usable mount when the Lead has none or its own is gone', () => {
    const gone = mount({ id: 'mount-gone', diskState: 'missing' });
    expect(primaryMountIdOf({ agentMountId: null, mounts: [ledger, notify] })).toBe('mount-ledger');
    expect(primaryMountIdOf({ agentMountId: 'mount-gone', mounts: [gone, notify] })).toBe(
      'mount-notify',
    );
    expect(primaryMountIdOf({ agentMountId: null, mounts: [gone] })).toBeNull();
  });
});

describe('a folder place next to the mounts', () => {
  const notes = mount({
    id: 'folder:project-acme-notes',
    mountName: 'acme-notes',
    branch: '',
    projectId: 'project-acme-notes',
    worktreePath: '/work/acme-notes',
    revision: 0,
  });

  it('never takes the only folder for a writer that names nothing', () => {
    const outcome = pickAutoMount({
      role: 'implementer',
      requested: null,
      mounts: [notes],
      primaryMountId: null,
    });
    expect(outcome).toMatchObject({ kind: 'refused', code: 'mount_missing' });
  });

  it('does not make the one mount ambiguous', () => {
    expect(
      pickAutoMount({
        role: 'implementer',
        requested: null,
        mounts: [notes, ledger],
        primaryMountId: null,
      }),
    ).toMatchObject({ kind: 'picked', mount: { id: 'mount-ledger' }, source: 'only' });
  });

  it('picks the folder a writer names, by name and by id', () => {
    for (const requested of ['Acme-Notes', notes.id]) {
      expect(
        pickAutoMount({
          role: 'implementer',
          requested,
          mounts: [ledger, notes],
          primaryMountId: 'mount-ledger',
        }),
      ).toMatchObject({ kind: 'picked', mount: { id: notes.id }, source: 'named' });
    }
  });

  it('sends a missing folder back to the Lead with what the user has to do', () => {
    expect(
      pickAutoMount({
        role: 'implementer',
        requested: 'acme-notes',
        mounts: [{ ...notes, diskState: 'missing' }],
        primaryMountId: null,
      }),
    ).toMatchObject({
      kind: 'refused',
      code: 'spec_invalid',
      message: 'The folder of acme-notes is gone. The user has to choose it again.',
    });
  });

  it.each(['git', 'scribe'] as const)('has nothing for a %s to do', (role) => {
    expect(
      pickAutoMount({ role, requested: notes.id, mounts: [notes], primaryMountId: null }),
    ).toMatchObject({
      kind: 'refused',
      code: 'spec_invalid',
      message: 'acme-notes is not online, so there is no pull request or branch to change.',
    });
  });

  it('is never the primary mount of a tree, which is a row of the session worktrees', () => {
    expect(primaryMountIdOf({ agentMountId: notes.id, mounts: [notes] })).toBeNull();
    expect(primaryMountIdOf({ agentMountId: null, mounts: [notes, ledger] })).toBe('mount-ledger');
  });

  it('is listed without a branch', () => {
    expect(describeMounts({ mounts: [notes] })).toBe(
      'Mounts you can name: folder:project-acme-notes (acme-notes, in its folder).',
    );
  });
});
