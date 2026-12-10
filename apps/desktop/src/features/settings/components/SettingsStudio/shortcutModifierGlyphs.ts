import { formatCombo } from '../../../../shared/keyboard/registry';

type Params = {
  readonly modifiers: ReadonlyArray<string>;
};

export const shortcutModifierGlyphs = ({ modifiers }: Params): string =>
  formatCombo([...modifiers, 'Comma'].join('+'))
    .slice(0, -1)
    .replace(/\+$/, '');
