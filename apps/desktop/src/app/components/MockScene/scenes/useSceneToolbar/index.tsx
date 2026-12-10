import { useMemo, useState } from 'react';
import { AppTopBar } from '../../../AppTopBar';
import { ToolbarSlotContext } from '../../../AppTopBar/HeaderTools/toolbarSlotContext';

const noop = (): void => undefined;

export const useSceneToolbar = () => {
  const [element, setElement] = useState<HTMLElement | null>(null);
  const slot = useMemo(() => ({ element }), [element]);
  return {
    slot,
    SlotProvider: ToolbarSlotContext.Provider,
    topBar: <AppTopBar onOpenScript={noop} onToolbarSlot={setElement} />,
  };
};
