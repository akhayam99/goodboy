import { pluralize } from '../../shared/utils/pluralize';
import type { GitlabTokenProof } from '../integrations/gitlab/gitlabTokenProof';
import type { ConnectFact, ConnectProof } from './connectProof';
import type { ConnectNeed } from './connectNeed';
import { gitlabAccountKeyOf } from './gitlabAccountKeyOf';
import { hostNameOf } from './hostNameOf';

type Params = {
  readonly found: GitlabTokenProof;
  readonly host: string;
  readonly need: ConnectNeed;
};

export type GitlabProof = ConnectProof & {
  readonly found: GitlabTokenProof;
  readonly host: string;
};

const gitlabFactsOf = ({ found }: Pick<Params, 'found'>): ReadonlyArray<ConnectFact> => {
  const { scopes, projectCount, knownProject, issueCount } = found;
  const facts: Array<ConnectFact> = [];
  if (projectCount !== null) {
    const projects = pluralize(projectCount, 'project');
    facts.push({
      isAllowed: projectCount > 0,
      text: knownProject === null ? projects : `${projects}, ${knownProject} is one of them`,
    });
  }
  if (projectCount === null && knownProject !== null) {
    facts.push({ isAllowed: true, text: `Can see ${knownProject}` });
  }
  if (issueCount !== null && issueCount > 0) {
    facts.push({
      isAllowed: true,
      text: issueCount === 1 ? '1 open issue is yours' : `${issueCount} open issues are yours`,
    });
  }
  if (scopes === null) {
    facts.push({
      isAllowed: false,
      text: "GitLab doesn't say what this token can change.",
    });
    return facts;
  }
  facts.push(
    scopes.includes('api')
      ? { isAllowed: true, text: 'Can open merge requests and reply' }
      : {
          isAllowed: false,
          text: "Can't open merge requests yet",
        },
  );
  return facts;
};

export const gitlabProofOf = ({ found, host, need }: Params): GitlabProof => {
  const { user, scopes, expiresAt, issues } = found;
  const canWrite = scopes === null || scopes.includes('api');
  const canRead = canWrite || scopes.includes('read_api');
  return {
    who: user.username,
    name: user.name,
    where: hostNameOf({ url: host }),
    accountKey: gitlabAccountKeyOf({ host, userId: String(user.id) }),
    facts: gitlabFactsOf({ found }),
    items: issues.map(({ reference, title }) => ({
      id: reference.slice(reference.lastIndexOf('#')),
      title,
    })),
    endsAt: expiresAt,
    isEnough: need === 'write' ? canWrite : canRead,
    canRead,
    found,
    host,
  };
};
