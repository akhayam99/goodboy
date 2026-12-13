import { Moon, Sun } from '@goodboy/ui/icons';
import { Switch, Tooltip } from '@goodboy/ui';
import { switchTheme, useAppliedTheme } from '../../../../shared/lib/theme';

const THEME_ICONS = { on: Moon, off: Sun };

export const ThemeToggle = () => {
  const isDark = useAppliedTheme() === 'dark';
  return (
    <Tooltip content="Dark theme">
      <Switch
        ariaLabel="Dark theme"
        checked={isDark}
        icons={THEME_ICONS}
        onChange={(isOn) => switchTheme({ to: isOn ? 'dark' : 'light' })}
      />
    </Tooltip>
  );
};
