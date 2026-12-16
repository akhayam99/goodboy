type RestStyle = {
  readonly transform: string;
  readonly width: string;
  readonly height: string;
};

type HoldParams = {
  readonly element: HTMLElement;
  readonly rest: RestStyle;
};

type ReleaseParams = {
  readonly element: HTMLElement;
};

type MeasureParams<T> = {
  readonly measure: () => T;
};

const held = new Map<HTMLElement, RestStyle>();

export const dropRoomRest = {
  hold: ({ element, rest }: HoldParams): void => {
    held.set(element, rest);
  },
  release: ({ element }: ReleaseParams): void => {
    held.delete(element);
  },
};

export const dropMeasuredAtRest = <T>({ measure }: MeasureParams<T>): T => {
  const saved = Array.from(held.entries()).map(([element, rest]) => {
    const before = {
      transform: element.style.transform,
      width: element.style.width,
      height: element.style.height,
      transition: element.style.transition,
    };
    element.style.transition = 'none';
    element.style.transform = rest.transform;
    element.style.width = rest.width;
    element.style.height = rest.height;
    return { element, before };
  });
  try {
    return measure();
  } finally {
    saved.forEach(({ element, before }) => {
      element.style.transform = before.transform;
      element.style.width = before.width;
      element.style.height = before.height;
      element.style.transition = before.transition;
    });
  }
};
