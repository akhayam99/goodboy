import type { ArtifactBranchView } from './artifactListRows';

type Params = {
  readonly view: ArtifactBranchView;
  readonly openGroups: ReadonlySet<string>;
};

export const visibleBranchRowIdsOf = ({ view, openGroups }: Params): ReadonlySet<string> =>
  new Set(
    view.groups.flatMap((group) => {
      const used = group.items.filter((item) => item.row.group === 'consumed');
      const active = group.items.filter((item) => item.row.group !== 'consumed');
      const isFolded = used.length > 0 && active.length > 0 && !openGroups.has(group.key);
      return (isFolded ? active : group.items).map((item) => item.row.id);
    }),
  );
