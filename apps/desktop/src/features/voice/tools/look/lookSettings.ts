import { THEME_CHOICES, type ThemePreference } from '../../../../shared/lib/theme';

type Params = {
  readonly theme: ThemePreference;
};

export const lookSettings = ({ theme }: Params) => ({
  settings: [{ name: 'theme', value: theme, choices: THEME_CHOICES }],
});
