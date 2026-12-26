const IDLE_TIMEOUT_MS = 1500;
const FALLBACK_MS = 300;

const load = () => {
  void import('./startConsent').then(({ startConsent }) => startConsent());
};

export const loadConsent = () => {
  if ('requestIdleCallback' in window) {
    window.requestIdleCallback(load, { timeout: IDLE_TIMEOUT_MS });
    return;
  }
  setTimeout(load, FALLBACK_MS);
};
