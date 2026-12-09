import type { SessionId } from '@goodboy/types';
import { RotateCcw } from '@goodboy/ui/icons';
import { NAMES } from '../../../shared/utils/names';
import { resetShellLayoutFromCommand } from '../../settings/resetShellLayout';
import type { PaletteEntry } from '../types';

type Params = {
  readonly sessionId: SessionId | null;
};

export const resetLayoutEntry = ({ sessionId }: Params): PaletteEntry => ({
  key: 'shell-reset-layout',
  label: NAMES.resetPanelLayout,
  kind: 'action',
  group: 'action',
  icon: RotateCcw,
  run: () => resetShellLayoutFromCommand({ sessionId }),
});
