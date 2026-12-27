import type { HostAction } from '@goodboy/core/auto';
import type { SessionMountView } from '@goodboy/types';
import { areasNamedBy } from './areasNamedBy';
import { nameOneOfAreas } from './nameOneOfAreas';

type ViewParams = {
  readonly view: SessionMountView;
};

type Params = {
  readonly views: ReadonlyArray<SessionMountView>;
  readonly action: Extract<HostAction, Readonly<{ kind: 'renameBranch' }>>;
  readonly workMountId: string;
  readonly diskBranchOf: (params: ViewParams) => Promise<string | null>;
};

export type AreaToRename =
  Readonly<{ kind: 'one'; view: SessionMountView }> | Readonly<{ kind: 'none'; reason: string }>;

export const areaToRename = async ({
  views,
  action,
  workMountId,
  diskBranchOf,
}: Params): Promise<AreaToRename> => {
  const { from, to, mount } = action;
  const asked = mount === undefined ? views : areasNamedBy({ views, name: mount });
  if (asked.length === 0) {
    return { kind: 'none', reason: `no area is called ${mount}` };
  }
  const onBranch: Array<SessionMountView> = [];
  const renamed: Array<SessionMountView> = [];
  for (const view of asked) {
    const disk = await diskBranchOf({ view });
    if ((view.isAttached && view.branch === from) || disk === from) {
      onBranch.push(view);
    }
    if (mount !== undefined && view.branch === to && disk === to) {
      renamed.push(view);
    }
  }
  const [first, second] = onBranch.length > 0 ? onBranch : renamed;
  if (first === undefined) {
    return {
      kind: 'none',
      reason:
        mount === undefined
          ? `no area is on a branch called ${from}`
          : `${mount} is not on a branch called ${from}`,
    };
  }
  if (second === undefined) {
    return { kind: 'one', view: first };
  }
  const own = mount === undefined ? onBranch.find((view) => view.id === workMountId) : undefined;
  if (own !== undefined) {
    return { kind: 'one', view: own };
  }
  return {
    kind: 'none',
    reason: `more than one area is on ${from}. ${nameOneOfAreas({ views: onBranch })}`,
  };
};
