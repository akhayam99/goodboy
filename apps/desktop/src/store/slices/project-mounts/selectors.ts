import type {
  MountBranchObservation,
  MountId,
  ProjectId,
  SessionId,
  SessionMountView,
  SessionProjectMount,
} from '@goodboy/types';
import type { AppState } from '../../types';
import { findMountById } from './findMountById';
import { recoverSoleMount } from './recoverSoleMount';
import { selectSelectedMountId } from './selectedMountId';
import { toProjectMounts } from './mountViews';
import { projectById } from '../projects/projectIndex';

type MountState = Pick<AppState, 'sessionMounts' | 'sessionProjectMounts'>;

type BaseBranchState = MountState & Pick<AppState, 'projects'>;

type ObservationState = Pick<AppState, 'mountBranchObservations'>;

type ActiveState = MountState &
  Pick<AppState, 'sessions' | 'sessionActiveMount' | 'sessionActiveProject'>;

type SessionParams = {
  readonly state: MountState;
  readonly sessionId: SessionId;
};

type ActiveParams = {
  readonly state: ActiveState;
  readonly sessionId: SessionId;
};

type ProjectParams = {
  readonly state: ActiveState;
  readonly sessionId: SessionId;
  readonly projectId: ProjectId;
};

type MountParams = {
  readonly state: MountState & ObservationState;
  readonly sessionId: SessionId;
  readonly mountId: MountId;
};

type ObservationParams = {
  readonly state: ObservationState;
  readonly sessionId: SessionId;
  readonly mountId: MountId;
};

export type AlsoOnBranchTarget = {
  readonly projectId: ProjectId;
  readonly branch: string;
};

type AlsoOnBranchParams = {
  readonly state: MountState;
  readonly sessionId: SessionId;
  readonly targets: ReadonlyArray<AlsoOnBranchTarget>;
};

type AlsoInSessionParams = {
  readonly state: MountState;
  readonly otherSessionId: SessionId;
  readonly targets: ReadonlyArray<AlsoOnBranchTarget>;
};

type MatchParams = {
  readonly mount: SessionProjectMount;
  readonly targets: ReadonlyArray<AlsoOnBranchTarget>;
};

const isOnATarget = ({ mount, targets }: MatchParams): boolean =>
  targets.some((target) => target.projectId === mount.projectId && target.branch === mount.branch);

const isOnDisk = (view: SessionMountView): boolean =>
  view.diskState !== 'missing' && view.diskState !== 'removed';

export const selectWritableMounts = ({
  state,
  sessionId,
}: SessionParams): ReadonlyArray<SessionProjectMount> => {
  const views = state.sessionMounts?.[sessionId];
  if (views === undefined) {
    return state.sessionProjectMounts?.[sessionId] ?? [];
  }
  return toProjectMounts(views.filter(isOnDisk));
};

export const selectMountBranchObservation = ({
  state,
  sessionId,
  mountId,
}: ObservationParams): MountBranchObservation | null =>
  (state.mountBranchObservations?.[sessionId] ?? []).find(
    (candidate) => candidate.mountId === mountId,
  ) ?? null;

export const isMountBranchBlocked = ({ state, sessionId, mountId }: ObservationParams): boolean => {
  const observation = selectMountBranchObservation({ state, sessionId, mountId });
  return observation !== null && observation.state !== 'matched';
};

export const selectMountById = ({
  state,
  sessionId,
  mountId,
}: MountParams): SessionProjectMount | null =>
  selectWritableMounts({ state, sessionId }).find((candidate) => candidate.mountId === mountId) ??
  null;

export const selectWritableMountPath = ({
  state,
  sessionId,
  mountId,
}: MountParams): string | null => {
  if (isMountBranchBlocked({ state, sessionId, mountId })) {
    return null;
  }
  return selectMountById({ state, sessionId, mountId })?.worktreePath ?? null;
};

