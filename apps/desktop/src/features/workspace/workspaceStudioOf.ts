import type { StudioPlace } from '../../store/slices/navigation/studio';
import type { SettingsFlow } from '../settings/settingsFocus';
import { isAboutYouSection } from './isAboutYouSection';
import { rulesSectionOfRow } from './rulesSectionOfRow';
import { workspaceAddressOf } from './workspaceAddressOf';

type Params = {
  readonly section?: string | null;
  readonly row?: string | null;
  readonly flow?: SettingsFlow | null;
};

type WorkspaceStudio = Extract<StudioPlace, { readonly kind: 'workspace' | 'settings' }>;

export const workspaceStudioOf = ({
  section,
  row: askedRow,
  flow,
}: Params = {}): WorkspaceStudio => {
  if (isAboutYouSection({ section })) {
    return {
      kind: 'settings',
      focus: {
        scope: 'app',
        section: 'about-you',
        ...(askedRow != null && { row: askedRow }),
      },
    };
  }
  const address = workspaceAddressOf({ section });
  const row = askedRow ?? address.row;
  const home = rulesSectionOfRow({ row });
  return {
    kind: 'workspace',
    tab: address.tab,
    section: address.tab === 'rules' ? (home ?? address.section) : address.section,
    ...(row != null && { row }),
    ...(flow != null && { flow }),
  };
};
