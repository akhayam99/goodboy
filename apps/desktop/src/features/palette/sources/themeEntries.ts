import { CONCEPT_ICONS } from '../../../shared/components/conceptIcons';
import type { ThemePreference } from '../../../shared/lib/theme';
import { NAMES, formerNamesOf } from '../../../shared/utils/names';
import type { PaletteEntry, PaletteStep } from '../types';

type Params = {
  readonly current: ThemePreference;
  readonly choose: (params: ChooseParams) => void;
};

type ChooseParams = {
  readonly to: ThemePreference;
};

const THEME_CHOICES: ReadonlyArray<readonly [ThemePreference, string]> = [
  ['dark', 'Dark'],
  ['light', 'Light'],
  ['system', 'System'],
];

type LabelParams = {
  readonly preference: ThemePreference;
};

const themeLabelOf = ({ preference }: LabelParams): string =>
  THEME_CHOICES.find(([choice]) => choice === preference)?.[1] ?? preference;

export const themeEntries = ({ current, choose }: Params): ReadonlyArray<PaletteEntry> => {
  const step: PaletteStep = {
    title: NAMES.theme,
    placeholder: 'Pick a theme',
    entries: THEME_CHOICES.map(([choice, label]) => ({
      key: `action:theme-${choice}`,
      label,
      kind: 'action',
      group: 'action',
      icon: CONCEPT_ICONS.appearance,
      secondary: [`${NAMES.theme} ${choice}`, ...formerNamesOf(NAMES.theme)],
      ...(choice === current && { detail: 'Current' }),
      run: () => choose({ to: choice }),
    })),
  };
  return [
    {
      key: 'action:theme',
      label: NAMES.theme,
      kind: 'action',
      group: 'action',
      icon: CONCEPT_ICONS.appearance,
      detail: themeLabelOf({ preference: current }),
      secondary: [
        'appearance',
        'color scheme',
        'dark',
        'light',
        'system',
        ...formerNamesOf(NAMES.theme),
      ],
      step: () => step,
      run: () => undefined,
    },
  ];
};
