import { useState, type Ref } from 'react';
import { useRestHover } from '@goodboy/ui';

export type HoverCardAnchor = {
  readonly anchorProps: {
    readonly ref: Ref<HTMLDivElement>;
    readonly onPointerEnter: () => void;
    readonly onPointerLeave: () => void;
    readonly onPointerDown: () => void;
  };
  readonly target: HTMLElement | null;
  readonly keep: () => void;
  readonly leave: () => void;
  readonly close: () => void;
};

export const useHoverCardAnchor = (): HoverCardAnchor => {
  const [anchor, setAnchor] = useState<HTMLDivElement | null>(null);
  const hover = useRestHover<HTMLElement>({ hasWarmWindow: true });
  return {
    anchorProps: {
      ref: setAnchor,
      onPointerEnter: () => {
        if (anchor !== null) {
          hover.enter(anchor);
        }
      },
      onPointerLeave: hover.leave,
      onPointerDown: hover.close,
    },
    target: hover.target,
    keep: hover.keep,
    leave: hover.leave,
    close: hover.close,
  };
};
