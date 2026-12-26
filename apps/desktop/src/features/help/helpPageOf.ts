import type { ColumnPlace } from '../../shared/navigation/columnPlace';
import type { GuidePageId } from '../../shared/navigation/guidePages';
import type { StudioPlace } from '../../store/slices/navigation/studio';
import { appSectionOf } from '../settings/pages/appSections';
import {
  APP_SECTION_GUIDE_PLACES,
  RULES_SECTION_GUIDE_PLACES,
} from '../settings/pages/settingsGuidePlaces';
import { rulesSectionEntryOf } from '../workspace/rulesSection';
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
  return 'settings';
};

const workspacePageGuideOf = ({ studio }: SettingsParams): GuidePageId => {
  if (studio?.kind !== 'workspace') {
    return 'settingsProjects';
  }
  const tab = workspaceTabOf({ tab: studio.tab });
  if (tab === 'models') {
    return 'settingsModels';
  }
  if (tab === 'workflows') {
    return 'workflows';
  }
  if (tab === 'rules') {
    return RULES_SECTION_GUIDE_PLACES[rulesSectionEntryOf({ section: studio.section }).id];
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
    case 'mail':
      return 'mail';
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
