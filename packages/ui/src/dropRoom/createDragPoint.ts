export type DragPointValue = {
  readonly x: number;
  readonly y: number;
};

type SetParams = {
  readonly point: DragPointValue;
};

type SubscribeParams = {
  readonly listener: () => void;
};

export type DragPoint = {
  readonly get: () => DragPointValue;
  readonly set: (params: SetParams) => void;
  readonly subscribe: (params: SubscribeParams) => () => void;
};

export const createDragPoint = (): DragPoint => {
  let current: DragPointValue = { x: 0, y: 0 };
  const listeners = new Set<() => void>();
  return {
    get: () => current,
    set: ({ point }) => {
      current = point;
      listeners.forEach((listener) => listener());
    },
    subscribe: ({ listener }) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
};
