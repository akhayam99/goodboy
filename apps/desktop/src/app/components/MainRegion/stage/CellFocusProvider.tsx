import type { ReactNode } from 'react';
import { DrawerParkedContext } from '@goodboy/ui';
import { CellShortcutContext } from '../../../../shared/keyboard/CellShortcutContext';

type Props = {
  readonly isFocused: boolean;
  readonly children: ReactNode;
};

export const CellFocusProvider = ({ isFocused, children }: Props) => (
  <CellShortcutContext.Provider value={isFocused}>
    <DrawerParkedContext.Provider value={!isFocused}>{children}</DrawerParkedContext.Provider>
  </CellShortcutContext.Provider>
);
