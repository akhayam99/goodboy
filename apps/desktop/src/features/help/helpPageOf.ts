import type { ColumnPlace } from '../../shared/navigation/columnPlace';
import type { GuidePageId } from '../../shared/navigation/guidePages';
import type { StudioPlace } from '../../store/slices/navigation/studio';
import { MODELS_PAGE_SECTION } from '../settings/isModelsPage';
import { WORKFLOWS_PAGE_SECTION } from '../settings/workflowsPage';
import { appSectionOf } from '../settings/components/SettingsStudio/appSections';
import {
  APP_SECTION_GUIDE_PLACES,
  WORKSPACE_PAGE_GUIDE_PLACES,
} from '../settings/components/SettingsStudio/settingsGuidePlaces';
import { planPageOf, workspacePageOf } from '../settings/components/SettingsStudio/workspacePages';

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
    case 'impact':
      return 'impact';
    case 'settings':
      return settingsPageOf({ studio });
    case 'notifications':
      return 'notifications';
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
