import type { WorktreeStatus } from '@goodboy/types';
import type { MountRowView } from '../../../../store/slices/project-mounts/mountRowModel';
import { buildBranchDecision } from './ProjectMountRows/branchDecision';
import { mismatchDismissalKeyOf } from './mismatchDismissalKeyOf';

type OverviewNoticeKind = 'failure' | 'mismatch' | 'foreign' | 'rebase' | 'publish';

export type OverviewNotice = Readonly<{
  id: string;
  kind: OverviewNoticeKind;
  mountId: string | null;
}>;

type StatusParams = {
  readonly row: MountRowView;
};

type Params = {
  readonly rows: ReadonlyArray<MountRowView>;
  readonly statusOf: (params: StatusParams) => WorktreeStatus | null;
  readonly foreignMountIds: ReadonlySet<string>;
  readonly dismissedKeys: ReadonlySet<string>;
  readonly rebaseCardMountIds: ReadonlySet<string>;
  readonly failedMountIds: ReadonlySet<string>;
  readonly isPublishShown: boolean;
};

const PUBLISH_ID = 'publish';

export const overviewNoticesOf = ({
  rows,
  statusOf,
  foreignMountIds,
  dismissedKeys,
  rebaseCardMountIds,
  failedMountIds,
  isPublishShown,
}: Params): ReadonlyArray<OverviewNotice> => {
  const own = rows.flatMap((row): ReadonlyArray<OverviewNotice> => {
    const hasTools = row.projectKind === 'repo' && row.isAttached && row.worktreePath !== null;
    if (hasTools && statusOf({ row })?.inProgress === 'rebase') {
      return rebaseCardMountIds.has(row.mountId)
        ? []
        : [{ id: `rebase:${row.mountId}`, kind: 'rebase', mountId: row.mountId }];
    }
    const isMismatch =
      row.observation !== null &&
      !dismissedKeys.has(mismatchDismissalKeyOf({ observation: row.observation })) &&
      buildBranchDecision({
        observation: row.observation,
        projectName: row.projectName,
        holder: null,
      }) !== null;
    return [
      ...(failedMountIds.has(row.mountId)
        ? [{ id: `failure:${row.mountId}`, kind: 'failure' as const, mountId: row.mountId }]
        : []),
      ...(isMismatch
        ? [{ id: `mismatch:${row.mountId}`, kind: 'mismatch' as const, mountId: row.mountId }]
        : []),
      ...(hasTools && foreignMountIds.has(row.mountId)
        ? [{ id: `foreign:${row.mountId}`, kind: 'foreign' as const, mountId: row.mountId }]
        : []),
    ];
  });
  const publish = isPublishShown
    ? [{ id: PUBLISH_ID, kind: 'publish' as const, mountId: null }]
    : [];
  return [...publish, ...own];
};
