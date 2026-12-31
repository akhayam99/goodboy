// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { folderPlaceIdOf, type AutoDelegationRole, type PickableMount } from '@goodboy/core/auto';
import { brandId, type ProjectId, type SessionId } from '@goodboy/types';
import { pickChildMount } from '../pickChildMount';
import type { TaskPlaces } from './placePorts';
import { HARBORLINE_PLACE, LEDGER_MOUNT, makeFakePorts } from '../testing/fakePorts';

const SESSION = brandId<SessionId>({ value: 'session-harborline' });

const NOTES_PLACE: PickableMount = {
  ...HARBORLINE_PLACE,
  id: folderPlaceIdOf({ projectId: brandId<ProjectId>({ value: 'project-acme-notes' }) }),
  mountName: 'acme-notes',
  projectId: 'project-acme-notes',
  worktreePath: '/work/acme-notes',
};

const ONLY_FOLDERS: TaskPlaces = {
  namedPlaceIds: [],
  isRepositoryNamed: false,
  hasRepositories: false,
};

type PickParams = Readonly<{
  role?: AutoDelegationRole;
  mounts: ReadonlyArray<PickableMount>;
  places?: Partial<TaskPlaces>;
  requested?: string;
  branch?: string;
  primaryMountId?: string;
}>;

const pick = async ({
  role = 'implementer',
  mounts,
  places = {},
  requested,
  branch,
  primaryMountId,
}: PickParams) => {
  const ports = makeFakePorts();
  ports.setMounts(mounts);
  ports.setTaskPlaces({ ...ONLY_FOLDERS, ...places });
  const picked = await pickChildMount({
    canRestore: false,
    ports,
    addProject: 'ask',
    sessionId: SESSION,
    role,
    requested: requested ?? null,
    ...(branch === undefined ? {} : { branch }),
    mounts,
    primaryMountId: primaryMountId ?? null,
    task: 'Add the booking form',
  });
  return { picked, ports };
};

describe('where an agent works when the workspace has a folder', () => {
  it.each(['implementer', 'scout'] as const)(
    'one folder and nothing else: the %s works there and nobody is asked',
    async (role) => {
      const { picked, ports } = await pick({ role, mounts: [HARBORLINE_PLACE] });

      expect(picked).toMatchObject({ kind: 'picked', mount: { id: HARBORLINE_PLACE.id } });
      expect(ports.taskFolderCalls).toEqual([]);
    },
  );

  it('several folders: a writer that names none asks', async () => {
    const { picked } = await pick({ mounts: [HARBORLINE_PLACE, NOTES_PLACE] });

    expect(picked).toMatchObject({ kind: 'refused', code: 'mount_ambiguous' });
  });

  it('several folders: a reader that names none reads the first', async () => {
    const { picked } = await pick({ role: 'scout', mounts: [HARBORLINE_PLACE, NOTES_PLACE] });

    expect(picked).toMatchObject({ kind: 'picked', mount: { id: HARBORLINE_PLACE.id } });
  });

  it('several folders: the one the task names wins', async () => {
    const { picked } = await pick({
      mounts: [HARBORLINE_PLACE, NOTES_PLACE],
      places: { namedPlaceIds: [NOTES_PLACE.id] },
    });

    expect(picked).toMatchObject({ kind: 'picked', mount: { id: NOTES_PLACE.id } });
  });

  it('a folder beside a mounted repository: the writer goes to the repository', async () => {
    const { picked } = await pick({
      mounts: [LEDGER_MOUNT, NOTES_PLACE],
      places: { hasRepositories: true },
    });

    expect(picked).toMatchObject({ kind: 'picked', mount: { id: LEDGER_MOUNT.id } });
  });

  it('a folder beside repositories that are not mounted: the writer is not sent to the folder', async () => {
    const { picked } = await pick({ mounts: [NOTES_PLACE], places: { hasRepositories: true } });

    expect(picked).toMatchObject({ kind: 'refused', code: 'mount_missing' });
  });

  it('a folder named by its name is where the agent works', async () => {
    const { picked } = await pick({
      mounts: [LEDGER_MOUNT, NOTES_PLACE],
      places: { hasRepositories: true },
      requested: 'acme-notes',
    });

    expect(picked).toMatchObject({ kind: 'picked', mount: { id: NOTES_PLACE.id } });
  });

  it('a branch in a folder goes back to the Lead and no card asks the user', async () => {
    const { picked } = await pick({
      mounts: [HARBORLINE_PLACE],
      requested: 'harborline',
      branch: 'ak/booking',
    });

    expect(picked).toMatchObject({
      kind: 'refused',
      code: 'spec_invalid',
      message: expect.stringContaining('harborline works in its folder and has no branches.'),
    });
  });

  it('a pull request agent in a folder goes back to the Lead', async () => {
    const { picked } = await pick({ role: 'scribe', mounts: [HARBORLINE_PLACE] });

    expect(picked).toMatchObject({
      kind: 'refused',
      code: 'spec_invalid',
      message: expect.stringContaining(
        'harborline is not online, so there is no pull request or branch to change.',
      ),
    });
  });

  it('a folder that is gone says so to the Lead', async () => {
    const { picked } = await pick({ mounts: [{ ...HARBORLINE_PLACE, diskState: 'missing' }] });

    expect(picked).toMatchObject({
      kind: 'refused',
      message: expect.stringContaining(
        'The folder of harborline is gone. The user has to choose it again.',
      ),
    });
  });
});
