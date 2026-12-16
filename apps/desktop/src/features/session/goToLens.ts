import type { SessionId } from '@goodboy/types';
import type { LensKind } from '../../store/slices/session-view/types';
import type { AppStore } from '../../store/store';
import { branchPlace } from '../../store/slices/navigation/place';
import { selectOpenDrawer } from '../../store/slices/drawer/selectOpenDrawer';
import { doorMountPath } from '../../store/slices/navigation/doorMountPath';
import { foldedLensOf } from '../../store/slices/navigation/foldedLensOf';
import { providerOfListLens } from '../../store/slices/navigation/providerOfListLens';
import type { BranchTab } from '../../store/slices/navigation/types';
import { branchTabOf } from '../../store/slices/session-view/branchTabOf';
import { isBranchTabAvailable } from '../branch/branchTabs';
import { isLensReachable } from './isLensReachable';
import { openLens } from './openLens';

type Params = {
  readonly state: AppStore;
  readonly sessionId: SessionId;
  readonly kind: LensKind | null;
};

type DoorParams = {
  readonly kind: LensKind | null;
};

const OBJECT_PAGE_LENSES: ReadonlySet<LensKind> = new Set<LensKind>([
  'workflows',
  'plans',
  'context',
]);

const doorTabOf = ({ kind }: DoorParams): BranchTab => {
  if (kind === 'files') {
    return 'files';
  }
  return kind === 'pr' && isBranchTabAvailable('pr') ? 'pr' : 'comments';
};

export const goToLens = ({ state, sessionId, kind }: Params): boolean => {
  if (!isLensReachable({ state, sessionId, lens: kind })) {
    return false;
  }
  const active = foldedLensOf({ lens: state.activeLens[sessionId] ?? null });
  const isBranchDoor =
    active === 'branch' &&
    (kind === 'review' || kind === 'pr' || kind === 'files') &&
    branchTabOf({ state, sessionId }) === doorTabOf({ kind });
  if (kind !== null && OBJECT_PAGE_LENSES.has(kind) && active === kind) {
    const openDrawerKind = selectOpenDrawer(state)?.kind ?? null;
    const isBelowPage =
      state.appStudio !== null ||
      openDrawerKind !== null ||
      (state.selectedAgentId[sessionId] ?? null) !== null ||
      (kind === 'workflows' && (state.focusedWorkflowRunId[sessionId] ?? null) !== null) ||
      (kind === 'plans' &&
        ((state.focusedArtifactId[sessionId] ?? null) !== null ||
          (state.focusedRunAgentId[sessionId] ?? null) !== null));
    if (isBelowPage) {
      if (kind === 'plans') {
        state.setFocusedRunAgent({ sessionId, agentId: null });
      }
      openLens({ sessionId, lens: kind });
    }
    return true;
  }
  if (kind === 'files' && active === 'branch' && !isBranchDoor) {
    state.navigate({
      to: branchPlace({
        sessionId,
        mountPath: state.diffMountPath[sessionId] ?? doorMountPath({ state, sessionId }),
        tab: 'files',
      }),
    });
    return true;
  }
  const isLeaving =
    kind != null &&
    providerOfListLens({ lens: kind }) === null &&
    (active === kind || isBranchDoor);
  if (kind === 'review' && !isLeaving) {
    state.navigate({
      to: branchPlace({
        sessionId,
        mountPath: doorMountPath({ state, sessionId }),
        tab: 'comments',
      }),
    });
    return true;
  }
  openLens({ sessionId, lens: isLeaving ? null : kind });
  return true;
};
