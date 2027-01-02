import { pullRequestOfResult } from '@goodboy/core/auto';
import type { AutoDelegation } from '@goodboy/db';
import { brandId, type AgentId, type MountId } from '@goodboy/types';
import { leadAskIdOf } from '../../../store/runtime/auto/asks/leadAskIdOf';
import { leadAsksOf, type LeadAsk } from '../../../store/runtime/auto/asks/leadAsksOf';
import type { AutoTreeView } from '../../../store/slices/auto-view/state';

export type AskBarKind =
  'pull_request' | 'merge' | 'dependency' | 'protected_file' | 'branch_delete';

export type AskBar = Readonly<{
  askId: string;
  kind: AskBarKind;
  asker: string;
  title: string;
  short: string;
  code: string | null;
  detail: string;
  allowLabel: string;
  declineLabel: string;
  verb: string;
  isKeyAllowed: boolean;
  askedAtMs: number | null;
  ownerId: string | null;
  agentId: AgentId | null;
  changesMountId: MountId | null;
}>;

type Params = {
  readonly view: AutoTreeView;
};

type AskParams = {
  readonly ask: LeadAsk;
  readonly delegation: AutoDelegation | null;
  readonly askedAtMs: number | null;
};

type RoleParams = {
  readonly delegation: AutoDelegation | null;
};

const roleWordOf = ({ delegation }: RoleParams): string => {
  const role = delegation?.role ?? 'agent';
  return `${role.charAt(0).toUpperCase()}${role.slice(1)}`;
};

const pullRequestBarOf = ({ ask, delegation, askedAtMs }: AskParams): AskBar => {
  const pullRequest =
    delegation === null ? null : pullRequestOfResult({ result: delegation.result });
  const title = pullRequest?.title ?? null;
  return {
    askId: ask.id,
    kind: 'pull_request',
    asker: 'The Lead asks',
    title: 'Open the pull request?',
    short: 'A pull request waits',
    code: null,
    detail: [
      ...(title === null ? [] : [title]),
      ...(pullRequest?.rule === undefined ? [] : [pullRequest.rule]),
      'A Scribe wrote it. It publishes after your OK.',
    ].join(' · '),
    allowLabel: 'Open the pull request',
    declineLabel: 'Not yet',
    verb: 'open pull request',
    isKeyAllowed: false,
    askedAtMs,
    ownerId: ask.delegationId,
    agentId: delegation?.childAgentId ?? null,
    changesMountId: pullRequest === null ? null : brandId<MountId>({ value: pullRequest.mountId }),
  };
};

const mergeBarOf = ({ ask, delegation }: AskParams): AskBar => {
  const record = delegation === null ? null : pullRequestOfResult({ result: delegation.result });
  const sha = record?.merge?.sha ?? null;
  const rule = record?.merge?.rule ?? null;
  const when =
    record?.merge?.state === 'turning_off'
      ? 'You said no. Auto-merge goes off when GitHub answers.'
      : 'GitHub merges it once reviews and checks pass.';
  return {
    askId: ask.id,
    kind: 'merge',
    asker: 'The Lead asks',
    title:
      rule === null
        ? `Your goal asks to merge ${ask.subject} when its checks pass`
        : `Merge ${ask.subject} when its checks pass?`,
    short: 'A merge waits',
    code: null,
    detail: [
      ...(rule === null ? [] : [`${rule}.`]),
      ...(sha === null ? [] : [`Only commit ${sha.slice(0, 7)}.`]),
      when,
    ].join(' '),
    allowLabel: `Yes, merge ${ask.subject}`,
    declineLabel: "No, don't merge",
    verb: 'merge when checks pass',
    isKeyAllowed: false,
    askedAtMs: delegation?.settledAt ?? null,
    ownerId: ask.delegationId,
    agentId: delegation?.childAgentId ?? null,
    changesMountId: record === null ? null : brandId<MountId>({ value: record.mountId }),
  };
};

const grantBarOf = ({ ask, delegation, askedAtMs }: AskParams): AskBar => {
  const isDependency = ask.kind === 'dependency';
  return {
    askId: ask.id,
    kind: isDependency ? 'dependency' : 'protected_file',
    asker: `The ${roleWordOf({ delegation })} asks`,
    title: isDependency ? 'Install this dependency?' : 'Change this protected file?',
    short: isDependency ? 'A dependency is needed' : 'A protected file is needed',
    code: ask.subject,
    detail: isDependency
      ? 'It stopped before installing: nothing was downloaded, no file changed.'
      : 'It stopped before changing it: no file was changed.',
    allowLabel: `Allow ${ask.subject}`,
    declineLabel: 'Do it without',
    verb: 'allow',
    isKeyAllowed: true,
    askedAtMs,
    ownerId: ask.delegationId,
    agentId: delegation?.childAgentId ?? null,
    changesMountId: null,
  };
};

const branchDeleteBarOf = ({ ask, delegation, askedAtMs }: AskParams): AskBar => ({
  askId: ask.id,
  kind: 'branch_delete',
  asker: 'The Lead asks',
  title: 'Delete this remote branch?',
  short: 'A branch deletion waits',
  code: ask.subject,
  detail: "It can't be undone. No pull request uses it.",
  allowLabel: `Delete ${ask.subject}`,
  declineLabel: 'Keep it',
  verb: 'delete branch',
  isKeyAllowed: false,
  askedAtMs,
  ownerId: ask.delegationId,
  agentId: delegation?.childAgentId ?? null,
  changesMountId: null,
});

const barOf = ({ ask, delegation, askedAtMs }: AskParams): AskBar | null => {
  switch (ask.kind) {
    case 'start':
    case 'push':
    case 'branch_ended':
      return null;
    case 'merge':
      return mergeBarOf({ ask, delegation, askedAtMs });
    case 'pull_request':
      return pullRequestBarOf({ ask, delegation, askedAtMs });
    case 'branch_delete':
      return branchDeleteBarOf({ ask, delegation, askedAtMs });
    case 'dependency':
    case 'protected_file':
      return grantBarOf({ ask, delegation, askedAtMs });
    default: {
      const unreachable: never = ask.kind;
      return unreachable;
    }
  }
};

export const askBarsOf = ({ view }: Params): ReadonlyArray<AskBar> =>
  leadAsksOf({ view }).flatMap((ask): ReadonlyArray<AskBar> => {
    const delegation =
      view.delegations.find((candidate) => candidate.id === ask.delegationId) ?? null;
    const grant = (view.grantAsks ?? []).find(
      (candidate) => leadAskIdOf({ ref: { kind: 'grant', grantId: candidate.id } }) === ask.id,
    );
    const bar = barOf({ ask, delegation, askedAtMs: grant?.createdAt ?? null });
    return bar === null ? [] : [bar];
  });
