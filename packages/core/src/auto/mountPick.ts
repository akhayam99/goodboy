import { folderPlaceRefusalOf } from './folderPlaceRefusalOf';
import { isFolderPlace } from './isFolderPlace';
import { placeLabelOf } from './placeLabelOf';
import { isAutoWriterRole, type AutoDelegationRole } from './roles';

export type PickableMount = Readonly<{
  id: string;
  mountName: string | null;
  branch: string;
  projectId: string | null;
  worktreePath: string | null;
  revision: number;
  isAttached: boolean;
  diskState: string;
  setupFact?: string | null;
}>;

export type PickMountParams = Readonly<{
  role: AutoDelegationRole;
  requested: string | null;
  mounts: ReadonlyArray<PickableMount>;
  primaryMountId: string | null;
}>;

export type MountPickRefusalCode = 'mount_missing' | 'mount_ambiguous' | 'spec_invalid';

export type MountPickOutcome =
  | Readonly<{
      kind: 'picked';
      mount: PickableMount;
      source: 'named' | 'primary' | 'only';
      note?: string;
    }>
  | Readonly<{
      kind: 'refused';
      code: MountPickRefusalCode;
      message: string;
      allowed: ReadonlyArray<PickableMount>;
    }>;

type UsableParams = {
  readonly mount: PickableMount;
};

export const isUsableMount = ({ mount }: UsableParams): boolean =>
  mount.isAttached &&
  mount.worktreePath !== null &&
  (mount.diskState === 'present' || mount.diskState === 'unchecked');

type PrimaryParams = {
  readonly agentMountId: string | null;
  readonly mounts: ReadonlyArray<PickableMount>;
};

export const primaryMountIdOf = ({ agentMountId, mounts }: PrimaryParams): string | null => {
  const usable = mounts.filter((mount) => isUsableMount({ mount }) && !isFolderPlace({ mount }));
  return (usable.find((mount) => mount.id === agentMountId) ?? usable[0])?.id ?? null;
};

type DescribeParams = {
  readonly mounts: ReadonlyArray<PickableMount>;
};

export const describeMounts = ({ mounts }: DescribeParams): string =>
  mounts.length === 0
    ? 'No folder is attached to this conversation yet. The project the task names is attached, or the user picks the folder, so delegate again naming the project, or send a mount block.'
    : `Mounts you can name: ${mounts.map((mount) => placeLabelOf({ mount })).join('; ')}.`;

export type MountRefusalParams = {
  readonly code: MountPickRefusalCode;
  readonly message: string;
  readonly mounts: ReadonlyArray<PickableMount>;
};

export const mountRefusalOf = ({ code, message, mounts }: MountRefusalParams): MountPickOutcome => {
  const allowed = mounts.filter((mount) => isUsableMount({ mount }));
  return {
    kind: 'refused',
    code,
    message: `${message} ${describeMounts({ mounts: allowed })}`,
    allowed,
  };
};

type NamedParams = {
  readonly requested: string;
  readonly mounts: ReadonlyArray<PickableMount>;
};

const namedMatches = ({ requested, mounts }: NamedParams): ReadonlyArray<PickableMount> => {
  const byId = mounts.filter((mount) => mount.id === requested);
  if (byId.length > 0) {
    return byId;
  }
  const wanted = requested.toLowerCase();
  return mounts.filter((mount) => (mount.mountName ?? '').toLowerCase() === wanted);
};

export const pickAutoMount = ({
  role,
  requested,
  mounts,
  primaryMountId,
}: PickMountParams): MountPickOutcome => {
  if (requested !== null) {
    const matches = namedMatches({ requested, mounts });
    const first = matches[0];
    if (first === undefined) {
      return mountRefusalOf({
        code: 'mount_missing',
        message: `There is no mount ${requested} in this conversation.`,
        mounts,
      });
    }
    const usableMatches = matches.filter((mount) => isUsableMount({ mount }));
    const [onlyUsable] = usableMatches;
    if (matches.length > 1 && usableMatches.length === 1 && onlyUsable !== undefined) {
      return {
        kind: 'picked',
        mount: onlyUsable,
        source: 'named',
        note: `more than one mount is called ${requested}; the one with a folder on disk, ${onlyUsable.id}, was used`,
      };
    }
    const primaryMatch = usableMatches.find((mount) => mount.id === primaryMountId);
    if (matches.length > 1 && primaryMatch !== undefined && !isAutoWriterRole({ role })) {
      return {
        kind: 'picked',
        mount: primaryMatch,
        source: 'primary',
        note: `more than one mount is called ${requested}; the main one, ${primaryMatch.id} on branch ${primaryMatch.branch}, was read`,
      };
    }
    if (matches.length > 1) {
      return mountRefusalOf({
        code: 'mount_ambiguous',
        message: `More than one mount is called ${requested}. Name one by its id.`,
        mounts: matches,
      });
    }
    const placeRefusal = folderPlaceRefusalOf({ role, mount: first });
    if (placeRefusal !== null) {
      return { kind: 'refused', code: 'spec_invalid', message: placeRefusal, allowed: [] };
    }
    if (!isUsableMount({ mount: first })) {
      return mountRefusalOf({
        code: 'mount_missing',
        message: `The mount ${requested} has no folder on disk right now.`,
        mounts,
      });
    }
    return { kind: 'picked', mount: first, source: 'named' };
  }
  const attached = mounts.filter((mount) => !isFolderPlace({ mount }));
  if (isAutoWriterRole({ role })) {
    const usable = attached.filter((mount) => isUsableMount({ mount }));
    const only = usable[0];
    if (usable.length === 1 && only !== undefined) {
      return { kind: 'picked', mount: only, source: 'only' };
    }
    if (usable.length > 1) {
      return mountRefusalOf({
        code: 'mount_ambiguous',
        message: `A ${role} works in a mount and more than one mount fits, so name the one it works in. If the request does not say which, ask the user.`,
        mounts,
      });
    }
    return mountRefusalOf({
      code: 'mount_missing',
      message: `A ${role} works in a mount and no folder is attached yet. The project the task names is attached, or the user picks the folder.`,
      mounts,
    });
  }
  const primary = attached.find((mount) => mount.id === primaryMountId);
  const usableForRead = attached.filter((mount) => isUsableMount({ mount }));
  const [onlyForRead] = usableForRead;
  if (
    (primary === undefined || !isUsableMount({ mount: primary })) &&
    usableForRead.length === 1 &&
    onlyForRead !== undefined
  ) {
    return {
      kind: 'picked',
      mount: onlyForRead,
      source: 'only',
      note: `no main folder was set for this read; the only usable mount, ${onlyForRead.id}, was used`,
    };
  }
  if (primary === undefined || !isUsableMount({ mount: primary })) {
    return mountRefusalOf({
      code: 'mount_missing',
      message:
        'No folder is attached yet for this read. Name a mount, or send a mount block to attach a project.',
      mounts,
    });
  }
  return { kind: 'picked', mount: primary, source: 'primary' };
};
