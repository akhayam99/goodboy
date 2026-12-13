import { Moon, Sun } from '@goodboy/ui/icons';
import { Switch } from '@goodboy/ui';
import { switchTheme, useAppliedTheme } from '../../../../shared/lib/theme';

const THEME_ICONS = { on: Moon, off: Sun };

export const ThemeToggle = () => {
  const isDark = useAppliedTheme() === 'dark';
  return (
    <Switch
      ariaLabel="Dark theme"
      tooltip="Dark theme"
      checked={isDark}
      icons={THEME_ICONS}
      onChange={(isOn) => switchTheme({ to: isOn ? 'dark' : 'light' })}
    />
  );
};
