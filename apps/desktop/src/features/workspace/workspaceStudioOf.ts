import type { StudioPlace } from '../../store/slices/navigation/studio';
import type { SettingsFlow } from '../settings/settingsFocus';
import { workspaceAddressOf } from './workspaceAddressOf';

type Params = {
  readonly section?: string | null;
  readonly row?: string | null;
  readonly flow?: SettingsFlow | null;
};

type WorkspaceStudio = Extract<StudioPlace, { readonly kind: 'workspace' }>;

export const workspaceStudioOf = ({ section, row, flow }: Params = {}): WorkspaceStudio => {
  const address = workspaceAddressOf({ section });
  return {
    kind: 'workspace',
    tab: address.tab,
    section: address.section,
    ...(row != null && { row }),
    ...(flow != null && { flow }),
  };
};
