import type { Session } from '@goodboy/types';
import { useAppStore } from '../../../../../../store';
import { NOW, SESSION, seedActivityRunScene } from '../../activityRunSeed';
import { seedShellChrome } from '../../shellChrome';

export const seedChrome = (): Session => {
  seedActivityRunScene();
  useAppStore.setState((state) => ({
    mountGithub: Object.fromEntries(
      Object.entries(state.mountGithub).map(([mountId, github]) => [
        mountId,
        { ...github, pr: null, prs: [], detail: null },
      ]),
    ),
  }));
  seedShellChrome({
    session: SESSION,
    siblings: [],
    branches: {},
    telemetryAt: NOW,
    lens: null,
  });
  return SESSION;
};
