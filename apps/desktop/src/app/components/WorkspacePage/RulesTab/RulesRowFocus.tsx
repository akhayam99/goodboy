import { useMemo, type ReactNode } from 'react';
import { SettingRowFocusContext } from '../../../../features/settings/workspaceFieldSurfaces';
import { useAppStore } from '../../../../store';

type Props = {
  readonly children: ReactNode;
};

export const RulesRowFocus = ({ children }: Props) => {
  const row = useAppStore((state) => state.everyRunFocusRow);
  const setEveryRunFocusRow = useAppStore((state) => state.setEveryRunFocusRow);
  const rowFocus = useMemo(
    () => ({ row, onShown: () => setEveryRunFocusRow({ row: null }) }),
    [row, setEveryRunFocusRow],
  );
  return <SettingRowFocusContext value={rowFocus}>{children}</SettingRowFocusContext>;
};
