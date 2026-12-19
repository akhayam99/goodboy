import type { ColumnPlace } from '../../shared/navigation/columnPlace';
import type { GuidePageId } from '../../shared/navigation/guidePages';
import type { StudioPlace } from '../../store/slices/navigation/studio';
import { MODELS_PAGE_SECTION } from '../settings/isModelsPage';
import { WORKFLOWS_PAGE_SECTION } from '../settings/workflowsPage';
import { appSectionOf } from '../settings/pages/appSections';
import {
  APP_SECTION_GUIDE_PLACES,
  WORKSPACE_PAGE_GUIDE_PLACES,
} from '../settings/pages/settingsGuidePlaces';
import { planPageOf, workspacePageOf } from '../settings/pages/workspacePages';
import { workspaceTabOf } from '../workspace/workspaceTab';

type Params = {
  readonly place: ColumnPlace;
  readonly studio: StudioPlace | null;
};

type SettingsParams = {
  readonly studio: StudioPlace | null;
};

const settingsPageOf = ({ studio }: SettingsParams): GuidePageId => {
  if (studio?.kind !== 'settings') {
    return 'settings';
  }
  const { scope, section } = studio.focus;
  if (scope === 'app') {
    return APP_SECTION_GUIDE_PLACES[appSectionOf({ section })];
  }
  if (scope === 'home') {
    return 'settings';
  }
  const page = workspacePageOf({ section });
  if (page === MODELS_PAGE_SECTION) {
    return 'settingsModels';
  }
  if (page === WORKFLOWS_PAGE_SECTION) {
    return 'workflows';
  }
  return WORKSPACE_PAGE_GUIDE_PLACES[planPageOf({ section })];
};

const workspacePageGuideOf = ({ studio }: SettingsParams): GuidePageId => {
  const tab = studio?.kind === 'workspace' ? workspaceTabOf({ tab: studio.tab }) : null;
  if (tab === 'models') {
    return 'settingsModels';
  }
  if (tab === 'workflows') {
    return 'workflows';
  }
  return 'settingsProjects';
};

export const helpPageOf = ({ place, studio }: Params): GuidePageId | null => {
  switch (place) {
    case 'home':
      return 'home';
    case 'board':
      return 'board';
    case 'inbox':
      return 'inbox';
    case 'chat':
      return 'chat';
    case 'calendar':
      return 'calendar';
    case 'yourList':
      return 'yourList';
    case 'calendarMeeting':
      return 'meetings';
    case 'connections':
      return 'connections';
    case 'workspacePage':
      return workspacePageGuideOf({ studio });
    case 'impact':
      return 'impact';
    case 'settings':
      return settingsPageOf({ studio });
    case 'notifications':
      return 'notifications';
    case 'voice':
    case 'help':
    case 'new':
    case 'addWorkspace':
    case null:
      return null;
    default: {
      const unreachable: never = place;
      return unreachable;
    }
  }
};
