import type { PointerEvent } from 'react';
import { STAGE_HEAD_PX } from './stageHeadPx';

type Params = {
  readonly event: PointerEvent<HTMLElement>;
};

const INTERACTIVE =
  'button, a, input, textarea, select, summary, [role="button"], [role="tab"], [role="menuitem"], [contenteditable="true"]';

export const isStageHeadHit = ({ event }: Params): boolean => {
  const { target, currentTarget } = event;
  if (!(target instanceof Element) || target.closest(INTERACTIVE) !== null) {
    return false;
  }
  return event.clientY - currentTarget.getBoundingClientRect().top <= STAGE_HEAD_PX;
};
