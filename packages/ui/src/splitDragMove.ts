import { paneBodyPin } from './dropRoom/paneBodyPin';
import { SPLIT_DRAG_ATTRIBUTE } from './splitDragAttribute';
import type { SplitDragPhase } from './splitDragPhase';

type PhaseParams = {
  readonly phase: SplitDragPhase;
};

let landing: number | null = null;

const mark = ({ phase }: PhaseParams): void =>
  document.body.setAttribute(SPLIT_DRAG_ATTRIBUTE, phase);

const end = (): void => {
  if (landing !== null) {
    cancelAnimationFrame(landing);
    landing = null;
  }
  document.body.removeAttribute(SPLIT_DRAG_ATTRIBUTE);
  paneBodyPin.release();
};

export const splitDragMove = {
  begin: (): void => {
    if (landing !== null) {
      end();
    }
    mark({ phase: 'move' });
    paneBodyPin.hold();
  },
  end,
  land: (): void => {
    if (landing === null) {
      mark({ phase: 'land' });
      landing = requestAnimationFrame(end);
    }
  },
};
