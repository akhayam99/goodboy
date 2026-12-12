const POLL_MS = 150;
const GIVE_UP_MS = 4000;
const REBASE =
  'button[data-branch-primary="diff.rebase"], button[data-branch-secondary="diff.rebase"]';

export const startStoryRebase = (): void => {
  const startedAt = Date.now();
  const timer = window.setInterval(() => {
    const button = document.querySelector<HTMLButtonElement>(REBASE);
    if (button !== null && !button.disabled) {
      window.clearInterval(timer);
      button.click();
      return;
    }
    if (Date.now() - startedAt > GIVE_UP_MS) {
      window.clearInterval(timer);
    }
  }, POLL_MS);
};
