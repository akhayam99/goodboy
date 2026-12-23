import { appScrollIntoView } from '@goodboy/ui';
import { revealOffsetOf } from './revealOffset';

type Params = {
  readonly element: HTMLElement;
  readonly section: HTMLElement | null;
};

type ParentParams = {
  readonly element: HTMLElement;
};

const SCROLLING: ReadonlySet<string> = new Set(['auto', 'scroll']);
const FILE_HEADER_SELECTOR = '[data-slot="diff-file-header"]';

const scrollParentOf = ({ element }: ParentParams): HTMLElement | null => {
  let node = element.parentElement;
  while (node !== null) {
    const canMove = node.scrollHeight > node.clientHeight;
    if (canMove && SCROLLING.has(getComputedStyle(node).overflowY)) {
      return node;
    }
    node = node.parentElement;
  }
  return null;
};

export const placeInView = ({ element, section }: Params): boolean => {
  const viewport = scrollParentOf({ element: section ?? element });
  if (viewport === null) {
    appScrollIntoView({ element, block: 'start' });
    return false;
  }
  const headerHeight =
    section?.querySelector<HTMLElement>(FILE_HEADER_SELECTOR)?.getBoundingClientRect().height ?? 0;
  const top = element.getBoundingClientRect().top - viewport.getBoundingClientRect().top;
  const delta = top - revealOffsetOf({ viewportHeight: viewport.clientHeight, headerHeight });
  if (Math.abs(delta) <= 1) {
    return false;
  }
  const before = viewport.scrollTop;
  viewport.scrollTop = before + delta;
  return viewport.scrollTop !== before;
};
