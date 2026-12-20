import type { Tone } from '@goodboy/ui';
import type { AppStore } from '../../../../store/store';
import { storageAttention } from '../../../../store/slices/storage/selectStorageAttention';

export type RailSubtitles = {
  readonly updatesText: string | undefined;
  readonly updatesTone: Tone | undefined;
  readonly storageText: string | undefined;
  readonly storageTone: Tone | undefined;
};

export type RailSubtitleState = Pick<
  AppStore,
  'updaterStatus' | 'storageFolders' | 'terminalTabs' | 'settings' | 'storageStats'
>;

type Params = {
  readonly state: RailSubtitleState;
  readonly nowMs: number;
};

export const railSubtitles = ({ state, nowMs }: Params): RailSubtitles => {
  const storage = storageAttention({ state, nowMs });
  const storageText = storage?.label;
  const storageTone = storage?.tone;

  return {
    updatesText: state.updaterStatus === 'available' ? 'Update available' : undefined,
    updatesTone: state.updaterStatus === 'available' ? 'info' : undefined,
    storageText,
    storageTone,
  };
};
