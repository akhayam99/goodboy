import { consentAfter } from '../../../../features/voice/privateReads/consentAfter';
import { consentTextOf } from '../../../../features/voice/privateReads/consentTextOf';
import { readConsentOf } from '../../../../features/voice/privateReads/readConsentOf';
import { NOTHING_CHANGED } from '../../notifications/errorRecovery';
import type { ChangePrivateReadParams, GetFn } from '../types';

type Deps = {
  readonly get: GetFn;
};

export const changePrivateRead =
  ({ get }: Deps) =>
  async ({ settingKey, change }: ChangePrivateReadParams): Promise<boolean> => {
    try {
      const consent = readConsentOf({ raw: await get().loadSetting(settingKey) });
      await get().saveSetting(
        settingKey,
        consentTextOf({ consent: consentAfter({ consent, change }) }),
      );
      return true;
    } catch (error: unknown) {
      void get().reportError({
        title: "Couldn't save what Fido can read",
        error,
        recovery: NOTHING_CHANGED,
        coalesceKey: 'voice-private-read',
      });
      return false;
    }
  };
