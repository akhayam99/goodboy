import { WORKFLOWS_PAGE_SECTION } from '../settings/workflowsPage';
import type { StudioPlace } from '../../store/slices/navigation/studio';
import type { ChangelogScreen } from './changelogScreens';
import { workspaceStudioOf } from '../workspace/workspaceStudioOf';

export type ResolveChangelogScreenOverlayParams = {
  readonly screen: ChangelogScreen;
};

export const resolveChangelogScreenOverlay = ({
  screen,
}: ResolveChangelogScreenOverlayParams): StudioPlace => {
  if (screen === 'workflows' || screen === 'workflows/steps') {
    return {
      kind: 'settings',
      focus: { scope: 'workspace', section: WORKFLOWS_PAGE_SECTION },
    };
  }
  if (screen === 'inbox') {
    return { kind: 'inbox', focus: null };
  }
  if (screen === 'notifications') {
    return { kind: 'notifications' };
  }
  if (screen === 'impact') {
    return { kind: 'impact', scope: null };
  }
  if (screen === 'settings/app') {
    return { kind: 'settings', focus: { scope: 'app' } };
  }
  if (screen === 'settings/app/storage') {
    return { kind: 'settings', focus: { scope: 'app', section: 'storage' } };
  }
  if (screen === 'connections' || screen === 'settings/providers' || screen === 'settings/tools') {
    return { kind: 'connections', focus: null };
  }
  if (screen === 'settings/workspace/projects') {
    return workspaceStudioOf({ section: 'projects' });
  }
  if (screen === 'settings/workspace/review-replies') {
    return workspaceStudioOf({ section: 'review-replies' });
  }
  const exhaustive: never = screen;
  throw new Error(`unhandled changelog screen: ${String(exhaustive)}`);
};
