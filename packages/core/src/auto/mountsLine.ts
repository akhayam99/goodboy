import { isUsableMount, type PickableMount } from './mountPick';

export const NO_MOUNTS_LINE =
  'MOUNTS: none attached yet. This does not stop any work: delegate a role that changes files as usual: the project the task names is attached, or the user picks the folder. You can also send a mount block to attach a project yourself.';

export type DivergedMount = Readonly<{
  id: string;
  branch: string;
  ahead: number;
  behind: number;
}>;

type DivergedLineParams = {
  readonly diverged: ReadonlyArray<DivergedMount>;
};

type MountsLineParams = {
  readonly mounts: ReadonlyArray<PickableMount>;
  readonly diverged?: ReadonlyArray<DivergedMount>;
};

export const buildDivergedLine = ({ diverged }: DivergedLineParams): string => {
  if (diverged.length === 0) {
    return '';
  }
  const entries = diverged.map(
    (mount) =>
      `${mount.id} (branch ${mount.branch}, ${mount.ahead} ahead and ${mount.behind} behind its remote copy)`,
  );
  return `DIVERGED BRANCHES: ${entries.join('; ')}. A push of one replaces what the remote copy holds, and no agent can run it. If the user asks you to push it, say in one line that the user has "Push over origin" under Next for it. Do not plan or delegate that push.`;
};

export const buildMountsLine = ({ mounts, diverged = [] }: MountsLineParams): string => {
  const usable = mounts.filter((mount) => isUsableMount({ mount }));
  if (usable.length === 0) {
    return NO_MOUNTS_LINE;
  }
  const entries = usable.map(
    (mount) => `${mount.id} (${mount.mountName ?? 'unnamed'}, branch ${mount.branch})`,
  );
  const line = `MOUNTS: ${entries.join('; ')}.`;
  const divergedLine = buildDivergedLine({ diverged });
  return divergedLine === '' ? line : `${line}\n${divergedLine}`;
};
