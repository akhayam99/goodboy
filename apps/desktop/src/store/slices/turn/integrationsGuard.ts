import { queryCallOf, queryProgramOf } from '@goodboy/core/query-call';
import type { IntegrationBindingProvider } from '@goodboy/types';

export const QUERY_BRIDGE_VERBS: Readonly<
  Record<IntegrationBindingProvider, ReadonlyArray<string>>
> = {
  linear: ['issue', 'issues-assigned', 'comments', 'comment-create', 'issue-update'],
  sentry: ['issues', 'issue', 'issue-detail'],
  github: [
    'prs',
    'pr',
    'pr-for-branch',
    'pr-diff',
    'pr-checks',
    'pr-comments',
    'issues-assigned',
    'issue',
    'issue-comments',
    'pr-comment-create',
    'pr-thread-reply',
    'pr-thread-resolve',
    'pr-ready',
    'pr-merge',
    'issue-comment-create',
    'push',
    'pr-create',
  ],
  gitlab: [
    'issues-assigned',
    'issue',
    'issue-notes',
    'issue-discussions',
    'issue-update',
    'issue-note-create',
    'issue-discussion-reply',
    'mrs-assigned',
    'mrs',
    'mr-for-branch',
    'mr-diff',
    'mr-discussions',
    'mr-approval-state',
    'mr-note-create',
    'mr-discussion-reply',
    'mr-discussion-resolve',
    'mr-approve',
    'mr-unapprove',
    'mr-merge',
    'mr-create',
  ],
  jira: [
    'issues',
    'issue',
    'comments',
    'transitions',
    'comment-create',
    'issue-update',
    'transition',
  ],
  bitbucket: [
    'prs',
    'pr',
    'pr-diff',
    'pr-comments',
    'pr-statuses',
    'pr-for-branch',
    'pr-comment-create',
    'pr-comment-reply',
    'pr-approve',
    'pr-unapprove',
    'pr-request-changes',
    'pr-unrequest-changes',
    'pr-merge',
    'pr-decline',
  ],
  slack: ['channels', 'thread-heads', 'thread', 'permalink', 'users', 'reply', 'reaction-add'],
};

const MOUNT_SCOPED_PROVIDERS: ReadonlyArray<IntegrationBindingProvider> = ['github', 'gitlab'];

const MOUNT_SCOPE_LINE =
  'The verbs that read or write a checkout (push, pr-create, mr-create) act on ONE mount. ' +
  '`push` defaults to the mount this turn is bound to; pass `--mount <id>` to reach another one. ' +
  '`github pr-create` and `gitlab mr-create` always need an explicit `--mount <id>`.';

const CHILD_REFUSED_VERBS: ReadonlySet<string> = new Set([
  'push',
  'pr-create',
  'pr-ready',
  'pr-merge',
  'mr-create',
  'mr-approve',
  'mr-unapprove',
  'mr-merge',
  'pr-approve',
  'pr-request-changes',
  'pr-unrequest-changes',
  'pr-decline',
]);

type SystemParams = {
  readonly isWindows: boolean;
};

const reachLineOf = ({ isWindows }: SystemParams): string => {
  const how = isWindows
    ? `with \`${queryCallOf({ isWindows })}\``
    : `by running the Goodboy binary at ${queryProgramOf({ isWindows }).bare} with its \`query\` subcommand`;
  return `This workspace has live connections you can query ${how}. Goodboy runs the call for you, so there is nothing to authenticate and no MCP server to reach.`;
};

const callLineOf = ({ isWindows }: SystemParams): string => {
  const call = queryCallOf({ isWindows });
  const how = `Call it as \`${call} <provider> <verb> [arguments]\`, for example \`${call} linear issue ENG-123\`.`;
  return isWindows
    ? `${how} It is on your PATH and reads the same in every shell.`
    : `${how} Keep the quotes around it: the path can contain spaces.`;
};

const LONG_TEXT_LINE =
  'A shell can cut a long command. Put a long text in a UTF-8 file and pass `--body-file <path>`, or `--body-file -` to send it through stdin. The answer says how many characters came in and how the text ends: check both.';

type GuardParams = {
  readonly providers: ReadonlyArray<IntegrationBindingProvider>;
  readonly isBridgeServing: boolean;
  readonly isWindows: boolean;
  readonly isAutoChild?: boolean;
};

export const buildIntegrationsGuard = ({
  providers,
  isBridgeServing,
  isWindows,
  isAutoChild = false,
}: GuardParams): string => {
  if (!isBridgeServing) {
    return '';
  }
  const known = Array.from(new Set(providers)).filter(
    (provider): provider is IntegrationBindingProvider =>
      Object.prototype.hasOwnProperty.call(QUERY_BRIDGE_VERBS, provider),
  );
  if (known.length === 0) {
    return '';
  }
  const order = Object.keys(QUERY_BRIDGE_VERBS) as ReadonlyArray<IntegrationBindingProvider>;
  const listed = order.filter((provider) => known.includes(provider));
  return [
    '[integrations]',
    reachLineOf({ isWindows }),
    ...listed.map(
      (provider) =>
        `${provider}: ${QUERY_BRIDGE_VERBS[provider]
          .filter((verb) => !isAutoChild || !CHILD_REFUSED_VERBS.has(verb))
          .join(', ')}`,
    ),
    callLineOf({ isWindows }),
    `Run \`${queryCallOf({ isWindows })} <provider> --help\` for the exact arguments of a verb. Output is plain text; add --json for the raw payload.`,
    ...(isWindows ? [LONG_TEXT_LINE] : []),
    ...(!isAutoChild && listed.some((provider) => MOUNT_SCOPED_PROVIDERS.includes(provider))
      ? [MOUNT_SCOPE_LINE]
      : []),
    'Prefer it over scraping a web UI, and never invent a verb that is not listed here.',
    '[/integrations]',
  ].join('\n');
};
