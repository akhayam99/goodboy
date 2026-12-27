import type { WorkspaceProfile } from '@goodboy/types';

type Params = {
  readonly draft: WorkspaceProfile;
  readonly from: WorkspaceProfile;
  readonly to: WorkspaceProfile;
};

type SameParams = {
  readonly left: ReadonlyArray<string>;
  readonly right: ReadonlyArray<string>;
};

const isSameList = ({ left, right }: SameParams): boolean =>
  left.length === right.length && left.every((label, index) => label === right[index]);

export const rebaseProfile = ({ draft, from, to }: Params): WorkspaceProfile => ({
  roles: isSameList({ left: draft.roles, right: from.roles }) ? to.roles : draft.roles,
  aboutWork: draft.aboutWork === from.aboutWork ? to.aboutWork : draft.aboutWork,
  workingRules: to.workingRules,
  explainMore: isSameList({ left: draft.explainMore, right: from.explainMore })
    ? to.explainMore
    : draft.explainMore,
});
