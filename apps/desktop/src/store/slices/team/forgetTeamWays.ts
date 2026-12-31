import { forgetLeftSlackSettings } from '@goodboy/db/forget-left-slack-settings';
import { TEAM_WAY_KEY } from '../../../features/team/way/TEAM_WAY_KEY';
import { tauriDatabase } from '../../../shared/lib/db';
import type { SliceDeps } from '../../slice-types';
import { CHECK_STATE } from '../notifications/errorRecovery';

export const forgetTeamWays = ({ set, get }: SliceDeps) => {
  return async (): Promise<void> => {
    let kept: ReadonlyArray<string>;
    try {
      kept = await forgetLeftSlackSettings({ db: tauriDatabase, prefix: TEAM_WAY_KEY });
    } catch (error: unknown) {
      void get().reportError({
        recovery: CHECK_STATE,
        title: "Couldn't forget how you write in Slack",
        error,
        severity: 'warning',
      });
      return;
    }
    set(({ settings }) => ({
      settings: Object.fromEntries(
        Object.entries(settings).filter(
          ([key]) => !key.startsWith(TEAM_WAY_KEY) || kept.includes(key),
        ),
      ),
    }));
  };
};
