type RestStyle = {
  readonly transform: string;
  readonly width: string;
  readonly height: string;
};

type ElementParams = {
  readonly element: HTMLElement;
};

type OwnerParams = ElementParams & {
  readonly owner: object;
};

type HoldParams = OwnerParams & {
  readonly rest: RestStyle;
};

type Held = {
  readonly owner: object;
  readonly rest: RestStyle;
};

type MeasureParams<T> = {
  readonly measure: () => T;
};

const held = new Map<HTMLElement, Held>();

export const dropRoomRest = {
  hold: ({ element, owner, rest }: HoldParams): void => {
    held.set(element, { owner, rest });
  },
  restOf: ({ element }: ElementParams): RestStyle | null => held.get(element)?.rest ?? null,
  isHeld: ({ element }: ElementParams): boolean => held.has(element),
  isOwner: ({ element, owner }: OwnerParams): boolean => held.get(element)?.owner === owner,
  release: ({ element, owner }: OwnerParams): void => {
    if (held.get(element)?.owner === owner) {
      held.delete(element);
    }
  },
};

export const dropMeasuredAtRest = <T>({ measure }: MeasureParams<T>): T => {
  const saved = Array.from(held.entries()).map(([element, { rest }]) => {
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
