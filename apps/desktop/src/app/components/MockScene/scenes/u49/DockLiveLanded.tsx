import { useEffect, type ReactNode } from 'react';

type Props = {
  readonly selector: string;
  readonly children: ReactNode;
};

const LANDED = 'data-dock-landed';

export const DockLiveLanded = ({ selector, children }: Props) => {
  useEffect(() => {
    const mark = (): void => {
      document.querySelectorAll(selector).forEach((element) => element.setAttribute(LANDED, ''));
    };
    mark();
    const observer = new MutationObserver(mark);
    observer.observe(document.body, { childList: true, subtree: true });
    return () => {
      observer.disconnect();
      document.querySelectorAll(selector).forEach((element) => element.removeAttribute(LANDED));
    };
  }, [selector]);
  return children;
};
