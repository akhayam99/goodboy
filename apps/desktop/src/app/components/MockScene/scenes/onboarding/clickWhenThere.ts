type Params = {
  readonly name: string;
};

const POLL_MS = 80;
const GIVE_UP_MS = 8_000;

export const clickWhenThere = ({ name }: Params): (() => void) => {
  const startedAt = performance.now();
  const timer = window.setInterval(() => {
    const button = Array.from(document.querySelectorAll<HTMLButtonElement>('button')).find(
      (candidate) =>
        !candidate.disabled &&
        (candidate.getAttribute('aria-label') === name ||
          (candidate.textContent ?? '').startsWith(name)),
    );
    if (button === undefined && performance.now() - startedAt < GIVE_UP_MS) {
      return;
    }
    window.clearInterval(timer);
    button?.click();
  }, POLL_MS);
  return () => window.clearInterval(timer);
};
