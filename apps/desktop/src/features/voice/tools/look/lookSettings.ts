import type { WorkspaceId } from '@goodboy/types';
import type { AppStore } from '../../../../store/store';
import { THEME_CHOICES, type ThemePreference } from '../../../../shared/lib/theme';
import { VOICE_SETTINGS } from '../../../commands/map/voiceSettings';

type Params = {
  readonly theme: ThemePreference;
  readonly state: AppStore;
  readonly workspaceId: WorkspaceId | null;
};

export const lookSettings = ({ theme, state, workspaceId }: Params) => ({
  settings: [
    { name: 'theme', value: theme, choices: THEME_CHOICES },
    ...VOICE_SETTINGS.map((setting) => ({
      name: setting.key,
      label: setting.label,
      value: setting.read({ state, workspaceId }),
      choices: setting.options,
    })),
  ],
});
