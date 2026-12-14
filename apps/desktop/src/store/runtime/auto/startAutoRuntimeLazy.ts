export const startAutoRuntimeLazy = async (): Promise<() => void> => {
  const { startAutoRuntime } = await import('./startAutoRuntime');
  return startAutoRuntime();
};
