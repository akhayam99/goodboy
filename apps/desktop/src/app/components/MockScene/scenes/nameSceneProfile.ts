import { useAppStore } from '../../../../store';
import { SETTING_PROFILE_NAME } from '../../../../features/settings/settings';

export const SCENE_PROFILE_NAME = 'Robin Hale';

const fillProfileName = (): void => {
  const { settings } = useAppStore.getState();
  if (settings[SETTING_PROFILE_NAME] != null) {
    return;
  }
  useAppStore.setState({ settings: { ...settings, [SETTING_PROFILE_NAME]: SCENE_PROFILE_NAME } });
};

export const nameSceneProfile = (): void => {
  fillProfileName();
  useAppStore.subscribe(fillProfileName);
};
