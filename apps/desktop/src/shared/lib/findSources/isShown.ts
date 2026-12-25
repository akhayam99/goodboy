const HIDDEN = '[inert], [hidden]';

type Params = {
  readonly element: Element;
};

export const isShown = ({ element }: Params): boolean => {
  if (!element.isConnected || element.closest(HIDDEN) !== null) {
    return false;
  }
  return typeof element.checkVisibility !== 'function' || element.checkVisibility();
};
