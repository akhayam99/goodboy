const PENDING_ATTRIBUTE = 'data-scene-clicks';

const pending = new Set<symbol>();

const showPending = () => {
  window.document.documentElement.toggleAttribute(PENDING_ATTRIBUTE, pending.size > 0);
};

export const holdSceneClicks = (): (() => void) => {
  const hold = Symbol('scene clicks');
  pending.add(hold);
  showPending();
  return () => {
    pending.delete(hold);
    showPending();
  };
};
