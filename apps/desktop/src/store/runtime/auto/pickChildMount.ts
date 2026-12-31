import {
  isAutoWriterRole,
  isUsableMount,
  pickAutoMount,
  type AutoDelegationRole,
  type LeadPermissionValue,
  type MountPickOutcome,
  type PickableMount,
} from '@goodboy/core/auto';
import type { SessionId } from '@goodboy/types';
import { isPlaceMount } from './mount/isPlaceMount';
import { pickBranchMount } from './mount/pickBranchMount';
import { pickTaskFolder } from './mount/pickTaskFolder';
import type { AutoPorts } from './ports';

const ASK_FIRST =
  'Adding a project asks the user first, so nothing was added. Ask for the project with a mount block, then delegate this work again.';

export type ChildMountPick =
  MountPickOutcome | Readonly<{ kind: 'restore_failed'; mount: PickableMount; error: string }>;

type GoneParams = {
  readonly requested: string | null;
  readonly mounts: ReadonlyArray<PickableMount>;
};

const goneMountOf = ({ requested, mounts }: GoneParams): PickableMount | null => {
  if (requested === null) {
    return null;
  }
  const wanted = requested.toLowerCase();
  const matches = mounts.filter(
    (mount) => mount.id === requested || (mount.mountName ?? '').toLowerCase() === wanted,
  );
  const [only] = matches;
  if (matches.length !== 1 || only === undefined || only.projectId === null) {
    return null;
  }
  return isUsableMount({ mount: only }) || isPlaceMount({ mount: only }) ? null : only;
};

type Params = {
  readonly canRestore: boolean;
  readonly ports: AutoPorts;
  readonly addProject: LeadPermissionValue<'addProject'>;
  readonly sessionId: SessionId;
  readonly role: AutoDelegationRole;
  readonly requested: string | null;
  readonly branch?: string;
  readonly mounts: ReadonlyArray<PickableMount>;
  readonly primaryMountId: string | null;
  readonly task: string;
  readonly reason?: string;
};

export const pickChildMount = async ({
  canRestore,
  ports,
  addProject,
  sessionId,
  role,
  requested,
  branch,
  mounts,
  primaryMountId,
  task,
  reason = '',
}: Params): Promise<ChildMountPick> => {
  if (branch !== undefined) {
    return pickBranchMount({ ports, addProject, sessionId, role, requested, branch, reason });
  }
  const first = pickAutoMount({ role, requested, mounts, primaryMountId });
  const gone = canRestore && first.kind === 'refused' ? goneMountOf({ requested, mounts }) : null;
  if (gone !== null) {
    const restored = await ports.attachMount({ sessionId, mountId: gone.id });
    if (restored.kind === 'failed') {
      return { kind: 'restore_failed', mount: gone, error: restored.error };
    }
    const fresh = await ports.loadMounts({ sessionId });
    return pickAutoMount({ role, requested, mounts: fresh, primaryMountId });
  }
  if (first.kind === 'picked' || first.code !== 'mount_missing') {
    return first;
  }
  const folder =
    requested === null ? pickTaskFolder({ ports, sessionId, role, task, mounts }) : null;
  if (folder !== null) {
    return folder;
  }
  if (requested === null && !isAutoWriterRole({ role })) {
    return first;
  }
  if (addProject === 'ask') {
    return { ...first, message: `${first.message} ${ASK_FIRST}` };
  }
  const added = await ports.mountTaskFolders({ sessionId, requested, text: task });
  if (added.mounted.length > 0) {
    const fresh = await ports.loadMounts({ sessionId });
    return pickAutoMount({ role, requested, mounts: fresh, primaryMountId });
  }
  const unknownArea =
    requested !== null && added.asked.length === 0 && added.failed.length === 0
      ? [`There is no area ${requested} in this workspace, so no folder was added.`]
      : [];
  const notes = [
    ...unknownArea,
    ...(added.asked.length === 0
      ? []
      : [
          `Asked the user to add ${added.asked.join(', ')} to this conversation. Wait for that answer before you delegate this work again.`,
        ]),
    ...(added.failed.length === 0 ? [] : [`Could not add: ${added.failed.join('; ')}.`]),
  ];
  return notes.length === 0 ? first : { ...first, message: `${first.message} ${notes.join(' ')}` };
};
