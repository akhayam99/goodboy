import { GitBranch } from '@goodboy/ui/icons';
import { VERBS } from '../../../shared/utils/verbs';
import { copyRequestLinkLabelOf } from '../../branch/copyRequestLinkLabelOf';
import type { ActionChoice, ActionDefinition } from '../types';
import type { SessionFacts } from './session';

type Params = {
  readonly facts: SessionFacts;
};

type Branch = {
  readonly name: string;
  readonly project: string;
};

const branchesOf = ({ facts }: Params): ReadonlyArray<Branch> =>
  facts.mounts.flatMap((mount, index) =>
    mount.branch === '' ||
    facts.mounts.findIndex((candidate) => candidate.branch === mount.branch) !== index
      ? []
      : [{ name: mount.branch, project: mount.mountName }],
  );

const branchChoicesOf = ({ facts }: Params): ReadonlyArray<ActionChoice> => {
  const branches = branchesOf({ facts });
  return branches.length < 2
    ? []
    : branches.map((branch) => ({
        id: branch.name,
        label: `${branch.project} · ${branch.name}`,
        isCurrent: false,
        keywords: [branch.project, branch.name],
      }));
};

const linkChoicesOf = ({ facts }: Params): ReadonlyArray<ActionChoice> =>
  facts.requestLinks.length < 2
    ? []
    : facts.requestLinks.map((link) => ({
        id: link.id,
        label: link.label,
        isCurrent: false,
        detail: link.url,
      }));

export const SESSION_COPY_ACTIONS: ReadonlyArray<ActionDefinition<SessionFacts>> = [
  {
    id: 'session.copyBranch',
    label: 'Copy branch name',
    icon: GitBranch,
    group: 'copy',
    placement: 'palette',
    when: ({ facts }) => facts.branch !== null,
    choices: branchChoicesOf,
    run: ({ facts, env, choice }) => env.copyText({ text: choice ?? facts.branch ?? '' }),
  },
  {
    id: 'session.copyPr',
    label: ({ facts }) => copyRequestLinkLabelOf({ host: facts.requestHost }),
    icon: VERBS.copyLink.icon,
    group: 'copy',
    placement: 'palette',
    when: ({ facts }) => facts.requestLinks.length > 0,
    choices: linkChoicesOf,
    run: ({ facts, env, choice }) =>
      env.copyText({
        text:
          facts.requestLinks.find((link) => link.id === choice)?.url ??
          facts.requestLinks[0]?.url ??
          '',
      }),
  },
];
