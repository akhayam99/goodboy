type Params = {
  readonly heightPx: number;
};

const SIDEBAR_SCROLL = '[data-sidebar-scroll="fill"]';

export const giveSidebarHeight = ({ heightPx }: Params): void => {
  Object.defineProperty(HTMLElement.prototype, 'clientHeight', {
    configurable: true,
    get(this: HTMLElement): number {
      return this.closest(SIDEBAR_SCROLL) !== null && this.classList.contains('mask-fade-y')
        ? heightPx
        : 0;
    },
  });
};
