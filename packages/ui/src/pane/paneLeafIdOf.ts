import type { PaneAnyLeaf } from './paneTree';

type Params = {
  readonly node: PaneAnyLeaf;
};

export const paneLeafIdOf = ({ node }: Params): string =>
  node.kind === 'leaf' ? node.id : node.key;
