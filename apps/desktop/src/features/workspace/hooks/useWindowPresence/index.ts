import { useEffect } from 'react';
import { useAppStore } from '../../../../store';
import {
  announcePresence,
  listenPresence,
  notifyWindowClosing,
  onWindowClose,
  requestPresence,
} from '../../window';

const ANSWERS_WITHIN_MS = 3_000;

export const useWindowPresence = (): void => {
  const currentWorkspaceId = useAppStore((s) => s.currentWorkspaceId);

  useEffect(() => {
    let active = true;
    let unlisten: (() => void) | undefined;
    let unlistenClose: (() => void) | undefined;
    let known: ReturnType<typeof setTimeout> | undefined;

    void (async () => {
      const off = await listenPresence({
        onPresence: (p) => useAppStore.getState().setWindowPresence(p.label, p.workspaceId),
        onRequest: () => void announcePresence(useAppStore.getState().currentWorkspaceId),
        onClosing: (label) => useAppStore.getState().removeWindowPresence(label),
      });
      if (!active) {
        off();
        return;
      }
      unlisten = off;
      await requestPresence();
      if (active) {
        known = setTimeout(
          () => useAppStore.setState({ isPresenceKnown: true }),
          ANSWERS_WITHIN_MS,
        );
      }
    })();

    void onWindowClose(() => void notifyWindowClosing()).then((off) => {
      if (!active) {
        off();
        return;
      }
      unlistenClose = off;
    });

    return () => {
      active = false;
      clearTimeout(known);
      unlisten?.();
      unlistenClose?.();
    };
  }, []);

  useEffect(() => {
    void announcePresence(currentWorkspaceId);
  }, [currentWorkspaceId]);
};
