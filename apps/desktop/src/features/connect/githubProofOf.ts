import type { GithubAccountProof } from '../integrations/github/signIn';
import type { ConnectFact, ConnectProof } from './connectProof';
import type { ConnectNeed } from './connectNeed';

type Params = {
  readonly found: GithubAccountProof;
  readonly repo: string | null;
  readonly need: ConnectNeed;
};

type FactsParams = Pick<Params, 'found' | 'repo'>;

const repoFactOf = ({ found, repo }: FactsParams): ReadonlyArray<ConnectFact> => {
  if (found.repo !== null) {
    const reach = found.repo.canPush ? 'to read and to push' : 'to read';
    return [{ isAllowed: true, text: `${found.repo.name}, ${reach}` }];
  }
  return repo === null ? [] : [{ isAllowed: false, text: `Can't see ${repo}` }];
};

const issueFactOf = ({ found }: Pick<Params, 'found'>): ReadonlyArray<ConnectFact> => {
  const { issueCount } = found;
  if (issueCount === null || issueCount === 0) {
    return [];
  }
  return [
    {
      isAllowed: true,
      text: issueCount === 1 ? '1 open issue is yours' : `${issueCount} open issues are yours`,
    },
  ];
};

const rightFactOf = ({ found }: Pick<Params, 'found'>): ReadonlyArray<ConnectFact> => {
  if (found.scopes === null) {
    return [{ isAllowed: false, text: "GitHub doesn't say what this token can change" }];
  }
  return found.scopes.includes('workflow') ? [{ isAllowed: true, text: 'Workflow files too' }] : [];
};

export const githubProofOf = ({ found, repo, need }: Params): ConnectProof => {
  const canWrite = found.scopes === null || found.scopes.includes('repo');
  return {
    who: found.user,
    name: found.name ?? found.user,
    where: 'github.com',
    accountKey: found.user,
    facts: [...repoFactOf({ found, repo }), ...issueFactOf({ found }), ...rightFactOf({ found })],
    items: found.issues.map(({ number, title }) => ({ id: `#${number}`, title })),
    endsAt: null,
    isEnough: need === 'read' || canWrite,
    canRead: true,
  };
};
