import { switchContrast, useContrastStore } from '../../../shared/lib/contrast';
import { NAMES } from '../../../shared/utils/names';
import { CALL_CHIP_LABEL } from '../../settings/callChipHelp';
import { REPLY_IN_CALLS_ROW } from '../../settings/replyInCallsRow';
import type { SystemThing } from '../../../shared/platform/offers';
import { hasReplyVoiceOf } from '../../voice/reply/hasReplyVoiceOf';
import { isReplyInCallsOn } from '../../voice/reply/isReplyInCallsOn';
import { isReplyVoiceOn } from '../../voice/reply/isReplyVoiceOn';
import { useAwayAlertsStore } from '../../notifications/away/awayAlertsStore';
import {
  SETTING_TERMINAL_PLAIN_RENDERER,
  SETTING_UPDATER_AUTO_DOWNLOAD,
} from '../../settings/settings';
import type { AppStore } from '../../../store/store';
import type { VoiceSetting } from './voiceSetting';
import { computerWord } from '../../../shared/platform/computerWord';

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
  readonly needs?: SystemThing;
  readonly read: (params: ReadParams) => boolean;
  readonly write: (params: WriteParams) => Promise<void>;
};

const NOT_STORED = `This ${computerWord()} did not keep the change.`;

const NO_REPLY_VOICE = `This ${computerWord()} has no voice for the answers.`;
const REPLY_VOICE_OFF = `Turn on ${NAMES.replyVoice} in Settings first.`;

const flagWord = ({ isOn }: FlagParams): string => (isOn ? 'on' : 'off');

const keepOrThrow = ({ isKept }: KeptParams): void => {
  if (!isKept) {
    throw new Error(NOT_STORED);
  }
};

const storedFlag = ({ state, key }: StoredParams): boolean => state.settings[key] !== 'false';

const saveFlag = ({ state, key, value }: StoredWriteParams): Promise<void> =>
  state.saveSetting(key, value);

const switchOf = ({ key, label, needs, read, write }: SwitchParams): VoiceSetting => ({
  key,
  label,
  ...(needs !== undefined && { needs }),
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
    needs: 'iconNumber',
    read: () => useAwayAlertsStore.getState().isBadgeOn,
    write: async ({ isOn }) =>
      keepOrThrow({ isKept: useAwayAlertsStore.getState().setBadge({ isOn }) }),
  }),
  switchOf({
    key: 'callChip',
    label: CALL_CHIP_LABEL,
    read: () => useAwayAlertsStore.getState().isCallChipOn,
    write: async ({ isOn }) =>
      keepOrThrow({ isKept: useAwayAlertsStore.getState().setCallChip({ isOn }) }),
  }),
  {
    ...switchOf({
      key: 'replyInCalls',
      label: REPLY_IN_CALLS_ROW.label,
      needs: 'replyVoice',
      read: ({ state }) => isReplyInCallsOn({ state }),
      write: async ({ state, isOn }) =>
        keepOrThrow({ isKept: await state.setReplyInCalls({ isOn }) }),
    }),
    blockedFrom: ({ state, value }) => {
      if (value === 'off') {
        return null;
      }
      if (!hasReplyVoiceOf({ state })) {
        return NO_REPLY_VOICE;
      }
      return isReplyVoiceOn({ state }) ? null : REPLY_VOICE_OFF;
    },
  },
  switchOf({
    key: 'contrast',
    label: 'More contrast',
    read: () => useContrastStore.getState().isSwitchOn,
    write: async ({ isOn }) => switchContrast({ isOn }),
  }),
  switchOf({
    key: 'plainTerminal',
    label: 'Draw it in a simpler way',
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
