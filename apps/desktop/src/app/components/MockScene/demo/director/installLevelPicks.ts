import { setWorkspaceValue } from '@goodboy/db';
import { tauriDatabase } from '../../../../../shared/lib/db';
import type { AppStore } from '../../../../../store/store';
import { parseAutoLevelSetting } from '../../../../../store/runtime/auto/level/parseAutoLevelSetting';
import type { DirectorStore } from './directorTypes';

type Params = {
  readonly store: DirectorStore;
};

const LEVEL_KEY = 'auto.level';

export const installLevelPicks = ({ store }: Params): void => {
  const changeAutoLevel: AppStore['changeAutoLevel'] = async ({
    workspaceId,
    sessionId,
    level,
  }) => {
    const state = store.getState();
    const current = parseAutoLevelSetting({
      raw: state.workspaceValues[workspaceId]?.[LEVEL_KEY] ?? null,
    });
    const next =
      sessionId === null
        ? { ...current, defaultLevel: level }
        : { ...current, sessions: { ...current.sessions, [sessionId]: level } };
    await setWorkspaceValue({
      db: tauriDatabase,
      workspaceId,
      key: LEVEL_KEY,
      value: JSON.stringify(next),
    });
    await state.loadWorkspaceValue({ workspaceId, key: LEVEL_KEY });
  };
  store.setState({ changeAutoLevel });
};
