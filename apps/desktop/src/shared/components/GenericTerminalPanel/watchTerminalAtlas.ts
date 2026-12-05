type Params = {
  readonly onRefresh: () => void;
};

export const watchTerminalAtlas = ({ onRefresh }: Params): (() => void) => {
  const onVisibility = (): void => {
    if (document.visibilityState === 'visible') {
      onRefresh();
    }
  };
  document.addEventListener('visibilitychange', onVisibility);
  const fonts = 'fonts' in document ? document.fonts : null;
  fonts?.addEventListener('loadingdone', onRefresh);
  return () => {
    document.removeEventListener('visibilitychange', onVisibility);
    fonts?.removeEventListener('loadingdone', onRefresh);
  };
};
