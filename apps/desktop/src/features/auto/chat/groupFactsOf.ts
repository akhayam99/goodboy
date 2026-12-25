import type { AutoDelegation } from '@goodboy/db';
import { displayPlacesOf } from '../displayPlacesOf';
import { displayTextOf } from '../displayTextOf';
import { joinNouns } from '../joinNouns';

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

const shownProjectOf = ({ delegation }: ProjectParams): string | null => {
  const mount = delegation.target['mountName'];
  if (typeof mount !== 'string') {
    return null;
  }
  const places = displayPlacesOf({ delegations: [delegation] });
  const name = displayTextOf({ text: mount, places });
  return name === '' ? null : name;
};

const shownProjectsOf = ({ delegations }: Pick<Params, 'delegations'>): ReadonlyArray<string> => [
  ...new Set(delegations.flatMap((delegation) => shownProjectOf({ delegation }) ?? [])),
];

export const groupFactsOf = ({ delegations, all, hasHead }: Params): GroupFacts => {
  const projects = shownProjectsOf({ delegations });
  const isNamed = projects.length > 0 && projects.length <= NAMED_PROJECTS;
  const isTold = hasHead ? isNamed : shownProjectsOf({ delegations: all }).length < 2;
  const named = isNamed ? `in ${joinNouns({ nouns: projects })}` : `in ${projects.length} projects`;
  return {
    where: projects.length === 0 ? '' : named,
    projectOf: ({ delegation }) => (isTold ? null : shownProjectOf({ delegation })),
  };
};
