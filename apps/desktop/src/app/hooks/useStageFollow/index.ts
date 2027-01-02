import { useEffect, useRef } from 'react';
import { paneLeavesOf } from '@goodboy/ui';
import { brandId, type SessionId } from '@goodboy/types';
import { useAppStore } from '../../../store';
import { stagePlaceIdOf } from '../../../store/slices/shellStage/stagePlaceIdOf';
import { sessionById } from '../../../store/slices/sessions/sessionIndex';
import { selectStageTree } from '../../../shared/navigation/selectStageTree';
import { useStageUndone } from '../useStageUndone';
import { noteStageOutcome } from '../../../shared/navigation/noteStageOutcome';
import { sessionTitle } from '../../../shared/utils/sessionTitle';

export const useStageFollow = (): void => {
  useStageUndone();
  const tree = useAppStore((state) => selectStageTree({ state }));
  const current = useAppStore((state) =>
    state.appStudio === null ? state.currentSessionId : null,
  );
  const anchorRef = useRef<string | null>(null);
  const inFlightRef = useRef(0);
  useEffect(() => {
    const ids = paneLeavesOf({ tree }).flatMap(({ id }) =>
      stagePlaceIdOf({ id }) === null ? [id] : [],
    );
    const anchor = anchorRef.current;
    const isInFlight = inFlightRef.current > 0;
    const isLeftOut = tree !== null && current !== null && !ids.includes(current);
    const isApart = isLeftOut && anchor === current && !isInFlight;
    useAppStore.getState().setStageApart({ sessionId: isApart ? current : null });
    if (tree === null) {
      return;
    }
    if (current === null) {
      anchorRef.current = isInFlight || ids.some((id) => id === anchor) ? anchor : null;
      return;
    }
    if (ids.includes(current)) {
      anchorRef.current = current;
      return;
    }
    if (anchor === current) {
      return;
    }
    const state = useAppStore.getState();
    const workspaceId = state.currentWorkspaceId;
    const session = sessionById(state.sessions, current);
    if (workspaceId === null || session === undefined || session.workspaceId !== workspaceId) {
      return;
    }
    const isAnchorLive = anchor !== null && (ids.includes(anchor) || isInFlight);
    const fallback = isInFlight ? null : (ids[0] ?? null);
    const target = isAnchorLive ? anchor : fallback;
    if (target === null) {
      return;
    }
    anchorRef.current = current;
    inFlightRef.current += 1;
    void state
      .showViewOnStage({
        workspaceId,
        targetId: brandId<SessionId>({ value: target }),
        viewId: current,
        title: paneLeavesOf({ tree }).length > 1 ? sessionTitle({ session }) : '',
      })
      .then((outcome) => {
        inFlightRef.current -= 1;
        if (!outcome.isDone && anchorRef.current === current) {
          anchorRef.current = target;
          useAppStore.getState().setStageApart({ sessionId: current });
        }
        noteStageOutcome({ workspaceId, outcome });
      });
  }, [tree, current]);
};
