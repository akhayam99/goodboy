import { switchTheme, useThemeStore, type ThemePreference } from '../../../shared/lib/theme';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';

type ThemeArgs = {
  readonly theme: ThemePreference;
};

const THEME_CHOICES: ReadonlyArray<ThemePreference> = ['light', 'dark', 'system'];

export const THEME_SET: AnyVoiceCommand = commandFromStoreWrite<ThemeArgs>({
  command: {
    id: 'theme.set',
    area: 'look',
    page: 'anywhere',
    args: { theme: { kind: 'choice', choices: THEME_CHOICES } },
    effect: 'write',
    risk: 'reversible',
    undo: { inverse: 'theme.set' },
    phrases: {
      it: ['modalità scura', 'passa al tema chiaro', 'tema scuro'],
      en: ['dark mode', 'switch to the dark theme', 'light theme please'],
    },
    restoredText: 'Theme restored',
    pre: () => null,
    describe: ({ args }) => `Switch to the ${args.theme} theme`,
    run: async ({ args }) => {
      const previous = useThemeStore.getState().preference;
      switchTheme({ to: args.theme });
      return {
        isOk: true,
        touched: [{ kind: 'setting', id: 'theme' }],
        inverse: { args: { theme: previous } },
      };
    },
  },
});
