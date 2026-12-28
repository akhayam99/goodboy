import type { WorkspaceId } from '@goodboy/types';
import type { AppStore } from '../../../store/store';

export type VoiceSettingReadParams = {
  readonly state: AppStore;
  readonly workspaceId: WorkspaceId | null;
};

export type VoiceSettingWriteParams = VoiceSettingReadParams & {
  readonly value: string;
};

export type VoiceSetting = {
  readonly key: string;
  readonly label: string;
  readonly scope: 'app' | 'workspace';
  readonly shouldAsk: boolean;
  readonly options: ReadonlyArray<string>;
  readonly blockedFrom?: (params: VoiceSettingWriteParams) => string | null;
  readonly read: (params: VoiceSettingReadParams) => string;
  readonly write: (params: VoiceSettingWriteParams) => Promise<void>;
};
