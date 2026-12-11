import { useMemo, useState } from 'react';
import { AppFooterBar } from '../../../AppFooterBar';
import { AppTopBar } from '../../../AppTopBar';
import { ToolbarSlotContext } from '../../../AppFooterBar/FooterTools/toolbarSlotContext';

const noop = (): void => undefined;

export const useSceneToolbar = () => {
  const [element, setElement] = useState<HTMLElement | null>(null);
  const slot = useMemo(() => ({ element }), [element]);
  return {
    slot,
    SlotProvider: ToolbarSlotContext.Provider,
    topBar: <AppTopBar onOpenScript={noop} />,
    footer: <AppFooterBar onToolbarSlot={setElement} />,
  };
};