export const selectActiveMount = ({
  state,
  sessionId,
}: ActiveParams): SessionProjectMount | null => {
  const mounts = selectWritableMounts({ state, sessionId });
  return (
    findMountById({ mounts, mountId: selectSelectedMountId({ state, sessionId }) }) ??
    recoverSoleMount({ mounts })
  );
};

export const selectDisplayedMount = ({
  state,
  sessionId,
}: ActiveParams & {
  readonly state: Pick<AppState, 'diffMountPath'>;
}): SessionProjectMount | null => {
  const requestedPath = state.diffMountPath?.[sessionId] ?? null;
  const displayed =
    requestedPath === null
      ? undefined
      : selectWritableMounts({ state, sessionId }).find(
          (mount) => mount.worktreePath === requestedPath,
        );
  return displayed ?? selectActiveMount({ state, sessionId });
};

export const selectActiveMountId = ({ state, sessionId }: ActiveParams): MountId | null =>
  selectActiveMount({ state, sessionId })?.mountId ?? null;

export const selectProjectMounts = ({
  state,
  sessionId,
  projectId,
}: ProjectParams): ReadonlyArray<SessionProjectMount> =>
  selectWritableMounts({ state, sessionId }).filter((mount) => mount.projectId === projectId);

export const selectAlsoOnBranchSessionIds = ({
  state,
  sessionId,
  targets,
}: AlsoOnBranchParams): ReadonlyArray<SessionId> => {
  const byOtherSession = Object.entries(
    state.sessionProjectMounts ?? {},
  ) as unknown as ReadonlyArray<[SessionId, ReadonlyArray<SessionProjectMount>]>;
  return byOtherSession
    .filter(
      ([candidateSessionId, mounts]) =>
        candidateSessionId !== sessionId && mounts.some((mount) => isOnATarget({ mount, targets })),
    )
    .map(([candidateSessionId]) => candidateSessionId);
};

export const selectAlsoOnBranchProjectIds = ({
  state,
  otherSessionId,
  targets,
}: AlsoInSessionParams): ReadonlyArray<ProjectId> => {
  const mounts = state.sessionProjectMounts?.[otherSessionId] ?? [];
  return [
    ...new Set(
      mounts.filter((mount) => isOnATarget({ mount, targets })).map((mount) => mount.projectId),
    ),
  ];
};

export const selectUnambiguousProjectMount = ({
  state,
  sessionId,
  projectId,
}: ProjectParams): SessionProjectMount | null => {
  const candidates = selectProjectMounts({ state, sessionId, projectId });
  const sole = recoverSoleMount({ mounts: candidates });
  if (sole !== null) {
    return sole;
  }
  return findMountById({
    mounts: candidates,
    mountId: selectSelectedMountId({ state, sessionId }),
  });
};

type PathParams = {
  readonly state: MountState;
  readonly sessionId: SessionId;
  readonly path: string | null;
};

export const selectMountForPath = ({
  state,
  sessionId,
  path,
}: PathParams): SessionProjectMount | null => {
  if (path === null || path === '') {
    return null;
  }
  return (
    selectWritableMounts({ state, sessionId }).find((mount) => mount.worktreePath === path) ?? null
  );
};

type ResolveBaseBranchParams = {
  readonly mount: Pick<SessionProjectMount, 'projectId' | 'baseBranch'> | null;
  readonly projects: AppState['projects'];
};

export const resolveMountBaseBranch = ({
  mount,
  projects,
}: ResolveBaseBranchParams): string | null => {
  if (mount === null) {
    return null;
  }
  return mount.baseBranch ?? projectById(projects, mount.projectId)?.baseBranch ?? null;
};

type BaseBranchParams = {
  readonly state: BaseBranchState;
  readonly sessionId: SessionId;
  readonly path: string | null;
};

export const selectMountBaseBranch = ({
  state,
  sessionId,
  path,
}: BaseBranchParams): string | null =>
  resolveMountBaseBranch({
    mount: selectMountForPath({ state, sessionId, path }),
    projects: state.projects,
  });
