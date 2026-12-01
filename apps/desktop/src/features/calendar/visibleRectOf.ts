import type { CardBox } from './cardPlaceOf';

type Params = {
  readonly element: HTMLElement;
};

type CutParams = {
  readonly box: CardBox;
  readonly by: CardBox;
};

type RectParams = {
  readonly rect: DOMRect;
};

type ClipParams = {
  readonly element: HTMLElement;
};

const CLIPS = /auto|scroll|hidden|clip|overlay/;

const cutOf = ({ box, by }: CutParams): CardBox => {
  const left = Math.max(box.left, by.left);
  const top = Math.max(box.top, by.top);
  const right = Math.min(box.left + box.width, by.left + by.width);
  const bottom = Math.min(box.top + box.height, by.top + by.height);
  return { left, top, width: Math.max(right - left, 0), height: Math.max(bottom - top, 0) };
};

const boxOf = ({ rect }: RectParams): CardBox => ({
  left: rect.left,
  top: rect.top,
  width: rect.width,
  height: rect.height,
});

const isClipping = ({ element }: ClipParams): boolean => {
  const style = getComputedStyle(element);
  return CLIPS.test(style.overflowX) || CLIPS.test(style.overflowY);
};

export const visibleRectOf = ({ element }: Params): CardBox => {
  let visible = cutOf({
    box: boxOf({ rect: element.getBoundingClientRect() }),
    by: { left: 0, top: 0, width: window.innerWidth, height: window.innerHeight },
  });
  for (let parent = element.parentElement; parent !== null; parent = parent.parentElement) {
    if (isClipping({ element: parent })) {
      visible = cutOf({ box: visible, by: boxOf({ rect: parent.getBoundingClientRect() }) });
    }
  }
  return visible;
};
