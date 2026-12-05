const FLASH_MS = 700;

type Params = {
  readonly grid: HTMLElement | null;
  readonly key: string;
};

export const dockFlashPane = ({ grid, key }: Params): void => {
  const pane = Array.from(grid?.querySelectorAll<HTMLElement>('[data-dock-pane]') ?? []).find(
    (candidate) => candidate.dataset.dockPane === key,
  );
  if (pane === undefined) {
    return;
  }
  pane.setAttribute('data-dock-flash', '');
  setTimeout(() => pane.removeAttribute('data-dock-flash'), FLASH_MS);
};
