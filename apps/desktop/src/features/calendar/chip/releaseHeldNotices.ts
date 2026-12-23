import type { WorkspaceId } from '@goodboy/types';
import type { AwayBanner } from '../../notifications/away/awayBannersOf';
import { useAwayAlertsStore } from '../../notifications/away/awayAlertsStore';
import { showAwayBanner } from '../../notifications/away/showAwayBanner';
import { isAnyWindowFocused } from '../../workspace/window';

type Params = {
  readonly held: ReadonlyArray<AwayBanner>;
  readonly workspaceId: WorkspaceId | null;
};

export const releaseHeldNotices = async ({ held, workspaceId }: Params): Promise<void> => {
  if (held.length === 0 || workspaceId === null) {
    return;
  }
  if (useAwayAlertsStore.getState().bannerChoice !== 'on' || (await isAnyWindowFocused())) {
    return;
  }
  for (const banner of held) {
    await showAwayBanner({ banner, workspaceId });
  }
};
