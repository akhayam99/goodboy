import type { HandleTable } from '@goodboy/core/voice';
import type { ResolvedValue } from '../../../commands/resolvedArgs';
import type { AppStore } from '../../../../store/store';

export type LookBase = {
  readonly state: AppStore;
  readonly handles: HandleTable<ResolvedValue>;
};

export type LookParams = LookBase & {
  readonly now: number;
};
