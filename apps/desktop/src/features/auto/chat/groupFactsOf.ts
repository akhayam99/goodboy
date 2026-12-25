import type { AutoDelegation } from '@goodboy/db';
import { joinNouns } from '../joinNouns';
import { delegationProjectOf } from './delegationProjectOf';

const NAMED_PROJECTS = 3;

type Params = {
  readonly delegations: ReadonlyArray<AutoDelegation>;
  readonly all: ReadonlyArray<AutoDelegation>;
  readonly hasHead: boolean;
};

type ProjectParams = {
  readonly delegation: AutoDelegation;
};

export type GroupFacts = Readonly<{
  where: string;
  projectOf: (params: ProjectParams) => string | null;
}>;

const shownProjectsOf = ({ delegations }: Pick<Params, 'delegations'>): ReadonlyArray<string> => [
  ...new Set(delegations.flatMap((delegation) => delegationProjectOf({ delegation }) ?? [])),
];

export const groupFactsOf = ({ delegations, all, hasHead }: Params): GroupFacts => {
  const projects = shownProjectsOf({ delegations });
  const isNamed = projects.length > 0 && projects.length <= NAMED_PROJECTS;
  const isTold = hasHead ? isNamed : shownProjectsOf({ delegations: all }).length < 2;
  const named = isNamed ? `in ${joinNouns({ nouns: projects })}` : `in ${projects.length} projects`;
  return {
    where: projects.length === 0 ? '' : named,
    projectOf: ({ delegation }) => (isTold ? null : delegationProjectOf({ delegation })),
  };
};
