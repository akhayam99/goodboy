import type { HandleTable } from '@goodboy/core/voice';
import type { WorkspaceId } from '@goodboy/types';
import type { RawArgs } from '../../../../commands/rawArgs';
import type { ResolvedValue } from '../../../../commands/resolvedArgs';
import type { AppStore } from '../../../../../store/store';
import type { UntrustedRead } from './untrustedRead';

export type PrivateLookParams = {
  readonly args: RawArgs;
  readonly state: AppStore;
  readonly handles: HandleTable<ResolvedValue>;
  readonly workspaceId: WorkspaceId;
  readonly now: number;
};

export type PrivateLook = (params: PrivateLookParams) => Promise<UntrustedRead>;
