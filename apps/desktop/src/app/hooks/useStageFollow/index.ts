import { useEffect, useRef } from 'react';
import { paneLeavesOf } from '@goodboy/ui';
import { brandId, type SessionId } from '@goodboy/types';
import { useAppStore } from '../../../store';
import { sessionById } from '../../../store/slices/sessions/sessionIndex';
import { selectStageTree } from '../../../shared/navigation/selectStageTree';

export const useStageFollow = (): void => {
  const tree = useAppStore((state) => selectStageTree({ state }));
  const current = useAppStore((state) => state.currentSessionId);
  const lastRef = useRef<string | null>(null);
  useEffect(() => {
    if (tree === null || current === null) {
      return;
    }
    const ids = paneLeavesOf({ tree }).map((leaf) => leaf.id);
    if (ids.includes(current)) {
      lastRef.current = current;
      return;
    }
    const state = useAppStore.getState();
    const workspaceId = state.currentWorkspaceId;
    const session = sessionById(state.sessions, current);
    if (workspaceId === null || session === undefined || session.workspaceId !== workspaceId) {
      return;
    }
    const last = lastRef.current;
    const target = last !== null && ids.includes(last) ? last : (ids[0] ?? null);
    if (target === null) {
      return;
    }
    void state
      .showSessionOnStage({
        workspaceId,
        targetId: brandId<SessionId>({ value: target }),
        sessionId: current,
      })
      .then((outcome) => {
        if (outcome.isDone) {
          lastRef.current = current;
        }
      });
  }, [tree, current]);
};
