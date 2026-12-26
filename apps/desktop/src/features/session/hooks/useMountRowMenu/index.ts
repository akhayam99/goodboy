import { useMemo } from 'react';
import type { MountId, ProjectId, SessionId } from '@goodboy/types';
import type { RelatedMenu } from '../../../actions/relatedMenu';
import type { MountActionTarget, ObjectMenuTrigger } from '../../../actions/types';
import { useObjectMenuTrigger } from '../../../actions/useObjectMenuTrigger';
import { useAppStore } from '../../../../store';
import { selectProjectById } from '../../../../store/slices/projects/selectProjectById';
import { UNMOUNT_BLOCKED_REASON } from '../../unmountBlockedReason';
import { useMountMenuTarget } from '../useMountMenuTarget';

const UNMOUNT_BLOCKED: Readonly<Record<string, string>> = {
  'project.detach': UNMOUNT_BLOCKED_REASON,
};

const NOTHING_BLOCKED: Readonly<Record<string, string>> = {};

type Params = {
  readonly sessionId: SessionId;
  readonly mountId: MountId | null;
  readonly anchorKey: string;
  readonly projectId?: ProjectId;
  readonly projectName?: string;
};

type MountRowMenu = ObjectMenuTrigger & {
  readonly target: MountActionTarget | null;
  readonly related: RelatedMenu | null;
};

export const useMountRowMenu = ({
  sessionId,
  mountId,
  anchorKey,
  projectId,
  projectName = '',
}: Params): MountRowMenu => {
  const target = useMountMenuTarget({ sessionId, mountId });
  const isUnmountBlocked = useAppStore(
    (state) =>
      projectId !== undefined &&
      selectProjectById(state, projectId)?.kind === 'repo' &&
      (state.sessionProjectMounts[sessionId] ?? []).some((mount) => mount.projectId === projectId),
  );
  const related = useMemo<RelatedMenu | null>(
    () =>
      projectId === undefined
        ? null
        : {
            label: projectName,
            target: { kind: 'project', sessionId, projectId },
            blockedReasons: isUnmountBlocked ? UNMOUNT_BLOCKED : NOTHING_BLOCKED,
          },
    [isUnmountBlocked, projectId, projectName, sessionId],
  );
  const { onContextMenu, onKeyDown } = useObjectMenuTrigger({
    target,
    anchorKey,
    related,
  });
  return { target, related, onContextMenu, onKeyDown };
};
