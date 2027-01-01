import type { SessionId } from '@goodboy/types';

type Params = {
  readonly sessionId: SessionId;
};

const cellOf = ({ sessionId }: Params): HTMLElement | undefined =>
  Array.from(document.querySelectorAll<HTMLElement>('[data-pane-cell]')).find(
    (element) => element.dataset.paneCell === sessionId,
  );

export const moveKeyboardToCell = ({ sessionId }: Params): void => {
  const active = document.activeElement;
  const from = active?.closest('[data-pane-cell], [data-pane-guest]') ?? null;
  if (from === null && active !== null && active !== document.body) {
    return;
  }
  const focusCell = (): boolean => {
    const target = cellOf({ sessionId });
    if (target === undefined) {
      return false;
    }
    if (target !== from) {
      target.focus({ preventScroll: true });
    }
    return true;
  };
  if (focusCell()) {
    return;
  }
  requestAnimationFrame(() => {
    if (document.activeElement === active) {
      focusCell();
    }
  });
};
