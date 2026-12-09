import { useEffect, useState } from 'react';
import { useAppStore } from '../../../store';
import { SETTING_SHELL_TOUR } from '../../../features/settings/settings';
import { CHECK_STATE } from '../../../store/slices/notifications/errorRecovery';
import { shellTourStateOf } from './shellTourStateOf';

type ShellTour = {
  readonly isVisible: boolean;
  readonly isLayoutUnread: boolean;
  readonly error: string | null;
  readonly dismiss: () => void;
};

export const useShellTour = (): ShellTour => {
  const stored = useAppStore((state) => state.settings[SETTING_SHELL_TOUR]);
  const isHydrated = useAppStore((state) => state.changelogSeenHydrated);
  const seenVersion = useAppStore((state) => state.changelogSeenVersion);
  const isLayoutUnread = useAppStore((state) => state.isShellLayoutUnread);
  const saveSetting = useAppStore((state) => state.saveSetting);
  const reportError = useAppStore((state) => state.reportError);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isHydrated) {
      return;
    }
    const state = shellTourStateOf({ stored, seenVersion });
    if (state === null) {
      return;
    }
    saveSetting(SETTING_SHELL_TOUR, state).catch((cause: unknown) =>
      reportError({
        recovery: CHECK_STATE,
        title: "Couldn't save what moved in this update",
        error: cause,
        severity: 'warning',
      }),
    );
  }, [isHydrated, stored, seenVersion, saveSetting, reportError]);

  const dismiss = (): void => {
    setError(null);
    saveSetting(SETTING_SHELL_TOUR, 'seen')
      .then(() => useAppStore.setState({ isShellLayoutUnread: false }))
      .catch(() => setError("Couldn't save that. Try again."));
  };

  return { isVisible: stored === 'due' || isLayoutUnread, isLayoutUnread, error, dismiss };
};
