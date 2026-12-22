import { paneBodyPin } from './dropRoom/paneBodyPin';
import { SPLIT_DRAG_ATTRIBUTE } from './splitDragAttribute';

const MOVE_AXIS = 'move';

export const splitDragMove = {
  begin: (): void => {
    document.body.setAttribute(SPLIT_DRAG_ATTRIBUTE, MOVE_AXIS);
    paneBodyPin.hold();
  },
  end: (): void => {
    document.body.removeAttribute(SPLIT_DRAG_ATTRIBUTE);
    paneBodyPin.release();
  },
};
