type Saved = {
  readonly flex: string;
  readonly width: string;
  readonly height: string;
};

type Measured = {
  readonly element: HTMLElement;
  readonly width: number;
  readonly height: number;
};

const BODY_SELECTOR = '[data-pane-body]';

const pinned = new Map<HTMLElement, Saved>();

export const paneBodyPin = {
  isHeld: (): boolean => pinned.size > 0,
  hold: (): void => {
    const measured = Array.from(document.querySelectorAll<HTMLElement>(BODY_SELECTOR)).flatMap(
      (element): ReadonlyArray<Measured> => {
        const box = element.getBoundingClientRect();
        return pinned.has(element) || box.width <= 0 || box.height <= 0
          ? []
          : [{ element, width: box.width, height: box.height }];
      },
    );
    measured.forEach(({ element, width, height }) => {
      pinned.set(element, {
        flex: element.style.flex,
        width: element.style.width,
        height: element.style.height,
      });
      element.style.flex = 'none';
      element.style.width = `${width}px`;
      element.style.height = `${height}px`;
    });
  },
  release: (): void => {
    pinned.forEach((saved, element) => {
      element.style.flex = saved.flex;
      element.style.width = saved.width;
      element.style.height = saved.height;
    });
    pinned.clear();
  },
};
