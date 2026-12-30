import { useEffect } from 'react';
import { useAppStore } from '../../../store';
import { CHECK_STATE } from '../../../store/slices/notifications/errorRecovery';
import type { TargetChannel, WindowTarget } from '../../lib/createTargetChannel';

type LandParams<Target> = {
  readonly target: Target;
  readonly isFreshOpen: boolean;
};

type Params<Target extends WindowTarget> = {
  readonly channel: TargetChannel<Target>;
  readonly land: (params: LandParams<Target>) => Promise<unknown>;
  readonly failedTitle: string;
};

type TakeParams<Target extends WindowTarget> = Params<Target> & {
  readonly isFreshOpen: boolean;
};

const takeAndLand = <Target extends WindowTarget>({
  channel,
  land,
  failedTitle,
  isFreshOpen,
}: TakeParams<Target>): void => {
  const state = useAppStore.getState();
  const workspaceId = state.currentWorkspaceId;
  if (workspaceId === null || !state.boardReady || state.switchingToWorkspaceId !== null) {
    return;
  }
  const target = channel.take({ workspaceId, now: Date.now() });
  if (target === null) {
    return;
  }
  land({ target, isFreshOpen }).catch((error: unknown) => {
    void useAppStore.getState().reportError({ recovery: CHECK_STATE, title: failedTitle, error });
  });
};

export const useWindowTargets = <Target extends WindowTarget>({
  channel,
  land,
  failedTitle,
}: Params<Target>): void => {
  const isReady = useAppStore(
    (state) =>
      state.currentWorkspaceId !== null &&
      state.boardReady &&
      state.switchingToWorkspaceId === null,
  );

  useEffect(() => {
    if (isReady) {
      takeAndLand({ channel, land, failedTitle, isFreshOpen: true });
    }
  }, [channel, failedTitle, isReady, land]);

  useEffect(() => {
    let off: () => void = () => undefined;
    let isLive = true;
    channel
      .listen({ onSent: () => takeAndLand({ channel, land, failedTitle, isFreshOpen: false }) })
      .then((unlisten) => {
        if (!isLive) {
          unlisten();
          return;
        }
        off = unlisten;
      })
      .catch((error: unknown) => {
        void useAppStore.getState().reportError({
          recovery: CHECK_STATE,
          title: "Couldn't listen for notification clicks",
          error,
        });
      });
    return () => {
      isLive = false;
      off();
    };
  }, [channel, failedTitle, land]);
};
