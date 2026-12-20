import { openWorkspacePage } from '../workspace/openWorkspacePage';

export const RUN_DEFAULTS_SECTION = 'general';

export const openRunDefaults = (): void => {
  openWorkspacePage({ section: RUN_DEFAULTS_SECTION });
};
