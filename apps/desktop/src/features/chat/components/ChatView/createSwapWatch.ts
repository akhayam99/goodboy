type Params = {
  readonly content: Element;
};

export type SwapWatch = Readonly<{
  hasSwapped: () => boolean;
  dispose: () => void;
}>;

export const createSwapWatch = ({ content }: Params): SwapWatch => {
  let frame: number | null = null;
  const observer = new MutationObserver(() => {
    frame ??= requestAnimationFrame(() => {
      frame = null;
    });
  });
  observer.observe(content, { childList: true, subtree: true });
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
