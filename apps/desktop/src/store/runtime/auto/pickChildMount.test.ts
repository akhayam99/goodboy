// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { brandId, type SessionId } from '@goodboy/types';
import { pickChildMount } from './pickChildMount';
import { LEDGER_MOUNT, makeFakePorts } from './testing/fakePorts';

const SESSION = brandId<SessionId>({ value: 'session-harborline' });

const REMOVED_LEDGER = {
  ...LEDGER_MOUNT,
  isAttached: false,
  diskState: 'removed',
  worktreePath: null,
};

type PickParams = {
  readonly canRestore: boolean;
  readonly ports: ReturnType<typeof makeFakePorts>;
};

const pick = ({ canRestore, ports }: PickParams) =>
  pickChildMount({
    canRestore,
    ports,
    addProject: 'ask',
    sessionId: SESSION,
    role: 'planner',
    requested: LEDGER_MOUNT.id,
    mounts: [REMOVED_LEDGER],
    primaryMountId: LEDGER_MOUNT.id,
    task: 'Plan the settlement replay',
  });

describe('continuing an agent whose folder was removed', () => {
  it('brings the folder back and picks it', async () => {
    const ports = makeFakePorts();
    ports.setMounts([REMOVED_LEDGER]);

    const picked = await pick({ canRestore: true, ports });

    expect(ports.attachMountCalls).toEqual([{ sessionId: SESSION, mountId: LEDGER_MOUNT.id }]);
    expect(picked.kind).toBe('picked');
  });

  it('names the folder and the cause when it cannot come back', async () => {
    const ports = makeFakePorts();
    ports.setMounts([REMOVED_LEDGER]);
    ports.setAttachMountOutcome({ kind: 'failed', error: 'branch no longer exists' });

    const picked = await pick({ canRestore: true, ports });

    expect(picked).toEqual({
      kind: 'restore_failed',
      mount: REMOVED_LEDGER,
      error: 'branch no longer exists',
    });
  });

  it('never recreates a folder for new work the Lead starts', async () => {
    const ports = makeFakePorts();
    ports.setMounts([REMOVED_LEDGER]);

    const picked = await pick({ canRestore: false, ports });

    expect(ports.attachMountCalls).toEqual([]);
    expect(picked.kind).toBe('refused');
  });
});

const PAYMENTS_MOUNT = {
  ...LEDGER_MOUNT,
  id: 'mount-payments-api',
  mountName: 'payments-api',
  branch: 'fix/pay-1-retry-cap',
  projectId: 'project-payments-api',
  worktreePath: '/work/harborline/payments-api',
};

type AreaParams = {
  readonly ports: ReturnType<typeof makeFakePorts>;
  readonly role: 'implementer' | 'scout';
};

const pickArea = ({ ports, role }: AreaParams) =>
  pickChildMount({
    canRestore: false,
    ports,
    addProject: 'allow',
    sessionId: SESSION,
    role,
    requested: 'payments-api',
    mounts: [LEDGER_MOUNT],
    primaryMountId: LEDGER_MOUNT.id,
    task: 'Cap the retries',
  });

describe('a delegate block that names an area outside the mounts', () => {
  it.each(['implementer', 'scout'] as const)(
    'mounts the area once for a %s when the session may add projects',
    async (role) => {
      const ports = makeFakePorts();
      ports.setMounts([LEDGER_MOUNT]);
      const mountTaskFolders: typeof ports.mountTaskFolders = async (params) => {
        ports.taskFolderCalls.push(params);
        ports.setMounts([LEDGER_MOUNT, PAYMENTS_MOUNT]);
        return { mounted: ['payments-api'], asked: [], failed: [] };
      };

      const picked = await pickArea({ ports: { ...ports, mountTaskFolders }, role });

      expect(ports.taskFolderCalls).toHaveLength(1);
      expect(ports.taskFolderCalls[0]?.requested).toBe('payments-api');
      expect(picked.kind === 'picked' && picked.mount.id).toBe(PAYMENTS_MOUNT.id);
    },
  );

  it('says the area does not exist when the workspace has no such project', async () => {
    const ports = makeFakePorts();
    ports.setMounts([LEDGER_MOUNT]);

    const picked = await pickArea({ ports, role: 'implementer' });

    expect(picked.kind).toBe('refused');
    expect(picked.kind === 'refused' && picked.message).toContain(
      'There is no area payments-api in this workspace',
    );
  });
});
