import { CONFIRM_EXPIRED } from '../../../features/voice/confirmExpired';
import type { GetFn } from './types';

type Params = {
  readonly get: GetFn;
  readonly planId: string;
};

export const expirePlan = async ({ get, planId }: Params): Promise<void> => {
  await get().cancelPlan({ planId, reason: CONFIRM_EXPIRED });
  get().voiceListenTell({ note: { text: CONFIRM_EXPIRED, isFault: false } });
};
