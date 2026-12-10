import { useEffect } from 'react';
import { paneLeavesOf } from '@goodboy/ui';
import { brandId, type SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../store';

const PINS_FOCUS_RELOAD_DEBOUNCE_MS = 400;

export const useSessionPinsSync = (): void => {
  const workspaceId = useAppStore((state) => state.currentWorkspaceId);
  const loadSessionPins = useAppStore((state) => state.loadSessionPins);
  const loadShellStage = useAppStore((state) => state.loadShellStage);

  useEffect(() => {
    if (workspaceId === null) {
      return;
    }
    let timer: number | null = null;
    const load = (): void => {
      void loadSessionPins({ workspaceId }).catch(() => undefined);
      void loadShellStage({ workspaceId }).catch(() => undefined);
    };
    const schedule = (): void => {
      if (document.visibilityState !== 'visible') {
        return;
      }
      if (timer !== null) {
        window.clearTimeout(timer);
      }
      timer = window.setTimeout(() => {
        timer = null;
        load();
      }, PINS_FOCUS_RELOAD_DEBOUNCE_MS);
    };
    load();
    window.addEventListener('focus', schedule);
    document.addEventListener('visibilitychange', schedule);
    return () => {
      if (timer !== null) {
        window.clearTimeout(timer);
      }
      window.removeEventListener('focus', schedule);
      document.removeEventListener('visibilitychange', schedule);
    };
  }, [workspaceId, loadSessionPins, loadShellStage]);

  useEffect(() => {
    if (workspaceId === null) {
      return;
    }
    const reconcile = (): void => {
      const state = useAppStore.getState();
      const stage = state.shellStage[workspaceId];
      if (stage === null || stage === undefined || state.sessions.length === 0) {
        return;
      }
      const known = new Set<string>([
        ...state.sessions.map((session) => session.id),
        ...Object.values(state.archivedSessions)
          .flat()
          .map((session) => session.id),
      ]);
      if (paneLeavesOf({ tree: stage }).some((leaf) => !known.has(leaf.id))) {
        void state.reconcileShellStage({
          workspaceId,
          liveIds: Array.from(known, (id) => brandId<SessionId>({ value: id })),
        });
      }
    };
    return useAppStore.subscribe(reconcile);
  }, [workspaceId]);
};
