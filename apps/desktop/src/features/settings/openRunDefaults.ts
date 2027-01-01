import { openWorkspacePage } from '../workspace/openWorkspacePage';

export const RUN_DEFAULTS_SECTION = 'limits';

export const openRunDefaults = (): void => {
  openWorkspacePage({ section: RUN_DEFAULTS_SECTION });
};
