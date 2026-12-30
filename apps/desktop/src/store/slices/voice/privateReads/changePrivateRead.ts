import { consentAfter } from '../../../../features/voice/privateReads/consentAfter';
import { consentTextOf } from '../../../../features/voice/privateReads/consentTextOf';
import { readConsentOf } from '../../../../features/voice/privateReads/readConsentOf';
import { NOTHING_CHANGED } from '../../notifications/errorRecovery';
import type { ChangePrivateReadParams, GetFn } from '../types';

type Deps = {
  readonly get: GetFn;
};

const MAX_ATTEMPTS = 3;
const CHANGED_ELSEWHERE = 'Another window changed it at the same time. Look at it and try again.';

export const changePrivateRead =
  ({ get }: Deps) =>
  async ({ settingKey, change }: ChangePrivateReadParams): Promise<boolean> => {
    const attempts = change.kind === 'off' || change.kind === 'refuse' ? MAX_ATTEMPTS : 1;
    try {
      for (let tries = 0; tries < attempts; tries += 1) {
        const expected = await get().loadSetting(settingKey);
        const consent = consentAfter({ consent: readConsentOf({ raw: expected }), change });
        const value = consentTextOf({ consent });
        if (await get().swapSetting({ key: settingKey, expected, value })) {
          return true;
        }
      }
      await get().loadSetting(settingKey);
      throw new Error(CHANGED_ELSEWHERE);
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
