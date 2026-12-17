const KEYS_TO_RIGHT_EDGE = ['Enter', 'ArrowRight', 'ArrowRight', 'ArrowRight', 'ArrowRight'];

export const liftToRightEdge = (): void => {
  const tab = document.querySelector<HTMLElement>('[data-terminal-tab] [role="tab"]');
  if (tab === null) {
    return;
  }
  tab.focus();
  KEYS_TO_RIGHT_EDGE.forEach((key, index) =>
    tab.dispatchEvent(new KeyboardEvent('keydown', { key, shiftKey: index === 0, bubbles: true })),
  );
};
