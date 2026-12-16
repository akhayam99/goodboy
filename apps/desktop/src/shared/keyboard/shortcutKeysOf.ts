import { comboKeysOf } from './formatCombo';
import { SHORTCUTS, platformCombo, type ShortcutId } from './registry';

type Params = {
  readonly id: ShortcutId;
};

export const shortcutKeysOf = ({ id }: Params): ReadonlyArray<string> =>
  comboKeysOf({ combo: platformCombo({ entry: SHORTCUTS[id] }) });
