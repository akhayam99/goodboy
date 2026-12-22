import type { RefObject } from 'react';
import type { DockGridSpec } from '../../dockGridSpec';
import { dockLayoutFramesOf } from '../dockLayoutFramesOf';
import { dockLayoutSignatureOf } from '../dockLayoutSignatureOf';
import { useLayoutMotion } from '../useLayoutMotion';

type PanelsParams = {
  readonly isDockShown: boolean;
  readonly isDetailShown: boolean;
  readonly mode: string;
};

type Params = {
  readonly spec: DockGridSpec | null;
  readonly panels: PanelsParams;
  readonly rootRef: RefObject<HTMLElement | null>;
};

export const useDockLayoutMotion = ({ spec, panels, rootRef }: Params): void => {
  useLayoutMotion({
    signature: dockLayoutSignatureOf({
      spec,
      isDockShown: panels.isDockShown,
      isDetailShown: panels.isDetailShown,
      mode: panels.mode,
    }),
    rootRef,
    framesOf: dockLayoutFramesOf,
  });
};
