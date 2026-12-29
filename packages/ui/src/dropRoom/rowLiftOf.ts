import type { PaneRect } from '../pane/paneTree';
import type { DragPointValue } from './createDragPoint';

type Params = {
  readonly element: HTMLElement;
  readonly point: DragPointValue;
};

type NameParams = {
  readonly name: string;
};

export type RowLiftSource = {
  readonly copy: Node;
  readonly rect: PaneRect;
  readonly grab: DragPointValue;
};

const isRowIdentity = ({ name }: NameParams): boolean =>
  name === 'id' ||
  name.startsWith('aria-') ||
  (name.startsWith('data-') && name !== 'data-selected');

export const rowLiftOf = ({ element, point }: Params): RowLiftSource => {
  const { x, y, width, height } = element.getBoundingClientRect();
  const holder = document.createElement('div');
  holder.append(element.cloneNode(true));
  const copy = holder.firstElementChild ?? holder;
  Array.from(copy.attributes)
    .filter(({ name }) => isRowIdentity({ name }))
    .forEach(({ name }) => copy.removeAttribute(name));
  return {
    copy,
    rect: { x, y, width, height },
    grab: { x: point.x - x, y: point.y - y },
  };
};
