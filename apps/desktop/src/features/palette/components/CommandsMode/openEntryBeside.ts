import { recordPaletteUse } from '../../frecencyStorage';
import { openSessionBeside } from '../../../../shared/navigation/openSessionBeside';
import type { PaletteEntry } from '../../types';

type Params = {
  readonly entry: PaletteEntry | null;
  readonly onClose: () => void;
};

export const openEntryBeside = ({ entry, onClose }: Params): boolean => {
  if (entry?.target?.kind !== 'session') {
    return false;
  }
  recordPaletteUse({ key: entry.key, now: Date.now() });
  onClose();
  void openSessionBeside({ sessionId: entry.target.sessionId });
  return true;
};
