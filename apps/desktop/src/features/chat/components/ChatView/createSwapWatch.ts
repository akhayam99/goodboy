type Params = {
  readonly content: Element;
  readonly onChange: () => void;
};

export type SwapWatch = Readonly<{
  hasSwapped: () => boolean;
  dispose: () => void;
}>;

export const createSwapWatch = ({ content, onChange }: Params): SwapWatch => {
  let frame: number | null = null;
  const observer = new MutationObserver((changes) => {
    if (changes.some(({ type }) => type === 'childList')) {
      frame ??= requestAnimationFrame(() => {
        frame = null;
      });
    }
    onChange();
  });
  observer.observe(content, { childList: true, characterData: true, subtree: true });
  return {
    hasSwapped: () => frame !== null,
    dispose: () => {
      observer.disconnect();
      if (frame !== null) {
        cancelAnimationFrame(frame);
      }
    },
  };
};
