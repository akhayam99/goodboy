import type { AutoTreeView } from '../../../store/slices/auto-view/state';

type Params = {
  readonly view: AutoTreeView;
};

export const leadImageCountOf = ({ view }: Params): string => {
  const all = view.attachments ?? [];
  const inUse = all.filter((attachment) => attachment.state !== 'resolved').length;
  return `${inUse} of ${all.length} in use`;
};
