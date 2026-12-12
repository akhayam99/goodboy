import { Moon, Sun } from '@goodboy/ui/icons';
import { IconButton } from '@goodboy/ui';
import { switchTheme, useAppliedTheme } from '../../../../shared/lib/theme';

export const ThemeToggle = () => {
  const isDark = useAppliedTheme() === 'dark';
  const label = isDark ? 'Switch to light theme' : 'Switch to dark theme';
  return (
    <IconButton
      icon={isDark ? Sun : Moon}
      label={label}
      tooltip={label}
      size="sm"
      variant="ghost"
      data-theme-toggle=""
      onClick={() => switchTheme({ to: isDark ? 'light' : 'dark' })}
    />
  );
};
