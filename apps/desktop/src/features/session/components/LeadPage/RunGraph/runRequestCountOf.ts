import type { AutoTreeView } from '../../../../../store/slices/auto-view/state';

type Params = {
  readonly view: AutoTreeView;
};

export const runRequestCountOf = ({ view }: Params): number => 1 + (view.readMessages ?? []).length;
