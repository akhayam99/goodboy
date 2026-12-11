type Params = {
  readonly container: HTMLElement;
  readonly active: Element | null;
  readonly step: 1 | -1;
};

const TARGETS = '[data-repo-filter] input, [data-repo-nav]';

export const repoNavTargetOf = ({ container, active, step }: Params): HTMLElement | null => {
  const targets = Array.from(container.querySelectorAll<HTMLElement>(TARGETS));
  const index = active === null ? -1 : targets.findIndex((target) => target === active);
  if (index === -1) {
    return null;
  }
  return targets[Math.min(Math.max(index + step, 0), targets.length - 1)] ?? null;
};
