export const startSessionReadsLater = async (): Promise<() => void> =>
  (await import('./startSessionReads')).startSessionReads();
