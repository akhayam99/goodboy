import { RotateCcw } from '@goodboy/ui/icons';
import { NAMES } from '../../../shared/utils/names';
import { resetShellLayoutFromCommand } from '../../settings/resetShellLayout';
import type { PaletteEntry } from '../types';

export const resetLayoutEntry = (): PaletteEntry => ({
  key: 'shell-reset-layout',
  label: NAMES.resetPanelLayout,
  kind: 'action',
  group: 'action',
  icon: RotateCcw,
  run: () => resetShellLayoutFromCommand(),
});
