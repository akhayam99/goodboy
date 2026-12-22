import { switchContrast, useContrastStore } from '../../../shared/lib/contrast';
import { NAMES } from '../../../shared/utils/names';
import { useAwayAlertsStore } from '../../notifications/away/awayAlertsStore';
import {
  SETTING_TERMINAL_EXIT_STATUS,
  SETTING_TERMINAL_PLAIN_RENDERER,
  SETTING_UPDATER_AUTO_DOWNLOAD,
} from '../../settings/settings';
import type { AppStore } from '../../../store/store';
import type { VoiceSetting } from './voiceSetting';

type FlagParams = {
  readonly isOn: boolean;
};

type StoredParams = {
  readonly state: AppStore;
  readonly key: string;
};

type StoredWriteParams = StoredParams & {
  readonly value: string;
};

type ReadParams = {
  readonly state: AppStore;
};

type WriteParams = ReadParams & {
  readonly isOn: boolean;
};

type KeptParams = {
  readonly isKept: boolean;
};

type SwitchParams = {
  readonly key: string;
  readonly label: string;
  readonly read: (params: ReadParams) => boolean;
  readonly write: (params: WriteParams) => Promise<void>;
};

const NOT_STORED = 'This Mac did not keep the change.';

const flagWord = ({ isOn }: FlagParams): string => (isOn ? 'on' : 'off');

const keepOrThrow = ({ isKept }: KeptParams): void => {
  if (!isKept) {
    throw new Error(NOT_STORED);
  }
};

const storedFlag = ({ state, key }: StoredParams): boolean => state.settings[key] !== 'false';

const saveFlag = ({ state, key, value }: StoredWriteParams): Promise<void> =>
  state.saveSetting(key, value);

const switchOf = ({ key, label, read, write }: SwitchParams): VoiceSetting => ({
  key,
  label,
  scope: 'app',
  shouldAsk: false,
  options: ['on', 'off'],
  read: ({ state }) => flagWord({ isOn: read({ state }) }),
  write: ({ state, value }) => write({ state, isOn: value === 'on' }),
});

export const APP_VOICE_SETTINGS: ReadonlyArray<VoiceSetting> = [
  switchOf({
    key: 'awayBanner',
    label: NAMES.bannerWhenAway,
    read: () => useAwayAlertsStore.getState().bannerChoice === 'on',
    write: async ({ isOn }) =>
      keepOrThrow({
        isKept: useAwayAlertsStore.getState().setBannerChoice({ choice: isOn ? 'on' : 'off' }),
      }),
  }),
  switchOf({
    key: 'dockBadge',
    label: 'Dock badge',
    read: () => useAwayAlertsStore.getState().isBadgeOn,
    write: async ({ isOn }) =>
      keepOrThrow({ isKept: useAwayAlertsStore.getState().setBadge({ isOn }) }),
  }),
  switchOf({
    key: 'callChip',
    label: 'Call chip',
    read: () => useAwayAlertsStore.getState().isCallChipOn,
    write: async ({ isOn }) =>
      keepOrThrow({ isKept: useAwayAlertsStore.getState().setCallChip({ isOn }) }),
  }),
  switchOf({
    key: 'contrast',
    label: 'More contrast',
    read: () => useContrastStore.getState().isSwitchOn,
    write: async ({ isOn }) => switchContrast({ isOn }),
  }),
  switchOf({
    key: 'commandStatus',
    label: NAMES.commandStatus,
    read: ({ state }) => storedFlag({ state, key: SETTING_TERMINAL_EXIT_STATUS }),
    write: ({ state, isOn }) =>
      saveFlag({ state, key: SETTING_TERMINAL_EXIT_STATUS, value: isOn ? 'true' : 'false' }),
  }),
  switchOf({
    key: 'plainTerminal',
    label: 'Simple drawing',
    read: ({ state }) => state.settings[SETTING_TERMINAL_PLAIN_RENDERER] === 'true',
    write: ({ state, isOn }) =>
      saveFlag({ state, key: SETTING_TERMINAL_PLAIN_RENDERER, value: isOn ? 'true' : 'false' }),
  }),
  switchOf({
    key: 'backgroundDownload',
    label: 'Download in background',
    read: ({ state }) => storedFlag({ state, key: SETTING_UPDATER_AUTO_DOWNLOAD }),
    write: ({ state, isOn }) =>
      saveFlag({ state, key: SETTING_UPDATER_AUTO_DOWNLOAD, value: isOn ? 'true' : 'false' }),
  }),
];
