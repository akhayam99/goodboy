import { useMemo } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useNow } from '../../../../shared/hooks/useNow';
import { useAppStore } from '../../../../store';
import {
  railSubtitles,
  type RailSubtitleState,
} from '../../components/SettingsStudio/railSubtitles';
import type { SettingsStatus } from '../../components/SettingsStudio/settingsDirectory';

const STATUS_CLOCK_MS = 60_000;

export const useSettingsStatus = (): SettingsStatus => {
  const nowMs = useNow(STATUS_CLOCK_MS);
  const state = useAppStore(
    useShallow((store): RailSubtitleState => ({
      updaterStatus: store.updaterStatus,
      storageFolders: store.storageFolders,
      terminalTabs: store.terminalTabs,
      settings: store.settings,
      storageStats: store.storageStats,
    })),
  );

  const subtitles = useMemo(() => railSubtitles({ state, nowMs }), [state, nowMs]);

  return useMemo(() => ({ subtitles }), [subtitles]);
};
