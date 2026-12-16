type Params = {
  readonly signal: AbortSignal;
  readonly holder: HTMLElement;
  readonly pointerId: number | null;
  readonly onCancel: () => void;
};

type EventParams = {
  readonly event: PointerEvent;
  readonly pointerId: number | null;
};

const isOtherPointer = ({ event, pointerId }: EventParams): boolean =>
  pointerId !== null && typeof event.pointerId === 'number' && event.pointerId !== pointerId;

export const onDragCancel = ({ signal, holder, pointerId, onCancel }: Params): void => {
  const options = { signal, capture: true } as const;
  window.addEventListener(
    'pointercancel',
    (event) => {
      if (!isOtherPointer({ event, pointerId })) {
        onCancel();
      }
    },
    options,
  );
  window.addEventListener(
    'pointerdown',
    (event) => {
      if (isOtherPointer({ event, pointerId }) || event.button !== 0) {
        onCancel();
      }
    },
    options,
  );
  window.addEventListener('contextmenu', onCancel, options);
  window.addEventListener('blur', onCancel, { signal });
  holder.addEventListener('lostpointercapture', onCancel, { signal });
  document.addEventListener(
    'visibilitychange',
    () => {
      if (document.visibilityState === 'hidden') {
        onCancel();
      }
    },
    { signal },
  );
};
