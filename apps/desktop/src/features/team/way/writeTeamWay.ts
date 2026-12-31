import { useAppStore } from '../../../store';
import { TEAM_WAY_WRITES } from './TEAM_WAY_WRITES';
import { teamWayValueOf } from './teamWayValueOf';

type Params = {
  readonly key: string;
  readonly text: string;
};

type Written = {
  readonly before: string | null;
  readonly value: string;
};

export const writeTeamWay = ({ key, text }: Params): Promise<Written> =>
  TEAM_WAY_WRITES.run({
    key,
    task: async () => {
      const { loadSetting, saveSetting } = useAppStore.getState();
      const before = await loadSetting(key);
      const value = teamWayValueOf({ text });
      await saveSetting(key, value);
      return { before, value };
    },
  });
