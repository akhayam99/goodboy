import type { SessionId } from '@goodboy/types';

type Params = {
  readonly sessionId: SessionId;
};

export const moveKeyboardToCell = ({ sessionId }: Params): void => {
  const active = document.activeElement;
  const from = active?.closest('[data-pane-cell]') ?? null;
  if (from === null && active !== null && active !== document.body) {
    return;
  }
  const target = Array.from(document.querySelectorAll<HTMLElement>('[data-pane-cell]')).find(
    (element) => element.dataset.paneCell === sessionId,
  );
  if (target === undefined || target === from) {
    return;
  }
  target.focus({ preventScroll: true });
};
