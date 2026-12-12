import { formatCombo } from '../../../../shared/keyboard/formatCombo';

type Params = {
  readonly modifiers: ReadonlyArray<string>;
};

export const shortcutModifierGlyphs = ({ modifiers }: Params): string =>
  formatCombo({ combo: [...modifiers, 'Comma'].join('+') })
    .slice(0, -1)
    .replace(/\+$/, '');
