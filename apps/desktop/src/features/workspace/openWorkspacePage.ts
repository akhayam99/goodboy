import { useAppStore } from '../../store';
import type { SettingsFlow } from '../settings/settingsFocus';
import { workspaceStudioOf } from './workspaceStudioOf';

type Params = {
  readonly section?: string | null;
  readonly row?: string | null;
  readonly flow?: SettingsFlow | null;
  readonly isReplace?: boolean;
};

export const openWorkspacePage = ({ section, row, flow, isReplace = false }: Params = {}): void => {
  useAppStore.getState().navigate({
    studio: workspaceStudioOf({ section, row, flow }),
    ...(isReplace && { mode: 'replace' }),
  });
};
