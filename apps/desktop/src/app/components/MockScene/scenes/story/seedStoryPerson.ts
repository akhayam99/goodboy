import { SETTING_PROFILE_NAME } from '../../../../../features/settings/settings';
import { useAppStore } from '../../../../../store';

const STORY_PERSON = 'Dana R.';

export const seedStoryPerson = (): void =>
  useAppStore.setState((state) => ({
    settings: { ...state.settings, [SETTING_PROFILE_NAME]: STORY_PERSON },
  }));
