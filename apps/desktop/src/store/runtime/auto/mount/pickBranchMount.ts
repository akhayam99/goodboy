import {
  folderHasNoBranchesLineOf,
  isAutoWriterRole,
  isUsableMount,
  mountRefusalOf,
  pickAutoMount,
  type AutoDelegationRole,
  type LeadPermissionValue,
  type MountPickOutcome,
  type PickableMount,
} from '@goodboy/core/auto';
import { brandId, type ProjectId, type SessionId } from '@goodboy/types';
import type { AutoPorts } from '../ports';
import { isOnNamedBranch } from './isOnNamedBranch';
import { isPlaceMount } from './isPlaceMount';

const ASK_FIRST =
  'New folders ask the user first at this initiative, so no folder was made. Without folders of their own the agents work one after another on the branch that is there: say so, or ask the user.';

const MODE_OF = {
  ask: 'ask',
  whenAllowed: 'allowance',
  allow: 'mount',
} as const satisfies Readonly<Record<LeadPermissionValue<'addProject'>, string>>;

type Params = {
  readonly ports: AutoPorts;
  readonly addProject: LeadPermissionValue<'addProject'>;
  readonly sessionId: SessionId;
  readonly role: AutoDelegationRole;
  readonly requested: string | null;
  readonly branch: string;
  readonly reason: string;
};

type AreaParams = {
  readonly requested: string | null;
  readonly mounts: ReadonlyArray<PickableMount>;
};

const mountsOfArea = ({ requested, mounts }: AreaParams): ReadonlyArray<PickableMount> => {
  if (requested === null) {
    return mounts.filter((mount) => isUsableMount({ mount }));
  }
  const byId = mounts.filter((mount) => mount.id === requested);
  if (byId.length > 0) {
    return byId;
  }
  const wanted = requested.toLowerCase();
  return mounts.filter((mount) => (mount.mountName ?? '').toLowerCase() === wanted);
};

type OnBranchParams = {
  readonly projectId: string;
  readonly branch: string;
  readonly mounts: ReadonlyArray<PickableMount>;
};

const mountOnBranch = ({ projectId, branch, mounts }: OnBranchParams): PickableMount | null => {
  const alike = mounts.filter(
    (mount) =>
      mount.projectId === projectId &&
      isUsableMount({ mount }) &&
      isOnNamedBranch({ current: mount.branch, named: branch }),
  );
  return alike.find((mount) => mount.branch === branch) ?? alike[0] ?? null;
};

type NoteParams = {
  readonly asked: string;
  readonly made: string;
  readonly isExisting: boolean;
};

const branchNoteOf = ({ asked, made, isExisting }: NoteParams): { readonly note?: string } => {
  const notes = [
    ...(made === asked ? [] : [`its own branch is called ${made}`]),
    ...(isExisting ? [`${made} existed already and keeps its commits`] : []),
  ];
  return notes.length === 0 ? {} : { note: notes.join('; ') };
};

export const pickBranchMount = async ({
  ports,
  addProject,
  sessionId,
  role,
  requested,
  branch,
  reason,
}: Params): Promise<MountPickOutcome> => {
  const mounts = await ports.loadMounts({ sessionId });
  const inArea = mountsOfArea({ requested, mounts });
  const onBranches = inArea.filter((mount) => !isPlaceMount({ mount }));
  const [place] = inArea;
  if (onBranches.length === 0 && place !== undefined) {
    return {
      kind: 'refused',
      code: 'spec_invalid',
      message: folderHasNoBranchesLineOf({ name: place.mountName ?? 'This project' }),
      allowed: [],
    };
  }
  const projectIds = new Set(
    onBranches.flatMap((mount) => (mount.projectId === null ? [] : [mount.projectId])),
  );
  const [projectId] = projectIds;
  if (projectIds.size > 1) {
    return mountRefusalOf({
      code: 'mount_ambiguous',
      message: `A child with a "branch" needs its "area": more than one project is here.`,
      mounts,
    });
  }
  if (projectId === undefined && requested !== null && isAutoWriterRole({ role })) {
    const added = await ports.mountProject({
      sessionId,
      name: requested,
      branch,
      reason,
      mode: MODE_OF[addProject],
    });
    if (added.kind === 'mounted') {
      const fresh = await ports.loadMounts({ sessionId });
      return pickAutoMount({ role, requested, mounts: fresh, primaryMountId: null });
    }
    return mountRefusalOf({
      code: 'mount_missing',
      message:
        added.kind === 'failed'
          ? `Could not add ${requested} on branch ${branch}: ${added.error}.`
          : `There is no folder of ${requested} in this conversation, and it was not added.`,
      mounts,
    });
  }
  if (projectId === undefined) {
    return pickAutoMount({ role, requested, mounts, primaryMountId: null });
  }
  const existing = mountOnBranch({ projectId, branch, mounts });
  if (existing !== null) {
    return {
      kind: 'picked',
      mount: existing,
      source: 'named',
      ...branchNoteOf({ asked: branch, made: existing.branch, isExisting: false }),
    };
  }
  if (!isAutoWriterRole({ role })) {
    return mountRefusalOf({
      code: 'mount_missing',
      message: `No folder here is on branch ${branch}.`,
      mounts,
    });
  }
  if (addProject === 'ask') {
    return mountRefusalOf({ code: 'mount_missing', message: ASK_FIRST, mounts });
  }
  const forked = await ports.forkBranch({
    sessionId,
    projectId: brandId<ProjectId>({ value: projectId }),
    branch,
  });
  if (forked.kind === 'held') {
    return mountRefusalOf({
      code: 'mount_missing',
      message: `Branch ${branch} is open in another folder, and git opens a branch in one folder only: ${forked.error}. Name another branch.`,
      mounts,
    });
  }
  if (forked.kind === 'failed') {
    return mountRefusalOf({
      code: 'mount_missing',
      message: `Could not make a folder for branch ${branch}: ${forked.error}.`,
      mounts,
    });
  }
  const fresh = await ports.loadMounts({ sessionId });
  const made = fresh.find((mount) => mount.id === forked.mountId);
  if (made === undefined || !isUsableMount({ mount: made })) {
    return mountRefusalOf({
      code: 'mount_missing',
      message: `The folder for branch ${branch} is not on disk.`,
      mounts: fresh,
    });
  }
  return {
    kind: 'picked',
    mount: made,
    source: 'named',
    ...branchNoteOf({ asked: branch, made: made.branch, isExisting: forked.isExisting }),
  };
};
