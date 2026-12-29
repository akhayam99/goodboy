import { isPathItem } from './isPathItem';
import type { ListItem } from './parseMarkdown';

const FOLD_OVER = 8;

type Params = {
  readonly items: ReadonlyArray<ListItem>;
};

export const isLongPathList = ({ items }: Params): boolean =>
  items.length > FOLD_OVER &&
  items.every(({ content, children }) => children.length === 0 && isPathItem({ content }));
