import type { SessionId } from '@goodboy/types';
import { useAppStore } from '../../store';
import { SETTING_SIDEBAR_HIDDEN } from './settings';

type Params = {
  readonly sessionId: SessionId | null;
};

export const resetShellLayout = async ({ sessionId }: Params): Promise<void> => {
  const state = useAppStore.getState();
  await state.saveSetting(SETTING_SIDEBAR_HIDDEN, '0');
  await state.resetDockGrid({ sessionId });
};
