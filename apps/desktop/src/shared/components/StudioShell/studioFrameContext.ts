import { createContext, useContext, type ReactNode, type Ref } from 'react';
import type { DrawerSizing, FramePage, Tone } from '@goodboy/ui';
import type { IconGlyph } from '@goodboy/ui/icons';

export type StudioChrome = {
  readonly icon?: IconGlyph;
  readonly tone?: Tone;
  readonly glyph?: ReactNode;
  readonly title: string;
  readonly page?: FramePage;
  readonly subtitle?: string;
  readonly accessory?: ReactNode;
  readonly isEscapeEnabled: boolean;
};

export type StudioDrawerSpec = {
  readonly node: ReactNode | null;
  readonly drawerKey?: string;
  readonly onClose?: () => void;
  readonly ariaLabel: string;
  readonly resizeLabel: string;
  readonly drawerRef?: Ref<HTMLDivElement>;
  readonly sizing?: DrawerSizing;
};

export type StudioFrameHandle = {
  readonly setDrawer: ((spec: StudioDrawerSpec | null) => void) | null;
  readonly setChrome: (chrome: StudioChrome | null) => void;
  readonly requestClose: () => void;
};

export const StudioFrameContext = createContext<StudioFrameHandle | null>(null);

export const useStudioFrame = (): StudioFrameHandle | null => useContext(StudioFrameContext);
