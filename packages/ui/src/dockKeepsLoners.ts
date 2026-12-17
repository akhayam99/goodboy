import type { DockLayout } from './dockLayoutAfterMove';

type Params = {
  readonly layout: Pick<DockLayout, 'groups' | 'bottom'>;
  readonly loners: ReadonlySet<string>;
};

export const dockKeepsLoners = ({ layout, loners }: Params): boolean =>
  !(layout.bottom ?? []).some((key) => loners.has(key)) &&
  !Object.entries(layout.groups).some(
    ([lead, members]) => members.length > 1 && [lead, ...members].some((key) => loners.has(key)),
  );
